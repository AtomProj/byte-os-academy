// ByteOS // WinLab Academy — Нативный десктопный лаунчер для Windows (.exe)
// Содержит весь фронтенд внутри бинарника (//go:embed), поднимает реальный
// локальный HTTP-сервер на 127.0.0.1 и открывает чистое десктопное окно
// без адресной строки и вкладок через встроенный в Windows Edge App Mode.

package main

import (
	"context"
	"embed"
	"encoding/json"
	"fmt"
	"io/fs"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"time"
)

//go:embed all:dist
var embeddedUI embed.FS

func main() {
	distFS, err := fs.Sub(embeddedUI, "dist")
	if err != nil {
		os.Exit(1)
	}

	mux := http.NewServeMux()
	shutdownCh := make(chan struct{}, 1)

	// Живой эндпоинт самопроверки: фронтенд видит, что работает внутри нативного .exe
	mux.HandleFunc("/api/ping", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json; charset=utf-8")
		_ = json.NewEncoder(w).Encode(map[string]any{
			"ok":     true,
			"engine": "byteos-go-native",
			"os":     runtime.GOOS,
			"arch":   runtime.GOARCH,
		})
	})

	// Настоящий локальный loopback-эндпоинт для модуля NetPacket.exe
	mux.HandleFunc("/api/live/echo", func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()
		w.Header().Set("Content-Type", "application/json; charset=utf-8")
		w.Header().Set("X-ByteOS-Engine", "Go-1.24-Native")
		_ = json.NewEncoder(w).Encode(map[string]any{
			"ok":             true,
			"method":         r.URL.Query().Get("method"),
			"path":           r.URL.Query().Get("path"),
			"remote_addr":    r.RemoteAddr,
			"server_time_ms": fmt.Sprintf("%.2f", float64(time.Since(start).Microseconds())/1000.0),
		})
	})

	mux.HandleFunc("/api/shutdown", func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusNoContent)
		select {
		case shutdownCh <- struct{}{}:
		default:
		}
	})

	// Раздаём встроенную ОС из памяти .exe
	mux.Handle("/", http.FileServerFS(distFS))

	listener, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		os.Exit(1)
	}
	port := listener.Addr().(*net.TCPAddr).Port
	url := fmt.Sprintf("http://127.0.0.1:%d/?native=1", port)

	server := &http.Server{
		Handler:           mux,
		ReadHeaderTimeout: 5 * time.Second,
	}

	go func() {
		_ = server.Serve(listener)
	}()

	// Открываем нативное десктопное окно без вкладок и адресной строки
	if browserExe := findAppBrowser(); browserExe != "" {
		profileDir, _ := os.MkdirTemp("", "byteos-winlab-profile-*")
		args := []string{
			"--app=" + url,
			"--window-size=1440,900",
			"--no-first-run",
			"--no-default-browser-check",
			"--disable-features=TranslateUI",
		}
		if profileDir != "" {
			args = append(args, "--user-data-dir="+profileDir)
		}
		cmd := exec.Command(browserExe, args...)
		if err := cmd.Start(); err == nil {
			// Ждём закрытия окна пользователем — никаких «зависших» фоновых процессов!
			_ = cmd.Wait()
			if profileDir != "" {
				_ = os.RemoveAll(profileDir)
			}
			gracefulStop(server)
			return
		}
	}

	// Запасной путь: открыть в браузере по умолчанию
	openFallbackBrowser(url)
	select {
	case <-shutdownCh:
	case <-time.After(6 * time.Hour):
	}
	gracefulStop(server)
}

func gracefulStop(server *http.Server) {
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	_ = server.Shutdown(ctx)
}

func findAppBrowser() string {
	var candidates []string
	if runtime.GOOS == "windows" {
		pf := os.Getenv("ProgramFiles")
		pf86 := os.Getenv("ProgramFiles(x86)")
		localApp := os.Getenv("LOCALAPPDATA")
		for _, base := range []string{pf86, pf, localApp} {
			if base == "" {
				continue
			}
			candidates = append(candidates,
				filepath.Join(base, "Microsoft", "Edge", "Application", "msedge.exe"),
				filepath.Join(base, "Google", "Chrome", "Application", "chrome.exe"),
				filepath.Join(base, "Yandex", "YandexBrowser", "Application", "browser.exe"),
			)
		}
	} else {
		for _, name := range []string{"microsoft-edge", "google-chrome", "chromium", "chromium-browser"} {
			if p, err := exec.LookPath(name); err == nil {
				candidates = append(candidates, p)
			}
		}
	}

	for _, c := range candidates {
		if st, err := os.Stat(c); err == nil && !st.IsDir() {
			return c
		}
	}
	return ""
}

func openFallbackBrowser(url string) {
	switch runtime.GOOS {
	case "windows":
		_ = exec.Command("rundll32", "url.dll,FileProtocolHandler", url).Start()
	case "darwin":
		_ = exec.Command("open", url).Start()
	default:
		_ = exec.Command("xdg-open", url).Start()
	}
}
