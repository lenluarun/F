using System;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Windows.Forms;

internal sealed partial class Controller : Form
{
    readonly string install=AppDomain.CurrentDomain.BaseDirectory;
    readonly Label status=new Label {AutoSize=false,Width=475,Height=44};
    Process local, network;
    string url, networkUrl;
    public Controller(){
        BuildWindow();
        Shown+=(s,e)=>{try{EnsureLocal();}catch(Exception ex){status.Text=ex.Message;}};
        FormClosing+=(s,e)=>{if(!Discard())e.Cancel=true;};
        FormClosed+=(s,e)=>{Stop(ref network);Stop(ref local);};
    }
    static void Stop(ref Process p){
        if(p==null)return;
        try{if(!p.HasExited){p.StandardInput.Close();if(!p.WaitForExit(4000))p.Kill();}}finally{p.Dispose();p=null;}
    }
    Process StartHost(string args,out string address){
        var p=Process.Start(new ProcessStartInfo(Path.Combine(install,"FolderGateHost.exe"),args){UseShellExecute=false,CreateNoWindow=true,RedirectStandardInput=true,RedirectStandardOutput=true});
        try{
            var line=p.StandardOutput.ReadLineAsync();
            if(!line.Wait(10000)||String.IsNullOrEmpty(line.Result))throw new Exception("Host startup failed. Check the network address and certificate, then retry.");
            address=line.Result;
            return p;
        }catch{Stop(ref p);throw;}
    }
    void SetNetworkState(bool on){if(local!=null&&!local.HasExited){local.StandardInput.WriteLine(on?"lan-on":"lan-off");local.StandardInput.Flush();}}
    async void Watch(Process host){
        try{
            string command;
            while((command=await host.StandardOutput.ReadLineAsync())!=null){
                if(IsDisposed)return;
                if(command=="network"){try{StartNetwork();}catch(Exception e){MessageBox.Show(this,e.Message,"FolderGate");}}
                if(command=="network-stop"){Stop(ref network);SetNetworkState(false);status.Text="Network host stopped.";}
            }
        }catch(ObjectDisposedException){}catch(InvalidOperationException){}
    }
    void EnsureLocal(){
        if(local==null || local.HasExited){Stop(ref local);local=StartHost("",out url);Watch(local);SetNetworkState(network!=null&&!network.HasExited);}
        var uri=new Uri(url);
        if(uri.Scheme!="http"||uri.Host!="127.0.0.1")throw new Exception("Unexpected dashboard address.");
        var check=(HttpWebRequest)WebRequest.Create(url+"health");check.Proxy=null;check.Timeout=4000;
        using(var response=check.GetResponse()){}
        status.Text="Dashboard online · "+url+"\r\nWorkspace service connected.";
    }
    void StartNetwork(){
        if(network!=null&&!network.HasExited){Clipboard.SetText(networkUrl);status.Text="Network host is running. Private connection link copied.";return;}
        using(var form=new Form{Text="Private network host",Width=430,Height=190,StartPosition=FormStartPosition.CenterParent})
        using(var cert=new OpenFileDialog{Title="Select the trusted TLS certificate (PEM)"})
        using(var key=new OpenFileDialog{Title="Select its private key (PEM)"}){
            var ips=new ComboBox{Dock=DockStyle.Top,DropDownStyle=ComboBoxStyle.DropDownList};
            foreach(var ip in Dns.GetHostAddresses(Dns.GetHostName())){
                byte[] b=ip.GetAddressBytes();if(b.Length==4&&(b[0]==10||b[0]==192&&b[1]==168||b[0]==172&&b[1]>=16&&b[1]<=31))ips.Items.Add(ip.ToString());
            }
            if(ips.Items.Count==0)throw new Exception("Connect to a private IPv4 network first.");
            ips.SelectedIndex=0;var ok=new Button{Text="Choose TLS files",Dock=DockStyle.Bottom,DialogResult=DialogResult.OK};
            form.Controls.Add(ips);form.Controls.Add(new Label{Text="Choose the local address covered by your certificate.",Dock=DockStyle.Top});form.Controls.Add(ok);
            if(form.ShowDialog(this)!=DialogResult.OK||cert.ShowDialog(this)!=DialogResult.OK||key.ShowDialog(this)!=DialogResult.OK)return;
            Stop(ref network);network=StartHost("--lan "+ips.Text+" --cert \""+cert.FileName+"\" --key \""+key.FileName+"\"",out networkUrl);
            SetNetworkState(true);Clipboard.SetText(networkUrl);status.Text="HTTPS host running. Private link copied. Stop the host to revoke access.";
        }
    }
    [STAThread] static int Main(string[] args){
        try{
            if(!File.Exists(Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"FolderGateHost.exe")))throw new Exception("Host missing. Run FolderGate Setup again.");
            if(Array.IndexOf(args,"--self-test")>=0)return 0;
            Application.EnableVisualStyles();Application.Run(new Controller());return 0;
        }catch(Exception e){MessageBox.Show(e.Message,"FolderGate");return 1;}
    }
}
