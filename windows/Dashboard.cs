using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.IO;
using System.Linq;
using System.Net;
using System.Text;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;

internal sealed partial class Controller
{
    sealed class NavigationRail : FlowLayoutPanel {
        protected override void OnPaintBackground(PaintEventArgs e){
            if(Width==0||Height==0)return;
            using(var brush=new LinearGradientBrush(ClientRectangle,Color.FromArgb(247,251,255),Color.FromArgb(202,221,238),80f))
                e.Graphics.FillRectangle(brush,ClientRectangle);
        }
    }
    sealed class NavButton : Button {
        protected override void OnResize(EventArgs e){
            base.OnResize(e);if(Width<20||Height<20)return;
            using(var path=new GraphicsPath()){
                const int d=16;path.AddArc(0,0,d,d,180,90);path.AddArc(Width-d,0,d,d,270,90);
                path.AddArc(Width-d,Height-d,d,d,0,90);path.AddArc(0,Height-d,d,d,90,90);path.CloseFigure();
                var old=Region;Region=new Region(path);if(old!=null)old.Dispose();
            }
        }
    }
    static readonly Color Ink=Color.FromArgb(31,49,70), Blue=Color.FromArgb(38,104,174);
    readonly FlowLayoutPanel rail=new NavigationRail();
    readonly Panel body=new Panel();
    readonly Label heading=new Label();
    readonly ToolTip hints=new ToolTip();
    readonly Dictionary<string,Button> navigation=new Dictionary<string,Button>();
    readonly TextBox pathBox=new TextBox(), editor=new TextBox();
    readonly ListBox entries=new ListBox();
    readonly JavaScriptSerializer json=new JavaScriptSerializer();
    string page="Overview", directory="", baseline="";
    bool compact,busy,workspaceOpen;
    Font Face(float size,bool bold=false){return new Font("Segoe UI",size,bold?FontStyle.Bold:FontStyle.Regular);}
    Label Caption(string text,float size,bool bold=false){
        return new Label{Text=text,Font=Face(size,bold),ForeColor=Ink,AutoSize=true,Margin=new Padding(0,0,0,8)};
    }
    Button Command(string label,Action run,bool primary=false){
        var b=new NavButton{Text=label,AutoSize=true,AutoSizeMode=AutoSizeMode.GrowAndShrink,FlatStyle=FlatStyle.Flat,Padding=new Padding(10,5,10,5),
            Font=Face(9,true),BackColor=primary?Blue:Color.White,ForeColor=primary?Color.White:Ink,Margin=new Padding(0,0,8,5),Cursor=Cursors.Hand};
        b.FlatAppearance.BorderColor=Color.FromArgb(199,215,229);b.Click+=(s,e)=>{try{run();}catch(Exception ex){status.Text=ex.Message;}};return b;
    }
    FlowLayoutPanel Row(params Control[] items){
        var row=new FlowLayoutPanel{AutoSize=true,AutoSizeMode=AutoSizeMode.GrowAndShrink,Margin=new Padding(0,5,0,6)};
        row.Controls.AddRange(items);return row;
    }
    void BuildWindow(){
        Text="FolderGate · Workspace";Font=Face(10);BackColor=Color.FromArgb(237,243,249);Width=1050;Height=720;
        MinimumSize=new Size(850,600);StartPosition=FormStartPosition.CenterScreen;
        Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        body.Dock=DockStyle.Fill;body.Padding=new Padding(26,20,26,16);Controls.Add(body);
        rail.Dock=DockStyle.Left;rail.Width=200;rail.FlowDirection=FlowDirection.TopDown;rail.WrapContents=false;rail.Padding=new Padding(12,22,8,8);rail.BackColor=Color.FromArgb(222,234,245);Controls.Add(rail);
        status.Dock=DockStyle.Bottom;status.Height=40;status.AutoEllipsis=true;status.Font=Face(8);status.ForeColor=Color.FromArgb(64,89,111);status.BackColor=Color.FromArgb(231,240,247);status.Padding=new Padding(14,4,0,0);Controls.Add(status);
        heading.Font=Face(21,true);heading.Height=55;heading.ForeColor=Ink;heading.Dock=DockStyle.Top;
        entries.IntegralHeight=false;entries.Dock=DockStyle.Fill;entries.Font=Face(10);entries.DoubleClick+=(s,e)=>OpenEntry();
        pathBox.Dock=DockStyle.Top;pathBox.AccessibleName="Workspace file path";
        editor.Multiline=true;editor.AcceptsReturn=true;editor.ScrollBars=ScrollBars.Both;editor.WordWrap=false;editor.Font=new Font("Consolas",10);editor.Dock=DockStyle.Fill;editor.AccessibleName="File contents";
        Sidebar();ShowPage("Overview");
    }
    void Sidebar(){
        foreach(Control c in rail.Controls.Cast<Control>().ToArray())c.Dispose();
        navigation.Clear();rail.Width=compact?76:200;
        var logo=new PictureBox{Width=39,Height=37,SizeMode=PictureBoxSizeMode.Zoom,ImageLocation=Path.Combine(install,"app","demo","logo.png"),Margin=new Padding(1,0,0,7)};
        rail.Controls.Add(logo);
        if(!compact)rail.Controls.Add(Caption("FolderGate",19,true));
        if(!compact)rail.Controls.Add(Caption("LENLU GROUPS",8));
        var toggle=Command(compact?"»":"‹   Collapse sidebar",()=>{compact=!compact;Sidebar();});toggle.AccessibleName="Toggle sidebar";rail.Controls.Add(toggle);
        string[] pages={"Overview","Workspace","Connections","Activity"};
        string[] glyphs={"◈","▤","⇄","◷"};
        for(int i=0;i<pages.Length;i++){
            string name=pages[i];var b=Command(compact?glyphs[i]:glyphs[i]+"    "+name,()=>ShowPage(name),page==name);
            b.AutoSize=false;b.Width=compact?48:170;b.Height=44;b.TextAlign=compact?ContentAlignment.MiddleCenter:ContentAlignment.MiddleLeft;b.AccessibleName=name;hints.SetToolTip(b,name);navigation[name]=b;rail.Controls.Add(b);
        }
    }
    void ShowPage(string name){
        if(busy)return;
        // Keep edit controls alive across navigation; transient panels are disposed.
        foreach(Control c in new Control[]{entries,editor,pathBox,heading})if(c.Parent!=null)c.Parent.Controls.Remove(c);
        foreach(Control c in body.Controls.Cast<Control>().ToArray())c.Dispose();
        page=name;
        foreach(var item in navigation){item.Value.BackColor=item.Key==page?Blue:Color.White;item.Value.ForeColor=item.Key==page?Color.White:Ink;}
        heading.Text=name=="Overview"?"Workspace overview":name;
        var surface=new Panel{Dock=DockStyle.Fill,Padding=new Padding(18),BackColor=Color.White};body.Controls.Add(surface);body.Controls.Add(heading);
        if(page=="Workspace"){
            var split=new SplitContainer{Dock=DockStyle.Fill,Size=new Size(640,340),SplitterDistance=205,Panel1MinSize=125,Panel2MinSize=180,SplitterWidth=10};
            split.Panel1.Controls.Add(entries);split.Panel2.Controls.Add(editor);split.Panel2.Controls.Add(pathBox);surface.Controls.Add(split);
            surface.Controls.Add(Top(Row(Command("Choose folder",()=>ChangeFolder()),Command("Browse",()=>Browse(directory)),Command("Up",()=>Browse(ParentPath(directory))),Command("Open selected",OpenEntry))));
            var actions=Row(Command("Read file",()=>ReadFile(pathBox.Text)),Command("Review and save",SaveFile,true));actions.Dock=DockStyle.Bottom;surface.Controls.Add(actions);
        }else if(page=="Connections"){
            var rows=Stack(surface);
            rows.Controls.Add(Caption("Browser extension",15,true));rows.Controls.Add(Caption("Connect a Chromium browser on this PC to desktop approvals.",10));
            rows.Controls.Add(Row(Command("Install in Chrome",()=>InstallExtension("chrome"),true),Command("Install in Edge",()=>InstallExtension("edge"))));
            rows.Controls.Add(Row(Command("Chrome · allowed AI links",()=>OpenAllowedLinks(false)),Command("Edge · allowed AI links",()=>OpenAllowedLinks(true))));
            rows.Controls.Add(Command("Run signed-in test",OpenSignedInTest));
            rows.Controls.Add(Caption("Private HTTPS host",15,true));rows.Controls.Add(Caption("Choose a private interface and certificate to share a workspace.",10));
            rows.Controls.Add(Row(Command("Start HTTPS host",StartNetwork),Command("Copy network link",()=>{if(network==null||network.HasExited)throw new Exception("Start HTTPS sharing first.");Clipboard.SetText(networkUrl);}),Command("Stop sharing",()=>{Stop(ref network);SetNetworkState(false);status.Text="Network sharing stopped."; })));
            rows.Controls.Add(Caption("Local host",15,true));rows.Controls.Add(Command("Check connection",EnsureLocal));
        }else if(page=="Activity"){
            var log=new ListBox{Dock=DockStyle.Fill,HorizontalScrollbar=true,Font=new Font("Consolas",9)};surface.Controls.Add(log);
            surface.Controls.Add(Top(Row(Command("Refresh log",()=>LoadLog(log)))));LoadLog(log);
        }else{
            var rows=Stack(surface);
            var art=new PictureBox{ImageLocation=Path.Combine(install,"app","window-cover.jpg"),SizeMode=PictureBoxSizeMode.Zoom,Width=530,Height=135,BackColor=Color.FromArgb(228,239,250),AccessibleName="Blue folded ribbon"};
            rows.Controls.Add(art);rows.Controls.Add(Caption("Local workspace",16,true));
            rows.Controls.Add(Caption("Browse project files and review changes on this computer.",10));
            rows.Controls.Add(Row(Command("Open workspace",()=>{ShowPage("Workspace");Browse(directory);},true),Command("View activity",()=>ShowPage("Activity"))));
            rows.Controls.Add(Caption("Connections",15,true));rows.Controls.Add(Caption("Manage AI chat access and private network sharing.",10));
            rows.Controls.Add(Row(Command("Manage connections",()=>ShowPage("Connections")),Command("Run signed-in test",OpenSignedInTest,true)));
        }
    }
    Control Top(Control c){c.Dock=DockStyle.Top;return c;}
    FlowLayoutPanel Stack(Control parent){var p=new FlowLayoutPanel{Dock=DockStyle.Fill,FlowDirection=FlowDirection.TopDown,WrapContents=false,AutoScroll=true};parent.Controls.Add(p);return p;}
    async Task<string> Api(string endpoint,object payload=null){
        EnsureLocal();
        using(var client=new WebClient{Proxy=null,Encoding=Encoding.UTF8}){
            client.Headers["X-FolderGate"]="dashboard";
            if(payload==null)return await client.DownloadStringTaskAsync(url+"api/"+endpoint);
            client.Headers["Content-Type"]="application/json";
            return await client.UploadStringTaskAsync(url+"api/"+endpoint,"POST",json.Serialize(payload));
        }
    }
    async Task<string> Call(string tool,object args){
        var reply=(Dictionary<string,object>)json.DeserializeObject(await Api("tool",new {name=tool,arguments=args}));
        var blocks=(object[])reply["content"];string result=(string)((Dictionary<string,object>)blocks[0])["text"];
        if((bool)reply["isError"])throw new IOException(result);
        workspaceOpen=true;return result;
    }
    async void Run(Func<Task> action){
        if(busy)return;busy=true;body.Enabled=false;rail.Enabled=false;
        try{await action();}catch(Exception e){if(!IsDisposed)status.Text=e.Message;}
        finally{busy=false;if(!IsDisposed){body.Enabled=true;rail.Enabled=true;}}
    }
    bool Discard(){return editor.Text==baseline||MessageBox.Show(this,"Discard the unsaved text in the editor?","FolderGate",MessageBoxButtons.YesNo,MessageBoxIcon.Question,MessageBoxDefaultButton.Button2)==DialogResult.Yes;}
    static string ParentPath(string path){int i=path.LastIndexOf('/');return i<0?"":path.Substring(0,i);}
    async Task List(string dir){
        string result=await Call("list_directory",new {directory=dir});
        var names=(object[])json.DeserializeObject(result);entries.Items.Clear();entries.Items.AddRange(names);directory=dir;status.Text="Approved folder · "+(dir==""?"Workspace root":dir);
    }
    void Browse(string dir){Run(()=>List(dir));}
    void ChangeFolder(){
        if(!Discard())return;
        Run(async()=>{if(workspaceOpen)await Api("disconnect",new {});workspaceOpen=false;directory="";entries.Items.Clear();pathBox.Clear();editor.Clear();baseline="";await List("");});
    }
    void OpenEntry(){var selected=entries.SelectedItem as string;if(selected==null)return;if(selected.EndsWith("/"))Browse(selected.TrimEnd('/'));else ReadFile(selected);}
    void ReadFile(string path){if(!Discard())return;Run(async()=>{string result=await Call("read_text_file",new {name=path});pathBox.Text=path;editor.Text=result;baseline=editor.Text;status.Text="Read approved · "+path;});}
    void SaveFile(){Run(async()=>{string result=await Call("write_text_file",new {name=pathBox.Text,text=editor.Text});baseline=editor.Text;status.Text=result;});}
    async void LoadLog(ListBox log){
        try{var data=(object[])json.DeserializeObject(await Api("logs"));if(!log.IsDisposed){log.Items.Clear();log.Items.AddRange(data.Reverse().ToArray());}}catch(Exception e){if(!IsDisposed)status.Text=e.Message;}
    }
    void OpenAllowedLinks(bool edge){
        string relative=edge?@"Microsoft\Edge\Application\msedge.exe":@"Google\Chrome\Application\chrome.exe";
        foreach(var directory in new[]{Environment.SpecialFolder.ProgramFiles,Environment.SpecialFolder.ProgramFilesX86,Environment.SpecialFolder.LocalApplicationData}){
            string exe=Path.Combine(Environment.GetFolderPath(directory),relative);
            if(File.Exists(exe)){
                System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(exe,"chrome-extension://klpjgdbhocmhlkfmafppfjieogpcbfpe/sites.html"){UseShellExecute=false});
                status.Text="Open the browser profile where FolderGate is installed.";return;
            }
        }
        throw new IOException("Browser unavailable. Open FolderGate extension options in your browser.");
    }
    void InstallExtension(string browser){Run(async()=>{await Api("install",new {browser});status.Text="Enable Developer mode in Extensions, choose Load unpacked and select the opened folder.";});}
}
