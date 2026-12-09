using System;
using System.Collections.Generic;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
class BridgeChecks
{
    [DllImport("kernel32.dll",CharSet=CharSet.Unicode)] static extern bool CreateHardLink(string path,string target,IntPtr reserved);
    static BindingFlags flags=BindingFlags.Static|BindingFlags.NonPublic;
    static void Set(string name,object value){typeof(McpHost).GetField(name,flags).SetValue(null,value);}
    static string Call(string tool,string name=null,string text=null){
        var args=new Dictionary<string,object>();if(name!=null)args["name"]=name;if(text!=null)args["text"]=text;
        try{return (string)typeof(McpHost).GetMethod("Execute",flags).Invoke(null,new object[]{tool,args});}
        catch(TargetInvocationException e){throw e.InnerException;}
    }
    static void Require(bool test,string failure){if(!test)throw new Exception(failure);}
    static void Denied(Action call){try{call();}catch(IOException){return;}catch(OperationCanceledException){return;}throw new Exception("Expected rejection");}
    public static int Main(){
        string folder=Path.Combine(Path.GetTempPath(),"FolderGate-check-"+Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(folder);
        try {
            Set("workspace",folder);Set("allowWrites",false);
            bool approved=true,changeDuringReview=false;
            Set("review",new Func<string,string,string,bool>((title,target,preview)=>{
                if(changeDuringReview)File.WriteAllText(target,"external");
                return approved;
            }));
            Denied(()=>Call("write_text_file","notes.md","initial"));
            Set("allowWrites",true);Call("write_text_file","notes.md","initial");
            Require(Call("read_text_file","notes.md")=="initial","read");
            Require(Call("list_directory").Contains("notes.md"),"list");
            Directory.CreateDirectory(Path.Combine(folder,"drafts"));
            Call("write_text_file","drafts/nested.md","nested");
            Require(Call("read_text_file","drafts/nested.md")=="nested","nested read");
            Denied(()=>Call("write_text_file","drafts/../blocked.md","bad"));
            approved=false;Denied(()=>Call("write_text_file","notes.md","bad"));Denied(()=>Call("read_text_file","notes.md"));
            approved=true;Require(Call("read_text_file","notes.md")=="initial","denied write changed file");
            Call("write_text_file","notes.md","approved");Require(Call("read_text_file","notes.md")=="approved","replace");
            changeDuringReview=true;Denied(()=>Call("write_text_file","notes.md","stale"));changeDuringReview=false;
            Require(Call("read_text_file","notes.md")=="external","conflict");
            foreach(string n in new[]{@"..\outside.txt", @"C:\outside.txt", "a.txt:stream", "con.txt", "launch.cmd","credentials.txt",".secret.md"})
                Denied(()=>Call("write_text_file",n,"blocked"));
            Denied(()=>Call("write_text_file","large.txt",new string('a',65537)));
            Require(CreateHardLink(Path.Combine(folder,"alias.md"),Path.Combine(folder,"notes.md"),IntPtr.Zero),"hardlink fixture");
            Denied(()=>Call("read_text_file","alias.md"));Denied(()=>Call("write_text_file","alias.md","no"));
            Console.WriteLine("Workspace MCP policy, approval and file operations passed.");
            return 0;
        } finally { Directory.Delete(folder,true); }
    }
}
