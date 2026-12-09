using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using Microsoft.Win32.SafeHandles;

namespace Lenlu.FileCheck {
    internal sealed class Match {
        public long Size;
        public string Digest;
        public readonly List<string> Paths = new List<string>();
        public long ExtraBytes { get { return Size * (Paths.Count - 1L); } }
    }
    internal sealed class Report {
        public readonly List<Match> Groups = new List<Match>();
        public readonly List<string> Issues = new List<string>();
        public int Files;
        public void Export(string target) {
            string temp = Path.Combine(Path.GetDirectoryName(Path.GetFullPath(target)), Guid.NewGuid()+".tmp");
            try {
                using(var writer = new StreamWriter(new FileStream(temp, FileMode.CreateNew),new UTF8Encoding(true))) {
                    writer.WriteLine("Group,Bytes per file,SHA-256,File path");
                    for(int i=0;i<Groups.Count;i++){
                        var g=Groups[i];
                        foreach(var path in g.Paths) writer.WriteLine((i+1)+","+g.Size+","+g.Digest+",\""+path.Replace("\"","\"\"")+"\"");
                    }
                }
                if(File.Exists(target))File.Replace(temp,target,null);else File.Move(temp,target);
            } finally { if(File.Exists(temp))File.Delete(temp); }
        }
    }
    internal static class Scanner {
        [StructLayout(LayoutKind.Sequential)]
        struct Info {
            public uint Attributes;
            public System.Runtime.InteropServices.ComTypes.FILETIME Created, Accessed, Written;
            public uint Volume,SizeHigh,SizeLow,Links,IndexHigh,IndexLow;
        }
        [DllImport("kernel32.dll",SetLastError=true)]
        static extern bool GetFileInformationByHandle(SafeFileHandle file,out Info info);
        const FileAttributes Skip = FileAttributes.ReparsePoint|FileAttributes.System|FileAttributes.Offline;
        static bool Recoverable(Exception e){return e is IOException||e is UnauthorizedAccessException||e is System.Security.SecurityException;}
        static FileStream Open(string path,long expected){
            var stream=new FileStream(path,FileMode.Open,FileAccess.Read,FileShare.Read,65536,FileOptions.SequentialScan);
            try{
                Info info;
                if(!GetFileInformationByHandle(stream.SafeFileHandle,out info)||info.Links!=1||(info.Attributes&(uint)Skip)!=0||stream.Length!=expected)
                    throw new IOException("Linked, unavailable or changed since discovery.");
                return stream;
            }catch{stream.Dispose();throw;}
        }
        static string Hash(string path,long length,CancellationToken token,byte[] buffer){
            using(var stream=Open(path,length))
            using(var hash=SHA256.Create()){
                int n;
                while((n=stream.Read(buffer,0,buffer.Length))>0){token.ThrowIfCancellationRequested();hash.TransformBlock(buffer,0,n,buffer,0);}
                hash.TransformFinalBlock(buffer,0,0);
                return BitConverter.ToString(hash.Hash).Replace("-","").ToLowerInvariant();
            }
        }
        static int Fill(Stream stream,byte[] buffer){
            int count=0,n;
            while(count<buffer.Length&&(n=stream.Read(buffer,count,buffer.Length-count))>0)count+=n;
            return count;
        }
        static bool Equal(Stream first,string other,long size,CancellationToken token,byte[] a,byte[] b){
            first.Position=0;
            using(var second=Open(other,size)){
                int n;
                do{
                    token.ThrowIfCancellationRequested();n=Fill(first,a);
                    if(n!=Fill(second,b))return false;
                    for(int i=0;i<n;i++)if(a[i]!=b[i])return false;
                }while(n>0);
                return true;
            }
        }
        public static Report Scan(string root,bool recursive,long minimum,CancellationToken token,Action<string> progress){
            var report=new Report();
            var sizes=new Dictionary<long,List<string>>();
            var dirs=new Stack<string>();
            dirs.Push(Path.GetFullPath(root));
            while(dirs.Count>0){
                token.ThrowIfCancellationRequested();
                string dir=dirs.Pop();
                try{
                    if((File.GetAttributes(dir)&Skip)!=0){report.Issues.Add(dir+" · skipped special folder");continue;}
                    progress("Indexing · "+dir);
                    foreach(var path in Directory.EnumerateFileSystemEntries(dir)){
                        token.ThrowIfCancellationRequested();
                        try{
                            var attr=File.GetAttributes(path);
                            if((attr&Skip)!=0){report.Issues.Add(path+" · skipped special entry");continue;}
                            if((attr&FileAttributes.Directory)!=0){if(recursive)dirs.Push(path);continue;}
                            long length=new FileInfo(path).Length;
                            if(length<minimum)continue;
                            report.Files++;
                            List<string> list;
                            if(!sizes.TryGetValue(length,out list))sizes[length]=list=new List<string>();
                            list.Add(path);
                        }catch(Exception e){if(!Recoverable(e))throw;report.Issues.Add(path+" · "+e.Message);}
                    }
                }catch(Exception e){if(!Recoverable(e))throw;report.Issues.Add(dir+" · "+e.Message);}
            }
            byte[] a=new byte[65536],b=new byte[65536];
            foreach(var bucket in sizes.Where(k=>k.Value.Count>1)){
                var hashes=new Dictionary<string,List<string>>();
                foreach(var file in bucket.Value){
                    token.ThrowIfCancellationRequested();progress("Comparing · "+Path.GetFileName(file));
                    try{
                        string digest=Hash(file,bucket.Key,token,a);List<string> list;
                        if(!hashes.TryGetValue(digest,out list))hashes[digest]=list=new List<string>();
                        list.Add(file);
                    }catch(Exception e){if(!Recoverable(e))throw;report.Issues.Add(file+" · "+e.Message);}
                }
                foreach(var hit in hashes.Where(k=>k.Value.Count>1)){
                    var sorted=hit.Value.OrderBy(s=>s,StringComparer.OrdinalIgnoreCase).ToList();
                    while(sorted.Count>1){
                        token.ThrowIfCancellationRequested();
                        string first=sorted[0];sorted.RemoveAt(0);
                        try{
                            using(var source=Open(first,bucket.Key)){
                                // Verify the representative still has its indexed digest while this handle excludes writers.
                                if(Hash(first,bucket.Key,token,a)!=hit.Key){report.Issues.Add(first+" · changed during scan");continue;}
                                var match=new Match{Size=bucket.Key,Digest=hit.Key};match.Paths.Add(first);
                                var rest=new List<string>();
                                foreach(string candidate in sorted){
                                    try{
                                        if(Equal(source,candidate,bucket.Key,token,a,b))match.Paths.Add(candidate);else rest.Add(candidate);
                                    }catch(Exception e){if(!Recoverable(e))throw;report.Issues.Add(candidate+" · "+e.Message);}
                                }
                                sorted=rest;if(match.Paths.Count>1)report.Groups.Add(match);
                            }
                        }catch(Exception e){if(!Recoverable(e))throw;report.Issues.Add(first+" · "+e.Message);}
                    }
                }
            }
            report.Groups.Sort((x,y)=>{int c=y.ExtraBytes.CompareTo(x.ExtraBytes);return c!=0?c:StringComparer.OrdinalIgnoreCase.Compare(x.Paths[0],y.Paths[0]);});
            return report;
        }
    }
}
