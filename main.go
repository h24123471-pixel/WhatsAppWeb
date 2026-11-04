package main

import (
	"embed"
	"log"

	"github.com/wailsapp/wails/v3/pkg/application"
)

//go:embed all:frontend
var assets embed.FS

func main() {
	// 1. Anzisha programu ya Wails v3
	app := application.New(application.Options{
		Name:        "WhatsApp Mod",
		Description: "WhatsApp Web WebView with custom mods via Wails",
		Services:    nil,
		Assets: application.AssetOptions{
			Handler: application.AssetFileServerFS(assets),
		},
		Mac: application.MacOptions{
			ApplicationShouldTerminateAfterLastWindowClosed: true,
		},
	})

	// 2. Unda Dirisha (Window) la App lenye WebView
	window := app.NewWindow(application.WebviewWindowOptions{
		Title:  "WhatsApp Web Mod",
		Width:  1280,
		Height: 800,
		// Hapa ndipo tunapobadilisha User-Agenti iwe ya Desktop (Chrome kwenye Windows)
		// ili WhatsApp Web itambue kuwa ni PC na ikupe QR Code moja kwa moja.
		UserAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
		URL:       "https://web.whatsapp.com",
	})

	// 3. Sikiliza ukurasa utakapomaliza kupakia (Load), kisha udunge WA-JS
	window.OnWindowEvent(application.WindowsEventTypeCreated, func(e *application.WindowEvent) {
		log.Println("[MOD] WebView imefunguka. WhatsApp Web inapakia...")
		
		// Hapa baadaye tutaongeza kodi ya kusoma assets/wa-js.js 
		// na kuidunga ndani ya hii WebView kupitia window.Eval()
	})

	// 4. Endesha app
	err := app.Run()
	if err != nil {
		log.Fatal(err)
	}
}
