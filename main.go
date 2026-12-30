package main

import (
	"embed"
	"flag"
	"log"
	"os"

	"github.com/wailsapp/wails/v3/pkg/application"

	"functype/internal/coach"
)

//go:embed all:frontend/dist
var assets embed.FS

// noSandboxArgs 在显式开启时追加关闭渲染进程沙箱的浏览器参数。
//
// 某些受限环境（无桌面会话、受控沙箱）里 WebView2 的渲染进程起不来，
// 表现为窗口正常创建、HTML 能取到，但脚本不执行、界面空白。
// 遇到这种情况可以设置环境变量 TYPING_COACH_NO_SANDBOX=1 再启动。
func noSandboxArgs() []string {
	if os.Getenv("TYPING_COACH_NO_SANDBOX") != "1" {
		return nil
	}
	return []string{"--no-sandbox", "--disable-gpu-sandbox"}
}

func main() {
	dump := flag.String("dump", "", "导出课程与进度 JSON 到指定路径后退出（用于浏览器预览调试）")
	flag.Parse()

	svc, err := coach.NewService()
	if err != nil {
		log.Fatal(err)
	}

	if *dump != "" {
		if err := svc.DumpTo(*dump); err != nil {
			log.Fatal(err)
		}
		log.Printf("已导出到 %s", *dump)
		return
	}

	app := application.New(application.Options{
		Name:        "FunType",
		Description: "趣打字：指法、拼音、中文输入进阶训练",
		Services: []application.Service{
			application.NewService(svc),
		},
		Windows: application.WindowsOptions{
			AdditionalBrowserArgs: noSandboxArgs(),
		},
		Assets: application.AssetOptions{
			Handler: application.AssetFileServerFS(assets),
		},
		Mac: application.MacOptions{
			ApplicationShouldTerminateAfterLastWindowClosed: true,
		},
	})

	app.Window.NewWithOptions(application.WebviewWindowOptions{
		Title:            "趣打字 · 打字进阶训练",
		Width:            1280,
		Height:           860,
		MinWidth:         1024,
		MinHeight:        700,
		BackgroundColour: application.NewRGB(246, 247, 251),
		URL:              "/",
	})

	if err := app.Run(); err != nil {
		log.Fatal(err)
	}
}
