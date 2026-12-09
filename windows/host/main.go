// FolderGate serves its packaged interface to a dedicated local Edge window.
package main

import (
	"fmt"
	"io"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"
)

func main() {
	exe, err := os.Executable()
	if err != nil { panic(err) }
	root := filepath.Join(filepath.Dir(exe), "app")
	listener, err := net.Listen("tcp4", "127.0.0.1:0")
	if err != nil { panic(err) }
	address := listener.Addr().String()
	assets := map[string]bool{}
	for _, path := range []string{"/", "/index.html", "/desktop.js", "/connect.html", "/demo/components.js", "/desktop.css", "/demo/", "/demo/index.html", "/demo/app.js", "/demo/qr.js", "/demo/bridge.svg", "/demo/style.css", "/demo/logo.png"} { assets[path] = true }
	files := http.FileServer(http.Dir(root))
	server := &http.Server{
		ReadHeaderTimeout: 5*time.Second, IdleTimeout: 30*time.Second,
		Handler: http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if r.Host != address || !assets[r.URL.Path] || (r.Method != "GET" && r.Method != "HEAD") {
				http.NotFound(w,r); return
			}
			w.Header().Set("X-Content-Type-Options","nosniff")
			w.Header().Set("X-Frame-Options","DENY")
			w.Header().Set("Cache-Control","no-store")
			if strings.HasSuffix(r.URL.Path, "index.html") || r.URL.Path == "/" {
				w.Header().Set("Referrer-Policy","no-referrer")
			}
			files.ServeHTTP(w,r)
		}),
	}
	fmt.Println("http://" + address + "/")
	go func(){ _,_ = io.Copy(io.Discard,os.Stdin); _ = server.Close() }()
	if err := server.Serve(listener); err != nil && err != http.ErrServerClosed { panic(err) }
}
