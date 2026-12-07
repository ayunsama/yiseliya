# 酒馆助手前端界面或脚本编写

@.cursor/rules/项目基本概念.mdc
@.cursor/rules/mcp.mdc
@.cursor/rules/酒馆变量.mdc
@.cursor/rules/酒馆助手接口.mdc
@.cursor/rules/前端界面.mdc
@.cursor/rules/脚本.mdc
@.cursor/rules/mvu变量框架.mdc
@.cursor/rules/mvu角色卡.mdc

## 本地酒馆正文渲染 1:1 测试环境（修改正则/正文渲染后必跑）

- 测试脚本：`tools/tt_render_harness.mjs`（1:1 移植自 SillyTavern 1.19.0 / TauriTavern `messageFormatting` + `regex/engine.js` + `DOMPurify`/`decodeStyleTags` + `JS-Slash-Runner`）
- 详细说明：`tools/README_酒馆正文渲染测试环境.md`
- 快捷命令：`npm run test:render`（全量静态 N×N 碰撞审计 + 真实浏览器双引擎回归）或 `npm run test:render:static`（无浏览器依赖秒级静态审计）
