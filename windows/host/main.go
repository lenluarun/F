package main

import (
 "bufio"
 "context"
 "crypto/rand"
 "crypto/subtle"
 "crypto/tls"
 "crypto/x509"
 "encoding/base64"
 "encoding/json"
 "flag"
 "fmt"
 "io"
 "net"
 "net/http"
 "os"
 "os/exec"
 "path/filepath"
 "strings"
 "sort"
 "sync"
 "sync/atomic"
 "time"
)

type bridge struct { ctx context.Context; mu sync.Mutex; cmd *exec.Cmd; input io.WriteCloser; output *bufio.Reader; exe string; network bool }
func (b *bridge) close() {
 if b.cmd!=nil { b.input.Close(); b.cmd.Process.Kill(); b.cmd.Wait(); b.cmd=nil }
}
func (b *bridge) start() error {
 mode:="--stdio"; if b.network {mode="--network"}
 c:=exec.CommandContext(b.ctx,b.exe,mode)
 in,err:=c.StdinPipe();if err!=nil{return err}
 out,err:=c.StdoutPipe();if err!=nil{return err}
 if err=c.Start();err!=nil{return err}
 b.cmd=c;b.input=in;b.output=bufio.NewReader(out)
 if _,err=fmt.Fprintln(in,`{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25"}}`);err!=nil{return err}
 if _,err=b.output.ReadBytes('\n');err!=nil{return err}
 _,err=fmt.Fprintln(in,`{"jsonrpc":"2.0","method":"notifications/initialized"}`);return err
}
func (b *bridge) call(req json.RawMessage)(json.RawMessage,error){
 if b.cmd==nil {if err:=b.start();err!=nil{b.close();return nil,err}}
 data,err:=json.Marshal(map[string]any{"jsonrpc":"2.0","id":2,"method":"tools/call","params":req})
 if err!=nil{return nil,err}
 if _,err=fmt.Fprintln(b.input,string(data));err!=nil{b.close();return nil,err}
 reply,err:=b.output.ReadBytes('\n');if err!=nil{b.close();return nil,err}
 var v struct {Result json.RawMessage};err=json.Unmarshal(reply,&v)
 if err!=nil || len(v.Result)==0{return nil,fmt.Errorf("invalid native reply")}
 return v.Result,nil
}
func run() error {
 lan:=flag.String("lan","","Private IPv4 address");cert:=flag.String("cert","","TLS certificate");key:=flag.String("key","","TLS key");flag.Parse()
 network:=*lan!="";bind:="127.0.0.1";scheme:="http"
 var pair tls.Certificate
 if network{
  ip:=net.ParseIP(*lan);if ip==nil||ip.To4()==nil||!ip.IsPrivate(){return fmt.Errorf("select a private IPv4 address")}
  var err error;pair,err=tls.LoadX509KeyPair(*cert,*key);if err!=nil{return err}
  leaf,e:=x509.ParseCertificate(pair.Certificate[0]);if e!=nil{return e}
  if e=leaf.VerifyHostname(ip.String());e!=nil{return e}
  if time.Now().Before(leaf.NotBefore)||time.Now().After(leaf.NotAfter){return fmt.Errorf("certificate is outside its validity period")}
  bind=ip.String();scheme="https"
 }
 exe,err:=os.Executable();if err!=nil{return err};base:=filepath.Dir(exe)
 listener,err:=net.Listen("tcp4",net.JoinHostPort(bind,"0"));if err!=nil{return err}
 address:=listener.Addr().String();origin:=scheme+"://"+address
 secret:=make([]byte,32);if _,err=rand.Read(secret);err!=nil{return err};token:=base64.RawURLEncoding.EncodeToString(secret)
 assets:=map[string]bool{}
 for _,p:=range strings.Fields("/ /index.html /desktop.js /connect.html /desktop.css /console.js /demo/ /demo/index.html /demo/components.js /demo/app.js /demo/qr.js /demo/bridge.svg /demo/style.css /demo/logo.png /remote.html /ribbon.webp"){assets[p]=true}
 files:=http.FileServer(http.Dir(filepath.Join(base,"app")))
 ctx,cancel:=context.WithCancel(context.Background());defer cancel()
 worker:=bridge{ctx:ctx,exe:filepath.Join(base,"FolderGateMcp.exe"),network:network}
 var lanActive atomic.Bool
 started:=time.Now().UTC()
 var logMu sync.Mutex
 localDir,err:=os.UserConfigDir();if err!=nil{return err}
 logDir:=filepath.Join(localDir,"Lenlu Groups","FolderGate");if err=os.MkdirAll(logDir,0700);err!=nil{return err}
 logPath:=filepath.Join(logDir,"host.log")
 logEvent:=func(action string){logMu.Lock();defer logMu.Unlock()
  if st,e:=os.Stat(logPath);e==nil&&st.Size()>512*1024{os.Rename(logPath,logPath+".previous")}
  f,e:=os.OpenFile(logPath,os.O_CREATE|os.O_WRONLY|os.O_APPEND,0600);if e==nil{fmt.Fprintln(f,time.Now().UTC().Format(time.RFC3339),scheme,action);f.Close()}
 }
 server:=&http.Server{ReadHeaderTimeout:5*time.Second,ReadTimeout:15*time.Second,IdleTimeout:30*time.Second,MaxHeaderBytes:16384}
 server.Handler=http.HandlerFunc(func(w http.ResponseWriter,r *http.Request){
  if r.Host!=address {http.NotFound(w,r);return}
  w.Header().Set("Cache-Control","no-store");w.Header().Set("X-Frame-Options","DENY");w.Header().Set("X-Content-Type-Options","nosniff");w.Header().Set("Referrer-Policy","no-referrer")
  if r.URL.Path=="/health" && r.Method=="GET"{fmt.Fprint(w,"ready");return}
  if strings.HasPrefix(r.URL.Path,"/api/"){
   if (r.Header.Get("Origin")!="" && r.Header.Get("Origin")!=origin)||r.Header.Get("X-FolderGate")!="dashboard" || (network&&subtle.ConstantTimeCompare([]byte(r.Header.Get("Authorization")),[]byte("Bearer "+token))!=1){
    // An HTTP/1.1 client can send headers before the encrypted POST body.
    // Consume a bounded body before returning the denial and closing TLS.
    if r.ContentLength>=0 && r.ContentLength<=400000 {_,_=io.Copy(io.Discard,http.MaxBytesReader(w,r.Body,400000))}
    http.Error(w,"Forbidden",403);return
   }
   w.Header().Set("Content-Type","application/json")
   switch {
   case r.URL.Path=="/api/status" && r.Method=="GET":
    json.NewEncoder(w).Encode(map[string]any{"mode":scheme,"address":origin,"started":started,"lanActive":lanActive.Load()});return
   case r.URL.Path=="/api/logs" && r.Method=="GET" && !network:
    logMu.Lock();body,_:=os.ReadFile(logPath);logMu.Unlock();audit,_:=os.ReadFile(filepath.Join(logDir,"mcp.log"));lines:=strings.Split(strings.TrimSpace(string(body)+string(audit)),"\n");sort.Strings(lines);if len(lines)>80{lines=lines[len(lines)-80:]};json.NewEncoder(w).Encode(lines);return
   case (r.URL.Path=="/api/network"||r.URL.Path=="/api/network-stop") && r.Method=="POST" && !network:
    fmt.Println(strings.TrimPrefix(r.URL.Path,"/api/"));fmt.Fprint(w,"{}");return
   case r.URL.Path=="/api/install" && r.Method=="POST" && !network:
    var choice struct{Browser string};if e:=json.NewDecoder(http.MaxBytesReader(w,r.Body,1024)).Decode(&choice);e!=nil{http.Error(w,"Browser selection required",400);return}
    relative,page:="Google/Chrome/Application/chrome.exe","chrome://extensions";if choice.Browser=="edge"{relative,page="Microsoft/Edge/Application/msedge.exe","edge://extensions"}else if choice.Browser!="chrome"{http.Error(w,"Choose Chrome or Edge",400);return}
    opened:=false;for _,env:=range []string{"ProgramFiles","ProgramFiles(x86)","LOCALAPPDATA"}{root:=os.Getenv(env);if root==""{continue};browser:=filepath.Join(root,filepath.FromSlash(relative));if _,e:=os.Stat(browser);e==nil{manager:=exec.Command(browser,page);if e=manager.Start();e==nil{go manager.Wait();opened=true;break}}}
    cmd:=exec.Command("explorer.exe",filepath.Join(base,"extension"));if e:=cmd.Start();e!=nil{http.Error(w,"Could not open extension folder",500);return};go cmd.Wait();json.NewEncoder(w).Encode(map[string]bool{"managerOpened":opened});return
   case r.URL.Path=="/api/tool" && r.Method=="POST":
    if !worker.mu.TryLock(){http.Error(w,"A request is awaiting desktop approval",409);return};defer worker.mu.Unlock()
    raw,e:=io.ReadAll(http.MaxBytesReader(w,r.Body,400000));if e!=nil||!json.Valid(raw){http.Error(w,"Invalid request",400);return}
    var request struct{Name string};json.Unmarshal(raw,&request)
    switch request.Name{case "list_directory","read_text_file","write_text_file":default:http.Error(w,"Unsupported tool",400);return}
    logEvent(request.Name+" requested")
    reply,e:=worker.call(raw);if e!=nil{logEvent(request.Name+" failed");http.Error(w,"Desktop approval process unavailable",503);return}
    var result struct{IsError bool};json.Unmarshal(reply,&result);if result.IsError{logEvent(request.Name+" declined or failed")}else{logEvent(request.Name+" approved")}
    w.Write(reply);return
   case r.URL.Path=="/api/disconnect" && r.Method=="POST":
    if !worker.mu.TryLock(){http.Error(w,"Finish the pending review first",409);return};worker.close();worker.mu.Unlock();logEvent("Workspace session ended");fmt.Fprint(w,"{}");return
   };http.NotFound(w,r);return
  }
  if !assets[r.URL.Path]||(r.Method!="GET"&&r.Method!="HEAD"){http.NotFound(w,r);return}
  files.ServeHTTP(w,r)
 })
 url:=origin+"/";if network{url=origin+"/remote.html#"+token}
 fmt.Println(url);logEvent("Host started")
 go func(){scan:=bufio.NewScanner(os.Stdin);for scan.Scan(){lanActive.Store(scan.Text()=="lan-on")};server.Close()}()
 if network {
  server.TLSConfig=&tls.Config{Certificates:[]tls.Certificate{pair},MinVersion:tls.VersionTLS12}
  err=server.ServeTLS(listener,"","")
 } else {err=server.Serve(listener)}
 // Exiting the controller revokes access and terminates pending native approval.
 cancel();worker.mu.Lock();worker.close();worker.mu.Unlock()
 logEvent("Host stopped");if err==http.ErrServerClosed{return nil};return err
}
func main(){if err:=run();err!=nil{fmt.Fprintln(os.Stderr,err);os.Exit(1)}}
