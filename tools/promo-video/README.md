# 《伊瑟利亚大陆 3.9》实机宣传片生成源码

使用 Node.js + Playwright（调用本地 Edge）+ FFmpeg 自动截取 3.9 角色卡真实前端界面并渲染 1920×1080、24fps、90 秒 H.264 MP4 宣传片（附带程序化合成的西幻竖琴弦乐配乐）。

## 文件说明
- `capture_assets.cjs`：从 3.9 角色卡 JSON 与 `iseria-ui/开局.html` 截取真实前端 UI（开局页、主线 DLC、133 头像对话气泡、`<奥义演出>` 横幅等）。
- `make_bgm.cjs`：程序化合成 90 秒 48kHz 立体声西幻配乐 `bgm.wav`。
- `stage.html`：6 幕 1920×1080 帧级精确动效舞台与同步中文解说字幕。
- `render_video.cjs`：逐帧驱动 `stage.html` 并通过 `ffmpeg` 实时封装输出 `伊瑟利亚大陆3.9_宣传介绍片.mp4`。

## 快速运行
```bash
npm install
node capture_assets.cjs
node make_bgm.cjs
node render_video.cjs
```
