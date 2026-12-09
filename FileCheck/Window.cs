using System;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace Lenlu.FileCheck {
    internal sealed class Banner : Panel {
        readonly Image productLogo=Art("product-logo");
        internal static Image Art(string name){
            using(var stream=Assembly.GetExecutingAssembly().GetManifestResourceStream(name+".png"))
            using(var image=Image.FromStream(stream))return new Bitmap(image);
        }
        public Banner(){DoubleBuffered=true;AccessibleName="Lenlu FileCheck";Dock=DockStyle.Fill;}
        protected override void OnPaint(PaintEventArgs e){
            base.OnPaint(e);var g=e.Graphics;var r=ClientRectangle;if(r.Width<=0||r.Height<=0)return;
            using(var grad=new LinearGradientBrush(r,Color.FromArgb(11,17,32),Color.FromArgb(20,53,107),0f))g.FillRectangle(grad,r);
            using(var pen=new Pen(Color.FromArgb(38,89,153),1)){
                for(int x=Width-265;x<Width+120;x+=24)g.DrawLine(pen,x,0,x-76,Height);
            }
            using(var font=new Font("Segoe UI",24,FontStyle.Bold))
                g.DrawString("FileCheck",font,Brushes.White,22,12);
            using(var font=new Font("Segoe UI",10))
                g.DrawString("Find identical files across a folder and its subfolders.",font,Brushes.White,26,62);
            g.InterpolationMode=InterpolationMode.HighQualityBicubic;
            int tile=Height-20;
            var badge=new Rectangle(Width-tile-22,10,tile,tile);
            g.FillRectangle(Brushes.White,badge);
            int w=tile-16,h=w*productLogo.Height/productLogo.Width;
            g.DrawImage(productLogo,badge.Left+8,badge.Top+(tile-h)/2,w,h);
        }
        protected override void Dispose(bool disposing){if(disposing)productLogo.Dispose();base.Dispose(disposing);}
    }
    internal sealed class Window : Form {
        static readonly Color Navy=Color.FromArgb(11,17,32),Royal=Color.FromArgb(26,84,212),Ink=Color.FromArgb(32,50,75);
        readonly TextBox folder=new TextBox(),filter=new TextBox();
        readonly CheckBox nested=new CheckBox{Text="Include subfolders",Checked=true,AutoSize=true};
        readonly ComboBox minimum=new ComboBox{DropDownStyle=ComboBoxStyle.DropDownList,Width=110};
        readonly ListView groups=Grid(),paths=Grid();
        readonly Label scanned=new Label(),sets=new Label(),bytes=new Label(),status=new Label();
        readonly Button scan,pick,cancel,export,locate,issues;
        readonly System.Windows.Forms.Timer ticker=new System.Windows.Forms.Timer{Interval=200};
        CancellationTokenSource active;
        Report report;string progress="";
        static ListView Grid(){return new ListView{View=View.Details,FullRowSelect=true,HideSelection=false,MultiSelect=false,Dock=DockStyle.Fill,BorderStyle=BorderStyle.FixedSingle};}
        static Button Btn(string text,Action action,bool primary=false){
            var b=new Button{Text=text,AutoSize=true,Height=32,Padding=new Padding(7,1,7,1),FlatStyle=FlatStyle.Flat,ForeColor=primary?Color.White:Ink,BackColor=primary?Royal:Color.White,Cursor=Cursors.Hand};
            b.FlatAppearance.BorderColor=primary?Royal:Color.FromArgb(195,208,225);b.Click+=(s,e)=>action();return b;
        }
        static Label LabelOf(string text){return new Label{Text=text,AutoSize=true,Margin=new Padding(5,7,6,2),ForeColor=Ink};}
        static Panel Metric(string title,Label value){
            var p=new Panel{Dock=DockStyle.Fill,BackColor=Color.FromArgb(233,241,251),Margin=new Padding(3)};
            var name=LabelOf(title);name.Location=new Point(11,4);
            value.Location=new Point(10,23);value.AutoSize=true;value.Font=new Font("Segoe UI",14,FontStyle.Bold);value.ForeColor=Navy;value.Text="—";
            p.Controls.Add(name);p.Controls.Add(value);return p;
        }
        static string SizeText(long n){string[] units={"B","KiB","MiB","GiB","TiB","PiB","EiB"};double v=n;int i=0;while(v>=1024&&i<units.Length-1){v/=1024;i++;}return v.ToString(i==0?"0":"0.##")+" "+units[i];}
        public Window(string initial){
            Text="Lenlu FileCheck";Font=new Font("Segoe UI",9.5f);BackColor=Color.White;ForeColor=Ink;StartPosition=FormStartPosition.CenterScreen;
            ClientSize=new Size(980,695);MinimumSize=new Size(795,640);AutoScaleMode=AutoScaleMode.Dpi;Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            var shell=new TableLayoutPanel{Dock=DockStyle.Fill,ColumnCount=1,RowCount=3,Margin=Padding.Empty};
            shell.RowStyles.Add(new RowStyle(SizeType.Absolute,100));shell.RowStyles.Add(new RowStyle(SizeType.Percent,100));shell.RowStyles.Add(new RowStyle(SizeType.Absolute,51));Controls.Add(shell);
            var banner=new Banner{Margin=Padding.Empty};shell.Controls.Add(banner,0,0);
            var content=new TableLayoutPanel{Dock=DockStyle.Fill,ColumnCount=1,Padding=new Padding(16,9,16,5),RowCount=7};
            foreach(int h in new[]{35,38,65,39})content.RowStyles.Add(new RowStyle(SizeType.Absolute,h));
            content.RowStyles.Add(new RowStyle(SizeType.Percent,100));content.RowStyles.Add(new RowStyle(SizeType.Absolute,38));content.RowStyles.Add(new RowStyle(SizeType.Absolute,28));shell.Controls.Add(content,0,1);
            var source=new TableLayoutPanel{Dock=DockStyle.Fill,ColumnCount=3,Margin=Padding.Empty};source.ColumnStyles.Add(new ColumnStyle(SizeType.AutoSize));source.ColumnStyles.Add(new ColumnStyle(SizeType.Percent,100));source.ColumnStyles.Add(new ColumnStyle(SizeType.AutoSize));
            source.Controls.Add(LabelOf("Folder"),0,0);folder.Dock=DockStyle.Fill;folder.AccessibleName="Scan folder";folder.Text=initial;source.Controls.Add(folder,1,0);
            pick=Btn("Browse…",Choose);source.Controls.Add(pick,2,0);content.Controls.Add(source,0,0);
            var options=new FlowLayoutPanel{Dock=DockStyle.Fill,WrapContents=false,Margin=Padding.Empty};
            nested.Margin=new Padding(5,7,12,0);options.Controls.Add(nested);options.Controls.Add(LabelOf("Minimum size"));
            minimum.Items.AddRange(new object[]{"1 byte","1 KiB","1 MiB","10 MiB","100 MiB"});minimum.SelectedIndex=0;minimum.AccessibleName="Minimum file size";options.Controls.Add(minimum);
            scan=Btn("Scan folder",Start,true);cancel=Btn("Cancel",()=>{if(active!=null)active.Cancel();});cancel.Enabled=false;options.Controls.Add(scan);options.Controls.Add(cancel);content.Controls.Add(options,0,1);
            var metrics=new TableLayoutPanel{Dock=DockStyle.Fill,ColumnCount=3,Margin=Padding.Empty};
            for(int i=0;i<3;i++)metrics.ColumnStyles.Add(new ColumnStyle(SizeType.Percent,33.333f));
            metrics.Controls.Add(Metric("Files indexed",scanned));metrics.Controls.Add(Metric("Duplicate groups",sets));metrics.Controls.Add(Metric("Extra copy size",bytes));content.Controls.Add(metrics,0,2);
            var search=new FlowLayoutPanel{Dock=DockStyle.Fill,WrapContents=false};search.Controls.Add(LabelOf("Filter results"));filter.Width=275;filter.AccessibleName="Filter paths";filter.TextChanged+=(s,e)=>RenderGroups();search.Controls.Add(filter);content.Controls.Add(search,0,3);
            var split=new SplitContainer{Dock=DockStyle.Fill,Size=new Size(850,260),SplitterDistance=310,SplitterWidth=7};
            groups.Columns.Add("Duplicate group",145);groups.Columns.Add("Copies",65);groups.Columns.Add("Extra size",85);
            paths.Columns.Add("Matching file path",510);paths.Columns.Add("File size",84);groups.AccessibleName="Duplicate groups";paths.AccessibleName="Matching files";
            groups.SelectedIndexChanged+=(s,e)=>RenderPaths();paths.DoubleClick+=(s,e)=>Reveal();split.Panel1.Controls.Add(groups);split.Panel2.Controls.Add(paths);content.Controls.Add(split,0,4);
            var actions=new FlowLayoutPanel{Dock=DockStyle.Fill,Margin=Padding.Empty};
            locate=Btn("Show in Explorer",Reveal);export=Btn("Export CSV…",Export);issues=Btn("Skipped entries",ShowIssues);actions.Controls.AddRange(new Control[]{locate,export,issues});content.Controls.Add(actions,0,5);
            status.Text="Choose a folder to check for duplicate content.";status.Dock=DockStyle.Fill;status.AutoEllipsis=true;status.AccessibleName="Scan status";content.Controls.Add(status,0,6);
            var footer=new Panel{Dock=DockStyle.Fill,BackColor=Navy,Margin=Padding.Empty};
            var brand=new PictureBox{Image=Banner.Art("footer"),SizeMode=PictureBoxSizeMode.Zoom,Bounds=new Rectangle(21,8,104,35),AccessibleName="Lenlu Groups monochrome logo"};footer.Controls.Add(brand);
            footer.Controls.Add(new Label{Text="A digital product by Lenlu Groups",ForeColor=Color.White,AutoSize=true,Location=new Point(143,17)});shell.Controls.Add(footer,0,2);
            ticker.Tick+=(s,e)=>{status.Text=Volatile.Read(ref progress);};
            FormClosing+=(s,e)=>{if(active!=null){e.Cancel=true;active.Cancel();status.Text="Cancelling scan…";}};
            EnableActions();
        }
        void Choose(){using(var dialog=new FolderBrowserDialog{ShowNewFolderButton=false,Description="Choose a folder to scan"})if(dialog.ShowDialog(this)==DialogResult.OK)folder.Text=dialog.SelectedPath;}
        void EnableActions(){
            bool idle=active==null;scan.Enabled=pick.Enabled=folder.Enabled=nested.Enabled=minimum.Enabled=idle;cancel.Enabled=!idle;
            export.Enabled=idle&&report!=null&&report.Groups.Count>0;issues.Enabled=idle&&report!=null&&report.Issues.Count>0;locate.Enabled=idle&&paths.SelectedItems.Count==1;
        }
        async void Start(){
            if(active!=null)return;
            string root=folder.Text.Trim();if(!Directory.Exists(root)){status.Text="Enter an existing folder or choose Browse.";return;}
            bool recurse=nested.Checked;long limit=new long[]{1,1024,1048576,10485760,104857600}[minimum.SelectedIndex];
            active=new CancellationTokenSource();var token=active.Token;report=null;RenderGroups();scanned.Text=sets.Text=bytes.Text="—";EnableActions();
            progress="Starting scan…";ticker.Start();
            try{
                report=await Task.Run(()=>Scanner.Scan(root,recurse,limit,token,s=>Volatile.Write(ref progress,s)));
                scanned.Text=report.Files.ToString("N0");sets.Text=report.Groups.Count.ToString("N0");bytes.Text=SizeText(report.Groups.Sum(g=>g.ExtraBytes));
                RenderGroups();status.Text="Scan complete · "+report.Groups.Count+" duplicate group(s) · "+report.Issues.Count+" skipped · "+root;
            }catch(OperationCanceledException){status.Text="Scan cancelled.";}catch(Exception e){status.Text="Scan failed · "+e.Message;}
            finally{ticker.Stop();active.Dispose();active=null;EnableActions();}
        }
        void RenderGroups(){
            groups.BeginUpdate();
            try{groups.Items.Clear();paths.Items.Clear();if(report!=null){
                for(int i=0;i<report.Groups.Count;i++){var g=report.Groups[i];
                    if(!g.Paths.Any(p=>p.IndexOf(filter.Text,StringComparison.OrdinalIgnoreCase)>=0))continue;
                    var item=new ListViewItem(new[]{"Group "+(i+1),g.Paths.Count.ToString(),SizeText(g.ExtraBytes)}){Tag=g};groups.Items.Add(item);
                }
            }}finally{groups.EndUpdate();}
            if(groups.Items.Count>0)groups.Items[0].Selected=true;RenderPaths();
        }
        void RenderPaths(){paths.Items.Clear();if(groups.SelectedItems.Count>0){var g=(Match)groups.SelectedItems[0].Tag;foreach(var p in g.Paths)paths.Items.Add(new ListViewItem(new[]{p,SizeText(g.Size)}));}if(paths.Items.Count>0)paths.Items[0].Selected=true;EnableActions();}
        void Reveal(){if(paths.SelectedItems.Count==0)return;string p=paths.SelectedItems[0].Text;if(!File.Exists(p)){status.Text="File moved or unavailable. Run a new scan.";return;}
            try{Process.Start("explorer.exe","/select,\""+p+"\"");}catch(Exception e){status.Text=e.Message;}}
        void Export(){using(var dialog=new SaveFileDialog{FileName="Lenlu-FileCheck-report.csv",Filter="CSV report (*.csv)|*.csv",OverwritePrompt=true})
            if(dialog.ShowDialog(this)==DialogResult.OK)try{report.Export(dialog.FileName);status.Text="Report exported · "+dialog.FileName;}catch(Exception e){status.Text="Export failed · "+e.Message;}}
        void ShowIssues(){using(var view=new Form{Text="Skipped entries",Width=780,Height=400,StartPosition=FormStartPosition.CenterParent}){view.Controls.Add(new TextBox{Dock=DockStyle.Fill,ReadOnly=true,Multiline=true,ScrollBars=ScrollBars.Both,WordWrap=false,Text=string.Join(Environment.NewLine,report.Issues)});view.ShowDialog(this);}}
        [STAThread] static void Main(string[] args){Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);Application.Run(new Window(args.Length==1?args[0]:""));}
    }
}
