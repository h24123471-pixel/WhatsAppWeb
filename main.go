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
	// 1. Anzisha app ya Wails v3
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

	// 2. Unda dirisha jipya kwa kutumia mtindo sahihi wa Wails v3 (app.Window.NewWithOptions)
	window := app.Window.NewWithOptions(application.WebviewWindowOptions{
		Title:  "WhatsApp Mod App",
		Width:  1280,
		Height: 800,
		// Tunatumia User-Agent ya Microsoft Edge ili WhatsApp Web itambue kama ni PC na itoe QR Code
		UserAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.0.0",
		URL:       "https://web.whatsapp.com",
	})

	// 3. Ikisoma tu kwamba ukurasa umefunguka, inachoma (inject) ile script ya wa-js.js kimya kimya
	window.OnWindowEvent(application.WindowsEventTypeCreated, func(e *application.WindowEvent) {
		go func() {
			scriptBytes, err := os.ReadFile("assets/wa-js.js")
			var jsCode string
			if err != nil {
				jsCode = waJsScript
			} else {
				jsCode = string(scriptBytes)
			}

			window.ExecJS(jsCode)
		}()
	})

	// 4. Endesha app
	err := app.Run()
	if err != nil {
		log.Fatal(err)
	}
}
