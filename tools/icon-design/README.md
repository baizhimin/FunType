# 图标设计

图标是用 SVG 手写、再渲染成 PNG/ICO 的，没有用位图素材。

## 文件

- `icon-zhi.js` — **当前正式图标**的 SVG 源码（蓝色圆角方块 + 白色“指”字，与界面左上角品牌标一致）。改颜色、圆角、字号都在这里改。
- `icon-blue.js` — 上一版正式图标（蓝色键帽 + 输入光标），留作参考。
- `icon-b.js` — 更早的配色（青→紫→品红渐变），留作参考。
- `icon-official.js` — 最早的方案（霓虹键帽 + 指尖冲击），已弃用。
- `render.mjs` — 把 SVG 渲染成 `1024/512 PNG` 和 Windows `ICO`（16/24/32/48/64/128/256 七个尺寸）。
- `preview-sizes.mjs` — 生成小尺寸预览拼图，检查任务栏、资源管理器里是否还认得出。
- `extract-exe-icon.mjs` — 从构建好的 exe 资源段把图标抠出来，确认实际嵌入的是哪一版。
- `preview/` — 渲染结果和备选方案。

## 重新生成

```bash
cd tools/icon-design
npm install            # 只需要 sharp
node render.mjs icon-zhi
node preview-sizes.mjs icon-zhi
```

产物在 `out/`，需要覆盖**两处**：

```bash
cp out/icon-zhi-1024.png ../../build/appicon.png
cp out/icon-zhi.ico       ../../build/appicon.ico
wails3 build
```

> ⚠️ 不要直接覆盖 `build/windows/icon.ico` —— 每次构建都会被 `wails3 generate icons`
> 重新生成并覆盖掉。正确做法是放 `build/appicon.ico`，构建流程会拿它盖回去（见下）。

## 构建流程里的覆盖问题（踩过的坑）

`build/Taskfile.yml` 的 `generate:icons` 任务会在**每次构建时**从 `appicon.png` 重新生成
`windows/icon.ico`。而 `wails3 generate icons` 产出的 ICO：

- 只有 6 个尺寸（缺 24x24）
- 全部用 PNG 压缩格式

**实测后果**：exe 里的图标在任务栏、窗口标题栏正常，但**资源管理器里的文件图标不刷新**。
原因是部分 Windows Shell 组件不认 PNG 压缩的小尺寸图标。

**解决**：`build/Taskfile.yml` 的 `generate:icons` 里加了一步，用手工打包的
`build/appicon.ico` 覆盖生成结果。`render.mjs` 打包的格式是：

| 尺寸 | 格式 |
| --- | --- |
| 16 / 24 / 32 / 48 / 64 / 128 | BMP DIB（未压缩）+ AND 蒙版 —— 经典格式，所有 Shell 组件都认 |
| 256 | PNG 压缩 —— Vista+ 的常规做法 |

## 排查图标不显示时的检查顺序

1. **先确认 exe 里嵌的是什么**：`node extract-exe-icon.mjs ../../bin/FunType.exe`
   看抠出来的图是不是新版、尺寸和格式对不对。
2. **如果 exe 里是对的** → 是 Windows 图标缓存，按下面刷新。
3. **如果 exe 里是旧的** → 是构建覆盖问题，检查 `build/appicon.ico` 在不在。

### 刷新 Windows 图标缓存

```powershell
taskkill /f /im explorer.exe
Remove-Item "$env:LOCALAPPDATA\IconCache.db" -Force -ErrorAction SilentlyContinue
Remove-Item "$env:LOCALAPPDATA\Microsoft\Windows\Explorer\iconcache_*.db" -Force -ErrorAction SilentlyContinue
Start-Process explorer.exe
```

改了图标但资源管理器没变化时，先跑这个再判断是不是真有问题。

## 设计取舍

- **单字标识**：蓝底白字“指”，和界面左上角品牌标同款，任务栏、桌面一眼就能认出是“指法/打字”应用。
- **满版圆角方块**：圆角约 28%，四角透明，放在浅色或深色任务栏上都没有白边。
- **字形比例**：微软雅黑粗体“指”，墨迹高度约占画布 60%，16px 小图标下仍能辨出字形。
- **色彩**：沿用品牌蓝渐变 `#4f7bf7 → #2f55d8`，与界面主色一致。

## 备选方案

`preview/` 里留了没采用的方案，想换风格可以参考：

- `icon-blue.js` — 上一版正式图标（蓝色键帽 + 输入光标）
- `alt-a-keycap.png` — 键帽 + 指尖，指尖比例过大
- `alt-c-arrow.png` — 键帽阵列 + 跃升箭头，箭头太抢镜、遮住了键盘
