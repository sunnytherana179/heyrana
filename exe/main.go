// DXF Opener: a tiny offline DXF viewer. Double-click it, or open a .dxf with it.
// It serves the embedded viewer on 127.0.0.1 (random port), opens your browser, and exits when the tab is closed.
package main

import (
	_ "embed"
	"flag"
	"fmt"
	"net"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"sync/atomic"
	"time"
)

//go:embed dxf-viewer.html
var viewer []byte

func openBrowser(u string) {
	var cmd *exec.Cmd
	switch runtime.GOOS {
	case "windows":
		cmd = exec.Command("rundll32", "url.dll,FileProtocolHandler", u)
	case "darwin":
		cmd = exec.Command("open", u)
	default:
		cmd = exec.Command("xdg-open", u)
	}
	_ = cmd.Start()
}

func main() {
	noBrowser := flag.Bool("no-browser", false, "do not open a browser (for testing)")
	port := flag.Int("port", 0, "port to listen on (default: random)")
	flag.Parse()

	var file []byte
	var fileName string
	if flag.NArg() > 0 {
		b, err := os.ReadFile(flag.Arg(0))
		if err == nil {
			file, fileName = b, filepath.Base(flag.Arg(0))
		}
	}

	ln, err := net.Listen("tcp", fmt.Sprintf("127.0.0.1:%d", *port))
	if err != nil {
		os.Exit(1)
	}
	addr := ln.Addr().String()
	var lastPing atomic.Int64
	lastPing.Store(time.Now().UnixNano())
	var pinged atomic.Bool

	mux := http.NewServeMux()
	guard := func(h http.HandlerFunc) http.HandlerFunc { // only answer requests addressed to our own loopback address
		return func(w http.ResponseWriter, r *http.Request) {
			if r.Host != addr {
				http.Error(w, "forbidden", http.StatusForbidden)
				return
			}
			w.Header().Set("Cache-Control", "no-store")
			h(w, r)
		}
	}
	mux.HandleFunc("/", guard(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/" {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		_, _ = w.Write(viewer)
	}))
	mux.HandleFunc("/__file", guard(func(w http.ResponseWriter, r *http.Request) {
		if file == nil {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		w.Header().Set("X-Filename", url.PathEscape(fileName))
		w.Header().Set("Content-Type", "application/octet-stream")
		_, _ = w.Write(file)
	}))
	mux.HandleFunc("/__ping", guard(func(w http.ResponseWriter, r *http.Request) {
		pinged.Store(true)
		lastPing.Store(time.Now().UnixNano())
		w.WriteHeader(http.StatusNoContent)
	}))

	go func() { // quit when the browser tab is closed
		for range time.Tick(2 * time.Second) {
			idle := time.Since(time.Unix(0, lastPing.Load()))
			if (pinged.Load() && idle > 30*time.Second) || idle > 2*time.Minute {
				os.Exit(0)
			}
		}
	}()

	if !*noBrowser {
		openBrowser("http://" + addr + "/")
	} else {
		fmt.Println("listening on http://" + addr + "/")
	}
	_ = http.Serve(ln, mux)
}
