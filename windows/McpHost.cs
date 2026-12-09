using System;
using System.Collections;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Win32.SafeHandles;

internal static class McpHost
{
    const int FrameLimit = 512 * 1024, FileLimit = 64 * 1024;
    static readonly Encoding Utf8 = new UTF8Encoding(false, true);
    static readonly JavaScriptSerializer Json = new JavaScriptSerializer { MaxJsonLength = FrameLimit, RecursionLimit = 16 };
    static readonly string[] Tools = { "list_directory", "read_text_file", "write_text_file" };
    static readonly HashSet<string> Extensions = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { ".txt", ".md", ".csv" };
    static readonly Regex BadName = new Regex(@"^(\.|credentials|secrets|id_rsa|con(\.|$)|prn(\.|$)|aux(\.|$)|nul(\.|$)|(com|lpt)[0-9](\.|$))", RegexOptions.IgnoreCase);
    static string workspace;
    static bool allowWrites;
    static bool initialized, ready;
    static string source;
    [StructLayout(LayoutKind.Sequential)]
    struct FileInfoNative {
        public uint Attributes;
        public System.Runtime.InteropServices.ComTypes.FILETIME Created, Accessed, Written;
        public uint Volume, SizeHigh, SizeLow, Links, IndexHigh, IndexLow;
    }
    [DllImport("kernel32.dll", SetLastError=true)]
    static extern bool GetFileInformationByHandle(SafeFileHandle handle, out FileInfoNative info);
    [DllImport("kernel32.dll", CharSet=CharSet.Unicode, SetLastError=true)]
    static extern SafeFileHandle CreateFile(string path, uint access, uint share, IntPtr security, uint disposition, uint flags, IntPtr template);
    [DllImport("kernel32.dll", CharSet=CharSet.Unicode, SetLastError=true)]
    static extern uint GetFinalPathNameByHandle(SafeFileHandle file, StringBuilder name, uint count, uint flags);
    static Dictionary<string,object> Map(object obj) { return obj as Dictionary<string,object> ?? new Dictionary<string,object>(); }
    static object Get(Dictionary<string,object> obj,string name) { object v; return obj.TryGetValue(name,out v) ? v : null; }
    static object Ok(object id,object result) { return new { jsonrpc="2.0", id, result }; }
    static object Error(object id,int code,string message) { return new { jsonrpc="2.0", id, error=new {code,message} }; }
    static string currentTool;
    static void Audit(bool failed){
        try{
            string d=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),"Lenlu Groups","FolderGate");
            Directory.CreateDirectory(d);string f=Path.Combine(d,"mcp.log");
            using(var m=new System.Threading.Mutex(false,@"Local\FolderGateLog")){
                if(!m.WaitOne(500))return;
                try{if(File.Exists(f)&&new FileInfo(f).Length>524288)File.WriteAllText(f,"");
                    File.AppendAllText(f,DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ssZ")+" "+source+" "+currentTool+(failed?" declined or failed":" approved")+Environment.NewLine);}
                finally{m.ReleaseMutex();}
            }
        }catch(IOException){}catch(UnauthorizedAccessException){}catch(System.Threading.AbandonedMutexException){}
    }
    static object ToolResult(object id,string text,bool failed) { Audit(failed);return Ok(id,new {content=new[]{new {type="text",text}},isError=failed}); }
    static object Definition(string name) {
        var properties = new Dictionary<string,object>();
        if(name=="list_directory") properties["directory"]=new {type="string",description="Optional workspace-relative subfolder"};
        if(name!="list_directory") properties["name"]=new {type="string",description="Workspace-relative filename, including extension"};
        if(name=="write_text_file") properties["text"]=new {type="string",description="Complete proposed UTF-8 text"};
        return new { name, description=name=="list_directory"?"List up to 200 supported filenames in the user-selected directory after approval.":
            name=="read_text_file"?"Read one approved text file, up to 64 KiB.":"Create or replace one UTF-8 text file after desktop review.",
            inputSchema=new {type="object",properties,required=name=="list_directory"?new string[0]:properties.Keys.ToArray(),additionalProperties=false},
            annotations=new {readOnlyHint=name!="write_text_file",destructiveHint=name=="write_text_file",openWorldHint=false} };
    }
    static bool SafePart(string name) {
        return !String.IsNullOrWhiteSpace(name) && name.Length<=180 && name==name.Trim() &&
            !name.EndsWith(".") && name.IndexOfAny(Path.GetInvalidFileNameChars())<0 && !BadName.IsMatch(name) &&
            !name.Any(c=>Char.IsControl(c)||Char.GetUnicodeCategory(c)==System.Globalization.UnicodeCategory.Format) && !new[]{"node_modules","__pycache__"}.Contains(name,StringComparer.OrdinalIgnoreCase);
    }
    static void ChooseWorkspace() {
        if(workspace!=null) return;
        using(var owner=new Form {Text="FolderGate · Choose workspace",Width=550,Height=224,StartPosition=FormStartPosition.CenterScreen,TopMost=true})
        using(var picker=new FolderBrowserDialog {Description="Choose one trusted project folder",ShowNewFolderButton=false}) {
            var pathBox=new TextBox{Width=394};
            var browse=new Button{Text="Browse…",AutoSize=true};
            var writes=new CheckBox{Text="Allow individual write requests (desktop review required)",AutoSize=true};
            var confirm=new Button{Text="Use folder",AutoSize=true,DialogResult=DialogResult.OK};
            var cancel=new Button{Text="Cancel",DialogResult=DialogResult.Cancel};
            var panel=new FlowLayoutPanel{Dock=DockStyle.Fill,Padding=new Padding(12)};
            var label=new Label{Text="Choose the workspace for "+source+" and its subfolders.",Width=490,Height=30};
            panel.Controls.Add(label);panel.Controls.Add(pathBox);panel.Controls.Add(browse);panel.Controls.Add(writes);panel.SetFlowBreak(writes,true);
            panel.Controls.Add(confirm);panel.Controls.Add(cancel);owner.Controls.Add(panel);owner.CancelButton=cancel;
            browse.Click+=(s,e)=>{if(picker.ShowDialog(owner)==DialogResult.OK)pathBox.Text=picker.SelectedPath;};
            if(owner.ShowDialog()!=DialogResult.OK)throw new OperationCanceledException("Cancelled.");
            if(!Path.IsPathRooted(pathBox.Text)||!Directory.Exists(pathBox.Text))throw new IOException("Choose an existing project directory.");
            string path=Path.GetFullPath(pathBox.Text).TrimEnd('\\');
            string[] protectedFolders={Environment.GetFolderPath(Environment.SpecialFolder.Windows),Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),
                Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86),Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),Environment.GetFolderPath(Environment.SpecialFolder.CommonApplicationData)};
            if(path.StartsWith(@"\\") || path.Length<=3 || protectedFolders.Any(p=>!String.IsNullOrEmpty(p) && (String.Equals(p,path,StringComparison.OrdinalIgnoreCase) || path.StartsWith(p+"\\",StringComparison.OrdinalIgnoreCase))))
                throw new IOException("Choose a project folder outside system and application directories.");
            allowWrites=writes.Checked;
            workspace=path;
        }
    }
    static void CheckHandle(SafeFileHandle handle,string expected,bool directory) {
        FileInfoNative info;
        var resolved=new StringBuilder(32768);
        if(handle.IsInvalid || !GetFileInformationByHandle(handle,out info) || GetFinalPathNameByHandle(handle,resolved,(uint)resolved.Capacity,0)==0 ||
            !String.Equals(resolved.ToString(),@"\\?\"+expected,StringComparison.OrdinalIgnoreCase) ||
            (info.Attributes & (uint)(FileAttributes.ReparsePoint|FileAttributes.Hidden|FileAttributes.System))!=0 || (!directory && info.Links!=1))
            throw new IOException("This location is unavailable or blocked.");
    }
    static byte[] ReadBytes(string path) {
        using(var file=new FileStream(path,FileMode.Open,FileAccess.Read,FileShare.Read)) {
            CheckHandle(file.SafeFileHandle,path,false);
            if(file.Length>FileLimit) throw new IOException("File exceeds the 64 KiB limit.");
            using(var reader=new BinaryReader(file)) return reader.ReadBytes((int)file.Length);
        }
    }
    static string Decode(byte[] bytes) {
        string text=Utf8.GetString(bytes);
        if(text.Any(c=>Char.IsControl(c) && c!='\n' && c!='\r' && c!='\t')) throw new IOException("Only UTF-8 text is supported.");
        return text;
    }
    static Func<string,string,string,bool> review=Approve;
    static bool Approve(string title,string target,string detail) {
        using(var form=new Form {Text="FolderGate · Desktop approval",Width=740,Height=560,StartPosition=FormStartPosition.CenterScreen,TopMost=true,
            MinimizeBox=false,MaximizeBox=false,AutoScaleMode=AutoScaleMode.Dpi}) {
            var prompt=new Label {Text=title+"\r\n"+target+"\r\nSource: "+source,Dock=DockStyle.Top,Height=78,Padding=new Padding(10)};
            var preview=new TextBox {ReadOnly=true,Multiline=true,ScrollBars=ScrollBars.Both,WordWrap=false,Dock=DockStyle.Fill,MaxLength=0,Text=detail.Replace("\r\n","\n").Replace("\n","\r\n")};
            var actions=new FlowLayoutPanel {Dock=DockStyle.Bottom,Height=52,FlowDirection=FlowDirection.RightToLeft,Padding=new Padding(6)};
            var deny=new Button {Text="Deny",DialogResult=DialogResult.Cancel};
            var allow=new Button {Text="Approve once",AutoSize=true,DialogResult=DialogResult.OK};
            actions.Controls.Add(deny);actions.Controls.Add(allow);form.Controls.Add(preview);form.Controls.Add(prompt);form.Controls.Add(actions);
            form.CancelButton=deny;form.AcceptButton=deny;form.ActiveControl=deny;
            return form.ShowDialog()==DialogResult.OK;
        }
    }
    static string Execute(string tool,Dictionary<string,object> args) {
        string name=Get(args,"name") as string, next=Get(args,"text") as string;
        if(!Tools.Contains(tool)) throw new IOException("Unknown tool.");
        bool listing=tool=="list_directory";
        if(listing)name=Get(args,"directory") as string ?? "";
        string[] parts=String.IsNullOrEmpty(name)?new string[0]:name.Replace('\\','/').Split('/');
        if(parts.Length>16 || parts.Any(p=>!SafePart(p)) || (listing?args.Keys.Any(k=>k!="directory"):args.Count!=(tool=="read_text_file"?1:2)||parts.Length==0||!Extensions.Contains(Path.GetExtension(parts.Last()))))
            throw new IOException("Use a workspace-relative path to a supported .txt, .md or .csv file or subfolder.");
        if(tool=="write_text_file" && (next==null || Utf8.GetByteCount(next)>FileLimit)) throw new IOException("Supply at most 64 KiB of UTF-8 text.");
        if(tool=="write_text_file") Decode(Utf8.GetBytes(next));
        ChooseWorkspace();
        if(tool=="write_text_file" && !allowWrites) throw new IOException("This session is read only. End the session to choose new permissions.");
        var locks=new Stack<SafeFileHandle>();
        try {
            string parent=workspace;
            for(int depth=0; depth<= (listing?parts.Length:parts.Length-1); depth++) {
                if(depth>0)parent=Path.Combine(parent,parts[depth-1]);
                var handle=CreateFile(parent,0x80,3,IntPtr.Zero,3,0x02200000,IntPtr.Zero);
                locks.Push(handle);CheckHandle(handle,parent,true);
            }
            if(listing) {
                if(!review("Share directory entries?",parent,"Share up to 200 supported files and folders. Folder names end with /."))throw new OperationCanceledException("Denied.");
                var entries=Directory.EnumerateFileSystemEntries(parent).Where(p=>SafePart(Path.GetFileName(p)) && (File.GetAttributes(p)&(FileAttributes.Hidden|FileAttributes.System|FileAttributes.ReparsePoint))==0)
                    .Where(p=>Directory.Exists(p)||Extensions.Contains(Path.GetExtension(p))).Take(200)
                    .Select(p=>String.Join("/",parts.Concat(new[]{Path.GetFileName(p)}))+(Directory.Exists(p)?"/":"")).ToArray();
                return Json.Serialize(entries);
            }
            string path=Path.Combine(parent,parts.Last());
            bool exists=File.Exists(path);
            if(!exists && tool=="read_text_file") throw new IOException("File unavailable.");
            byte[] previous=exists?ReadBytes(path):null;
            string old=exists?Decode(previous):"";
            if(tool=="read_text_file") {
                if(!review("Share this file with the requesting client?",path,old)) throw new OperationCanceledException("Denied.");
                return old.TrimStart('\uFEFF');
            }
            string preview=(exists?"CURRENT TEXT\r\n"+old:"NEW FILE")+"\r\n\r\nPROPOSED TEXT\r\n"+next;
            if(!review(exists?"Replace this file?":"Create this file?",path,preview)) throw new OperationCanceledException("Denied.");
            if(exists && !ReadBytes(path).SequenceEqual(previous)) throw new IOException("The file changed during review. Request a new review.");
            string temp=Path.Combine(parent,".foldergate-"+Guid.NewGuid().ToString("N")+".tmp");
            using(var file=new FileStream(temp,FileMode.CreateNew,FileAccess.Write,FileShare.None)) {
                byte[] bytes=Utf8.GetBytes(next);file.Write(bytes,0,bytes.Length);file.Flush(true);
            }
            try { if(exists) File.Replace(temp,path,null);else File.Move(temp,path); }
            finally { if(File.Exists(temp)) File.Delete(temp); }
            return "Saved "+name;
        } finally {while(locks.Count>0)locks.Pop().Dispose();}
    }
    static object Dispatch(Dictionary<string,object> request) {
        object id=Get(request,"id");
        var method=Get(request,"method") as string;
        var args=Map(Get(request,"params"));
        if((Get(request,"jsonrpc") as string)!="2.0" || method==null) return Error(id,-32600,"Invalid JSON-RPC request");
        if(method=="notifications/initialized"){ready=initialized;return null;}
        if(id==null) return null;
        if(method=="initialize"){
            string offered=Get(args,"protocolVersion") as string;
            string version=new[]{"2024-11-05","2025-03-26","2025-06-18","2025-11-25"}.Contains(offered)?offered:"2025-11-25";
            initialized=true;ready=false;
            return Ok(id,new {protocolVersion=version,capabilities=new {tools=new {listChanged=false}},serverInfo=new {name="FolderGate",version="1.2.0"}});
        }
        if(method=="ping") return Ok(id,new Dictionary<string,object>());
        if(!ready) return Error(id,-32002,"Initialize the session first");
        if(method=="tools/list") return Ok(id,new {tools=Tools.Select(Definition).ToArray()});
        if(method=="tools/call") {
            currentTool=Tools.Contains(Get(args,"name") as string)?(string)Get(args,"name"):"unknown tool";
            try{return ToolResult(id,Execute(Get(args,"name") as string,Map(Get(args,"arguments"))),false);}
            catch(OperationCanceledException){return ToolResult(id,"Desktop user denied or cancelled the request.",true);}
            catch(DecoderFallbackException){return ToolResult(id,"The file is not valid UTF-8.",true);}
            catch(Exception e){return ToolResult(id,e is IOException && e.GetType()==typeof(IOException)?e.Message:"The requested operation could not be completed.",true);}
        }
        return Error(id,-32601,"Method not found");
    }
    static byte[] Receive(Stream input,bool native) {
        if(native){
            byte[] header=new byte[4];int initial=input.ReadByte();if(initial<0)return null;header[0]=(byte)initial;
            for(int i=1;i<4;i++){int b=input.ReadByte();if(b<0)throw new EndOfStreamException();header[i]=(byte)b;}
            int length=BitConverter.ToInt32(header,0);if(length<=0||length>FrameLimit)throw new InvalidDataException();
            byte[] body=new byte[length];for(int i=0;i<length;){int n=input.Read(body,i,length-i);if(n==0)throw new EndOfStreamException();i+=n;}return body;
        }
        using(var buffer=new MemoryStream()){
            int b;while((b=input.ReadByte())>=0 && b!=10){if(buffer.Length>=FrameLimit)throw new InvalidDataException();buffer.WriteByte((byte)b);}
            return b<0&&buffer.Length==0?null:buffer.ToArray();
        }
    }
    [STAThread] public static int Main(string[] args) {
        bool native=args.Length>0 && args[0].StartsWith("chrome-extension://",StringComparison.Ordinal);
        source=native?"FolderGate browser extension":args.Contains("--network")?"Private HTTPS network client":"Local MCP client";
        Application.EnableVisualStyles();
        using(Stream input=Console.OpenStandardInput(), output=Console.OpenStandardOutput()) {
            try {
                byte[] bytes;while((bytes=Receive(input,native))!=null) {
                    object response;
                    try{response=Dispatch(Map(Json.DeserializeObject(Utf8.GetString(bytes))));}
                    catch(ArgumentException){response=Error(null,-32700,"Invalid JSON");}
                    catch(InvalidOperationException){response=Error(null,-32700,"Invalid JSON");}
                    if(response==null)continue;
                    byte[] body=Utf8.GetBytes(Json.Serialize(response));
                    if(native){byte[] size=BitConverter.GetBytes(body.Length);output.Write(size,0,4);}
                    output.Write(body,0,body.Length);if(!native)output.WriteByte(10);output.Flush();
                }
                return 0;
            }catch(IOException){return 1;}
        }
    }
}
