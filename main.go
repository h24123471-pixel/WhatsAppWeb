package main

import (
	_ "embed"
	"log"

	"github.com/wailsapp/wails/v3/pkg/application"
)

//go:embed assets/wa-js.js
var waJsScript string

func main() {
	// 1. Anzisha app ya Wails v3 (Hatuhitaji tena kusoma embed.FS ya frontend kwa sababu tunatumia URL ya nje)
	app := application.New(application.Options{
		Name:        "WhatsApp Mod",
		Description: "WhatsApp Web WebView na Custom Mods",
		Mac: application.MacOptions{
			ApplicationShouldTerminateAfterLastWindowClosed: true,
		},
	})

	// 2. Unda dirisha jipya linalofungua moja kwa moja WhatsApp Web
	window := app.Window.NewWithOptions(application.WebviewWindowOptions{
		Title:  "WhatsApp Mod App",
		Width:  1280,
		Height: 800,
		// User-Agent ya PC ili WhatsApp Web itoe QR Code vizuri
		UserAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.0.0",
		URL:       "https://web.whatsapp.com",
	})

	// 3. Ikifunguka tu, inachoma (inject) ile script ya wa-js.js kwa usalama kupitia variable iliyosomwa na //go:embed
	window.OnWindowEvent(application.WindowsEventTypeCreated, func(e *application.WindowEvent) {
		go func() {
			if waJsScript != "" {
				window.ExecJS(waJsScript)
			}
		}()
	})

	// 4. Endesha app
	err := app.Run()
	if err != nil {
		log.Fatal(err)
	}
}
