using System;
using System.IO;
using System.Linq;
using System.Threading;
using System.Runtime.InteropServices;
namespace Lenlu.FileCheck {
    class Checks {
        [DllImport("kernel32.dll",CharSet=CharSet.Unicode)] static extern bool CreateHardLink(string name,string original,IntPtr reserved);
        static void Assert(bool ok,string what){if(!ok)throw new Exception(what);}
        static int Main(){
            string root=Path.Combine(Path.GetTempPath(),"FileCheck-"+Guid.NewGuid().ToString("N"));Directory.CreateDirectory(root);
            string child=Path.Combine(root,"child");Directory.CreateDirectory(child);
            try{
                var data=new byte[150000];new Random(41).NextBytes(data);
                File.WriteAllBytes(Path.Combine(root,"one.bin"),data);
                File.WriteAllBytes(Path.Combine(child,"two,copy.bin"),data);
                var different=(byte[])data.Clone();different[different.Length-1]^=1;
                File.WriteAllBytes(Path.Combine(root,"same-size.bin"),different);
                File.WriteAllText(Path.Combine(root,"empty"),"");
                File.WriteAllText(Path.Combine(root,"hard-a"),"hardlinked file");
                Assert(CreateHardLink(Path.Combine(root,"hard-b"),Path.Combine(root,"hard-a"),IntPtr.Zero),"Hardlink setup");
                var report=Scanner.Scan(root,true,1,CancellationToken.None,s=>{});
                Assert(report.Groups.Count==1 && report.Groups[0].Paths.Count==2 && report.Groups[0].ExtraBytes==150000,"Exact content grouping");
                Assert(report.Issues.Count>=2,"Hardlinks should be excluded");
                Assert(Scanner.Scan(root,false,1,CancellationToken.None,s=>{}).Groups.Count==0,"Subfolder toggle");
                Assert(Scanner.Scan(root,true,150001,CancellationToken.None,s=>{}).Groups.Count==0,"Minimum bytes");
                string csv=Path.Combine(root,"report.csv");report.Export(csv);report.Export(csv);
                Assert(File.ReadAllLines(csv).Length==3 && File.ReadAllText(csv).Contains("two,copy.bin\""),"CSV export");
                try{Scanner.Scan(root,true,1,new CancellationToken(true),s=>{});throw new Exception("Cancellation ignored");}catch(OperationCanceledException){}
                Assert(File.ReadAllBytes(Path.Combine(root,"one.bin")).SequenceEqual(data),"Source modified");
                Console.WriteLine("Content, nested paths, minimum size, hardlinks, cancellation and CSV checks passed.");return 0;
            }finally{Directory.Delete(root,true);}
        }
    }
}
