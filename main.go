package main

import (
	"embed"
	"log"
	"os"

	"github.com/wailsapp/wails/v3/pkg/application"
)

//go:embed all:frontend
var frontendAssets embed.FS

//go:embed assets/wa-js.js
var waJsScript string

func main() {
	// 1. Anzisha app ya Wails
	app := application.New(application.Options{
		Name:        "WhatsApp Mod",
		Description: "WhatsApp Web WebView na Custom Mods",
		Assets: application.AssetOptions{
			Handler: application.AssetFileServerFS(frontendAssets),
		},
		Mac: application.MacOptions{
			ApplicationShouldTerminateAfterLastWindowClosed: true,
		},
	})

	// 2. Unda dirisha la WebView litakalobeba WhatsApp Web
	window := app.NewWindow(application.WebviewWindowOptions{
		Title:     "WhatsApp Mod App",
		Width:     1280,
		Height:    800,
		// Tunatumia User-Agent ya Desktop ili WhatsApp Web ikubali kufunguka na kutoa QR Code
		UserAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
		URL:       "https://web.whatsapp.com",
	})

	// 3. Ikisoma tu kwamba ukurasa umefunguka, inachoma (inject) ile script ya wa-js.js
	window.OnWindowEvent(application.WindowsEventTypeCreated, func(e *application.WindowEvent) {
		// Tunasubiri kidogo ukurasa ukae sawa, kisha tunadunga script yetu
		go func() {
			// Unaweza pia kusoma moja kwa moja kutoka kwenye faili ikiwa unataka kuedit kwa urahisi
			scriptBytes, err := os.ReadFile("assets/wa-js.js")
			var jsCode string
			if err != nil {
				// Kama faili halisomeki nje, inatumia ile iliyopo ndani ya embed
				jsCode = waJsScript
			} else {
				jsCode = string(scriptBytes)
			}

			// Inatuma amri ya kuendesha JS kwenye WebView ya WhatsApp
			window.ExecJS(jsCode)
		}()
	})

	// 4. Endesha app
	err := app.Run()
	if err != nil {
		log.Fatal(err)
	}
}
