# 趣打字 · FunType

一款基于 Go + Wails v3 的跨平台打字练习应用（Windows / Linux / macOS），从指法入门一路进阶到拼音、中文输入法与成语积累。

项目地址：<https://github.com/baizhimin/FunType>

## 功能

**指法教学**：每个关卡先讲后练，教学页带彩色键盘（按手指分区着色）、手型示意图和「按键试试」实时演示，告诉你按下的键该用哪根手指。

**十关进阶体系**（共 58 个任务、174 颗星，逐级解锁）：

| 关卡 | 内容 | 模式 |
| --- | --- | --- |
| 1 基准键位 | ASDF JKL; 及其组合 | 严格按键 |
| 2 上排键位 | QWERTYUIOP | 严格按键 |
| 3 下排键位 | ZXCVBNM | 严格按键 |
| 4 键盘识别 | 看键帽按键，不显示目标 | 识别 |
| 5 拼音字母 | 声母、韵母、整体认读音节 | 拼音 |
| 6 拼音语句 | 看汉字打拼音 | 拼音 |
| 7 拼音文章 | 短文、古诗 | 拼音 |
| 8 中文输入 | 简单语句（输入法不限） | 输入法 |
| 9 成语专项 | 12 个固定任务（前 96 个常用成语）+ 随机抽题闯关 | 输入法 |
| 10 中文短文 | 短文、公版古诗 | 输入法 |

**星级与解锁**：准确率 ≥90% 得 1 星并解锁下一任务；速度与准确率同时达标可得 2、3 星。设置里可开启「自由练习」解锁全部关卡。

**成语解释**：成语任务每打完一条会弹出释义、出处和例句。数据来自开源《新华成语词典》数据集（`tools/idiom_raw.json`，约 3 万条），前 96 条固定关卡成语用手写释义覆盖（原始数据集有丢引号、乱码等问题）。

**成语词典**：收录词典中全部 29502 条四字成语，支持中文、无声调拼音和首字母搜索（如 `一心一意`、`yimengjingren`、`ymjr`），点击词条可展开出处与例句。882 条精选常用成语带「常用」标记，第 9 关的固定任务与随机闯关只从常用成语里出题，避免抽到生僻或不适龄的成语。

## 下载与发布

GitHub Releases 提供三平台预编译产物：<https://github.com/baizhimin/FunType/releases>

| 平台 | 产物 | 说明 |
| --- | --- | --- |
| Windows | `FunType-windows-amd64.exe` | 双击即可运行 |
| Linux | `FunType-linux-amd64.tar.gz` | 需要 GTK4 + WebKitGTK 6.0（Ubuntu 24.04+ / Debian 13+） |
| macOS（Intel） | `FunType-macos-amd64.zip` | x86_64，解压后打开 `FunType.app`（未公证，首次需右键打开；Apple Silicon 也可经 Rosetta 2 运行） |
| macOS（Apple Silicon） | `FunType-macos-arm64.zip` | arm64，M 系列芯片原生运行，解压后打开 `FunType.app`（未公证，首次需右键打开） |

发布流程由 GitHub Actions 自动完成（`.github/workflows/build.yml`）：Windows、Linux 与 macOS（Intel / Apple Silicon）并行构建，推送 `v*` 标签后自动汇总产物并创建 Release；也可以在 Actions 页面手动触发仅构建。

```bash
git tag v1.0.0
git push origin v1.0.0
```

## 运行与构建

```bash
wails3 dev      # 开发模式（热重载）
wails3 build    # 正式构建，Windows 产物在 bin/FunType.exe
```

首次构建前需要装前端依赖：`cd frontend && npm install`。

**界面空白时**：某些受限环境（无桌面会话、受控沙箱）里 WebView2 渲染进程起不来，表现为窗口正常但脚本不执行。设置环境变量后重试：

```bash
TYPING_COACH_NO_SANDBOX=1 ./bin/FunType.exe
```

## 代码结构

想读代码的话，按这个顺序入手：

| 路径 | 内容 |
| --- | --- |
| `main.go` | 入口：创建 Wails 应用、窗口、绑定服务 |
| `internal/curriculum/curriculum.go` | **核心**。10 关 58 任务的课程体系、练习文本生成、星级与解锁规则 |
| `internal/coach/service.go` | 暴露给前端的服务：课程、任务、成绩保存、设置 |
| `internal/coach/store.go` | 进度持久化（JSON 原子写入） |
| `internal/data/` | 内嵌的课程内容（成语、拼音、文章） |
| `frontend/src/engine.ts` | 打字引擎：按键校验、输入法上屏、计时统计 |
| `frontend/src/views/idioms.ts` | 成语词典页：全量检索、常用筛选、展开释义 |
| `frontend/src/practice.ts`（在 `views/` 下） | 练习页，四种模式的渲染逻辑 |
| `frontend/src/keyboard.ts` | 键盘布局、手指分配、手型 SVG |
| `frontend/src/api.ts` | 前后端接口层，浏览器环境下回退到 mock |

## 数据与进度

- 进度保存在 `%APPDATA%\FunType\progress.json`（macOS / Linux 为各自配置目录下的 `FunType`），启动日志在同目录 `app.log`。
- 从旧版「指尖练字」升级时会自动把 `%APPDATA%\typing-coach\progress.json` 复制过来，旧文件保留作备份。
- 课程内容内嵌在可执行文件里（`internal/data/content.json`，含 29502 条成语，约 11 MB），无需联网。
- 成语数据：`tools/idiom_raw.json` 为开源《新华成语词典》数据集（约 3.08 万条）；构建脚本会清洗文本、用 pinyin-pro 统一注音，并把白名单里的 882 条常用成语（`tools/content/idioms.txt`）排在最前。
- 重新生成内容：`cd tools && npm install && node build_content.mjs`（依赖 `idiom_raw.json` 和 `content/` 下的素材）。
- 图标是 SVG 手写的，改图标见 `tools/icon-design/README.md`。

## 浏览器预览调试

前端在非 Wails 环境会自动回退到 mock 数据，方便单独调界面：

```bash
go run . -dump frontend/mock-data.json
cd frontend && npm run dev
```

## 测试

```bash
# Go 单元测试：课程结构、成长曲线（门槛单调性 / 体量递增）、解锁、成绩与进度持久化
go test ./internal/...

# 浏览器端到端测试（需先启动 9245 端口的 Vite 开发服务器）
cd frontend && npx vite --port 9245 --strictPort --host 127.0.0.1 &
cd tests && npm install && node e2e.mjs
```

端到端测试覆盖首页解锁状态、指法教学、四种练习模式（严格按键 / 键盘识别 / 拼音 / 中文输入法）、
成语释义卡片、成语词典（全量检索 / 拼音与首字母搜索 / 常用筛选 / 加载更多 / 展开出处）、分段切换、统计页、设置、二次确认清空进度、指法图与中途退出，并检查控制台无业务报错。
可用 `EDGE_PATH` 指定浏览器路径、`APP_URL` 指定被测地址。
