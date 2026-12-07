# 酒馆正文渲染 1:1 本地测试环境说明（供后续 AI / 开发者使用）

## 这是什么？

[`tools/tt_render_harness.mjs`](./tt_render_harness.mjs) 是将 **TauriTavern / SillyTavern 1.19.0 + 酒馆助手（JS-Slash-Runner）** 的真实正文渲染管线 **1:1 移植**到本仓库的本地自动化测试环境。

它直接读取本仓库的预设快照（`dist/伊瑟利亚/预设/伊瑟利亚专属预设5.0.json`）与角色卡快照（`dist/伊瑟利亚/角色卡快照/伊瑟利亚大陆3.9.json`，亦支持直读打包好的 `.png` 角色卡），在不启动酒馆客户端的前提下，在本地一键跑完「静态正则碰撞审计 + 真实浏览器双引擎渲染回归 + 极端标签嵌套压力测试」。

> **强烈建议**：后续任何 AI 只要改动了**角色卡正则、预设正则、正文美化 HTML/CSS、或前端代码块结构**，在打包 PNG / 推送仓库之前，务必先在本地跑一遍本测试脚本确认全绿（`exit code 0`）。

---

## 移植了哪些真实酒馆源码链路？

| 阶段 | 上游真实源码来源 | 测试环境复刻内容 |
| --- | --- | --- |
| **1. 正则编译** | `SillyTavern/public/scripts/utils.js` | `regexFromString()`（准确复现裸字符串无 `/g` 标志的特性） |
| **2. 正则引擎** | `SillyTavern/public/scripts/extensions/regex/engine.js` | 真实优先级 **`GLOBAL → PRESET → SCOPED(卡内)`**、`runRegexScript()` 回调展开（`{{match}} → $0`、`$N`/`$<name>`、`trimStrings`、`minDepth`/`maxDepth`）；其他机器无本机 TT `settings.json` 时自动启用内置「全局删 HTML 注释」夹具 |
| **3. 正文格式化** | `SillyTavern/public/script.js` `messageFormatting()` | `<([^>]+)>` 标签内双引号 `\ufffe` 保护 → 英文/中文/角括号引号 `<q>` 包裹 → `\ufffe` 还原 → **Showdown 2.1.0**（含 `showdown-patch.js` 与 `showdown-underscore.js` 精确配置）→ `<code>` 换行与 `&amp;` 后处理 |
| **4. 样式与净化** | `SillyTavern/public/scripts/chats.js` | `encodeStyleTags()` → **DOMPurify 3.1.6**（含 `custom-` 类名前缀 Hook）→ `decodeStyleTags()`（经浏览器真实 `CSSStyleSheet` 校验零 `CSS ERROR`） |
| **5. 前端代码块** | `JS-Slash-Runner` `is_frontend.ts` / `tauritavern_chat_surface.ts` | `isFrontend()` 判定、非前端 `<pre>`（即酒馆里的 `[显示代码块]` 误炸）检测、可选 `--mount` 真实 `<iframe srcdoc>` 挂载（含 jQuery / `getChatMessages` / `getVariables` / `errorCatched` / `waitGlobalInitialized` 垫片） |
| **6. 双引擎对照** | CommonMark (`markdown-it@14.1.0`) | 同步过一遍 `markdown-it`，防止内联 HTML 空行+4空格缩进在不同前端/版本下触发缩进代码块炸裂 |

---

## 能自动抓出哪些典型事故？

1. **代码块围栏翻转 / 状态栏源码裸泄**：抓出 `</div>```html` 同行粘连、跨行 `\s*` 吞空行、未闭合围栏、孤立 `html` 词元外泄、正文被误吞为 `[显示代码块]`、649 KB `状态栏` 裸泄到正文。
2. **N×N 跨正则碰撞**：逐对扫描全部激活显示正则，检查前一条正则的输出是否会被后一条正则误匹配。
3. **隐蔽 `$` 替换炸弹与缺 `/g`**：抓出 SillyTavern 无捕获组却在 JS 里写了 `$1` 被静默清空、JS `.replace` 特殊符号 `$'` / `$&` 注入整楼源码、以及漏写 `/g` 导致同楼只渲染第一个标签。
4. **内联 CSS 报错与游离 `<script>`**：校验 `正文美化·统一` / `图床（无JS修复版）` 等非 iframe 内联 `<style>` 在 `custom-` 类名前缀与 CSSOM 解析下零错误，并禁止围栏外残留会被 DOMPurify 剥离的 `<script>`。
5. **12 项极端标签嵌套压力矩阵**（外加本机存在实录 `.jsonl` 时自动全量回归全部楼层与 Swipe）：
   - `T01`：对话气泡 + HTML 注释被全局删空 + 紧接 `命运双骰` + `奥义演出` + 多 `战斗结算` + `UpdateVariable` + `状态栏`；
   - `T02`：**全标签零换行紧贴地狱测试**（`</思维链><content><章节><scene>> ⚖️ 命运双骰{气泡}<pp><奥义演出><战斗结算><小圣女索菲亚><location><location_card></content><UpdateVariable><StatusPlaceHolderImpl/>`）；
   - `T03`：同楼 10 战斗结算（含领域/权能/法则）+ 4 奥义演出 + 3 命运双骰 + 6 对话气泡；
   - `T04`~`T12`：英灵/魔王对话框全变体、国战/死亡/回溯/法则/觉醒卡/生产、小剧场/平行世界/选项栏/disclaimer、全引号/下划线/反引号混排、关闭思维链美化防误触、流式未闭合 `UpdateVariable`、开局 `<首页>`、双内联 `<style>`、关闭全局删注释对照。

---

## 快速使用方法

### 1. 标准全量测试（推荐，每次改完必跑）

```bash
npm run test:render
# 等价于：
node tools/tt_render_harness.mjs
```

### 2. 仅跑静态 N×N 碰撞 + 围栏 + `$` 审计（无需浏览器，1 秒出结果）

```bash
node tools/tt_render_harness.mjs --static-only
```

### 3. 直接测试打包后的 `.png` 角色卡并挂载真实 `<iframe>` 截图验收

```bash
node tools/tt_render_harness.mjs \
  --card "path/to/伊瑟利亚大陆3.9.png" \
  --preset "dist/伊瑟利亚/预设/伊瑟利亚专属预设5.0.json" \
  --mount \
  --screenshot "./render_check.png"
```

### 4. 可选参数与环境变量

- `--card <path>`：指定待测角色卡 `.json` 或 `.png`（默认读取 `dist/伊瑟利亚/角色卡快照/伊瑟利亚大陆3.9.json`）
- `--preset <path>`：指定待测预设 `.json`（默认读取 `dist/伊瑟利亚/预设/伊瑟利亚专属预设5.0.json`）
- `--chat <path>`：指定实录聊天 `.jsonl` 路径用于真实历史楼层全量回归（若文件不存在会自动跳过并继续执行全部 12 项内置压力测试）
- `--mount` / `--screenshot <out.png>`：真实挂载 `<iframe srcdoc>` 检查 `PageErrors=0` 并输出全页截图
- 环境变量 `PLAYWRIGHT_PATH` / `BROWSER_PATH`：若本机未在当前目录安装 `playwright-core` 或使用自定义 Edge/Chrome 路径，可通过环境变量指定。
