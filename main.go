package main

import (
	"embed"
	"log"

	"github.com/wailsapp/wails/v3/pkg/application"
)

//go:embed all:frontend
var assets embed.FS

func main() {
	app := application.New(application.Options{
		Name:        "WhatsApp Mod",
		Description: "WhatsApp Web WebView with Wails",
		Assets: application.AssetOptions{
			Handler: application.AssetFileServerFS(assets),
		},
		Mac: application.MacOptions{
			ApplicationShouldTerminateAfterLastWindowClosed: true,
		},
	})

	_ = app.NewWindow(application.WebviewWindowOptions{
		Title:     "WhatsApp Web",
		Width:     1280,
		Height:    800,
		UserAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
		URL:       "https://web.whatsapp.com",
	})

	err := app.Run()
	if err != nil {
		log.Fatal(err)
	}
}
