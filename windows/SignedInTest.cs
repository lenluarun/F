using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Text;
using System.Windows.Forms;

internal sealed partial class Controller
{
    Form signedInCheck;
    void OpenSignedInTest(){
        if(signedInCheck!=null && !signedInCheck.IsDisposed){signedInCheck.Activate();return;}
        signedInCheck=new SignedInCheck();
        signedInCheck.Show(this);
    }
}

internal sealed class SignedInCheck : Form
{
    readonly string root;
    readonly Dictionary<string,string> tokens=new Dictionary<string,string>();
    readonly Dictionary<string,Label> results=new Dictionary<string,Label>();
    readonly Timer timer=new Timer{Interval=1500};
    readonly ComboBox browser=new ComboBox{DropDownStyle=ComboBoxStyle.DropDownList,Width=145};
    static readonly string[] providers={"ChatGPT","Gemini","Grok"};
    static readonly string[] links={"https://chatgpt.com/","https://gemini.google.com/","https://grok.com/"};
    static string Relative(string provider){return "drafts/"+provider.ToLowerInvariant()+".md";}
    static Button ActionButton(string text,Action action){
        var button=new Button{Text=text,AutoSize=true,Height=32,Margin=new Padding(3)};
        button.Click+=(s,e)=>{try{action();}catch(Exception ex){MessageBox.Show(ex.Message,"FolderGate");}};return button;
    }
    void OpenChat(string site){
        string relative=browser.SelectedIndex==1?@"Microsoft\Edge\Application\msedge.exe":@"Google\Chrome\Application\chrome.exe";
        foreach(var dir in new[]{Environment.SpecialFolder.ProgramFiles,Environment.SpecialFolder.ProgramFilesX86,Environment.SpecialFolder.LocalApplicationData}){
            string exe=Path.Combine(Environment.GetFolderPath(dir),relative);
            if(File.Exists(exe)){Process.Start(new ProcessStartInfo(exe,site){UseShellExecute=false});return;}
        }
        throw new IOException("Selected browser unavailable. Open "+site+" in your browser with FolderGate installed.");
    }
    public SignedInCheck(){
        Text="FolderGate · Signed-in edit test";ClientSize=new Size(790,490);MinimumSize=new Size(740,475);
        StartPosition=FormStartPosition.CenterParent;Font=new Font("Segoe UI",10);
        root=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments),"FolderGate-check-"+Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(Path.Combine(root,"drafts"));
        var rows=new FlowLayoutPanel{Dock=DockStyle.Fill,FlowDirection=FlowDirection.TopDown,WrapContents=false,AutoScroll=true,Padding=new Padding(16),BackColor=Color.FromArgb(238,245,250)};
        Controls.Add(rows);
        rows.Controls.Add(new Label{Text="Verify an AI edit on disk",Font=new Font("Segoe UI",18,FontStyle.Bold),AutoSize=true});
        rows.Controls.Add(new Label{Text="Open a signed-in chat. Copy its task and send it. Use FolderGate → Use AI request → Request approval for the read and the write. Share the approved read with the chat before asking for the edit.",Width=680,Height=60});
        var path=new TextBox{ReadOnly=true,Text=root,Width=675,AccessibleName="Test workspace"};rows.Controls.Add(path);
        var actions=new FlowLayoutPanel{AutoSize=true};browser.Items.AddRange(new object[]{"Google Chrome","Microsoft Edge"});browser.SelectedIndex=0;
        actions.Controls.Add(browser);actions.Controls.Add(ActionButton("Copy folder path",()=>Clipboard.SetText(root)));
        actions.Controls.Add(ActionButton("Open test folder",()=>Process.Start(new ProcessStartInfo(root){UseShellExecute=true})));rows.Controls.Add(actions);
        rows.Controls.Add(new Label{Text="Select this folder on Windows and allow individual write requests. Approve each proposed edit.",AutoSize=true,Margin=new Padding(2,8,2,8)});
        for(int i=0;i<providers.Length;i++){
            string provider=providers[i],site=links[i],relative=Relative(provider),marker=Guid.NewGuid().ToString("N");
            tokens.Add(provider,marker);File.WriteAllText(Path.Combine(root,relative),"Marker "+marker+"\nStatus pending\n",new UTF8Encoding(false));
            var line=new FlowLayoutPanel{AutoSize=true,Margin=new Padding(0,4,0,4),BackColor=Color.White,Padding=new Padding(6)};
            var result=new Label{Text="Awaiting edit",Width=180,Height=32,TextAlign=ContentAlignment.MiddleLeft};results.Add(provider,result);
            line.Controls.Add(new Label{Text=provider,Width=77,Height=32,TextAlign=ContentAlignment.MiddleLeft});line.Controls.Add(result);
            line.Controls.Add(ActionButton("Open "+provider,()=>OpenChat(site)));
            line.Controls.Add(ActionButton("Copy "+provider+" task",()=>Clipboard.SetText("Use FolderGate. Return one JSON code block now: "+ "{\"name\":\"read_text_file\",\"arguments\":{\"name\":\""+relative+"\"}}. Wait for me to share the approved result. Then return a write_text_file JSON code block with arguments name and text. Use the same path, preserve its marker line exactly, and change Status pending to Status reviewed.")));
            rows.Controls.Add(line);
        }
        rows.Controls.Add(ActionButton("Verify saved files",Verify));rows.Controls.Add(new Label{Text="Results update from disk. They verify file contents; you confirm which signed-in chat produced the edit.",Width=680,Height=42});
        timer.Tick+=(s,e)=>Verify();timer.Start();FormClosed+=(s,e)=>timer.Dispose();
    }
    void Verify(){
        foreach(var entry in results){
            string file=Path.Combine(root,Relative(entry.Key)),status;
            try{
                if(!File.Exists(file))status="File missing";
                else if(new FileInfo(file).Length>4096)status="Changed · unexpected text";
                else{
                    string saved=File.ReadAllText(file).Replace("\r\n","\n").TrimEnd('\n');
                    string prefix="Marker "+tokens[entry.Key]+"\nStatus ";
                    status=saved==prefix+"reviewed"?"Verified on disk":saved==prefix+"pending"?"Awaiting edit":"Changed · unexpected text";
                }
            }catch(IOException){status="File busy · retrying";}catch(UnauthorizedAccessException){status="Access denied";}
            entry.Value.Text=status;entry.Value.ForeColor=status=="Verified on disk"?Color.DarkGreen:Color.FromArgb(47,65,86);
        }
    }
}
