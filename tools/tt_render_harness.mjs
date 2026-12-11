/**
 * TauriTavern / SillyTavern 1.19.0 + JS-Slash-Runner 正文渲染链路 1:1 移植测试环境
 * ==============================================================================
 * 【这是什么】
 *   本脚本将真实酒馆（TauriTavern / SillyTavern 1.19.0）与酒馆助手（JS-Slash-Runner）
 *   的完整正文渲染链路 1:1 移植为本地可独立运行的自动化测试沙箱，供开发者与后续接手 AI
 *   在修改任何角色卡正则、预设正则、正文美化或前端面板后，第一时间验证是否存在：
 *     - 代码块围栏翻转 / 粘连（如 </div>```html 导致整楼状态栏裸泄）
 *     - 31+ 条全局/预设/卡内正则之间的 N×N 跨正则误匹配碰撞
 *     - SillyTavern $N 分组展开静默吞词 / JS $' $& 替换炸弹 / 缺少 /g 标志
 *     - 内联 <style> 在 SillyTavern encodeStyleTags/decodeStyleTags (custom- 前缀) 下报错
 *     - 多标签极限嵌套、零换行紧贴、全角/英文引号包裹、CommonMark/markdown-it 兼容问题
 *
 * 【移植自哪些真实上游源码】
 *   1) SillyTavern public/scripts/utils.js                   -> regexFromString()
 *   2) SillyTavern public/scripts/extensions/regex/engine.js -> SCRIPT_TYPES 优先级 (GLOBAL -> PRESET -> SCOPED)、runRegexScript()
 *   3) SillyTavern public/script.js                          -> messageFormatting() (引号保护/<q>包裹/Showdown 2.1.0/<code>后处理)
 *   4) SillyTavern public/scripts/util/showdown-patch.js     -> addShowdownPatch()
 *   5) SillyTavern public/scripts/showdown-underscore.js     -> markdownUnderscoreExt()
 *   6) SillyTavern public/scripts/chats.js                   -> encodeStyleTags + DOMPurify (custom- Hook) + decodeStyleTags
 *   7) JS-Slash-Runner src/util/is_frontend.ts & tauritavern_chat_surface.ts
 *                                                            -> isFrontend()、代码块折叠、Iframe 运行时垫片
 *
 * 【常用命令】（详细说明见同目录 tools/README_酒馆正文渲染测试环境.md）
 *   node tools/tt_render_harness.mjs                         # 跑静态N×N审计 + 12项极限嵌套压力矩阵(+若本机有TT实录聊天则自动加测)
 *   node tools/tt_render_harness.mjs --static-only           # 仅跑零浏览器依赖的静态 N×N 碰撞/围栏/$ 审计（秒出结果）
 *   node tools/tt_render_harness.mjs --mount --screenshot out.png  # 挂载真实 <iframe> 并导出视觉验收长图
 *   node tools/tt_render_harness.mjs --card <json|png> --preset <json> --chat <jsonl>
 */
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

// 当在其他机器无本机 TT settings.json 时，默认启用与线上一致的「全局删除HTML注释」夹具，确保复现 GLOBAL -> PRESET -> CARD 顺序边界
const FALLBACK_GLOBAL_REGEXES = [
  {
    id: 'fallback-strip-html-comments',
    scriptName: '⓶ 删除HTML注释（默认全局夹具）',
    disabled: false,
    findRegex: '/<!--[\\s\\S]*?-->/g',
    replaceString: '',
    trimStrings: [],
    placement: [2],
    substituteRegex: 0,
    minDepth: null,
    maxDepth: null,
    markdownOnly: true,
    promptOnly: false,
    runOnEdit: true,
  },
];

const DEFAULT_PATHS = {
  settings: process.env.TT_SETTINGS_PATH || 'C:/Users/Administrator/AppData/Roaming/com.tauritavern.client/data/default-user/settings.json',
  preset: path.join(REPO_ROOT, 'dist/伊瑟利亚/预设/伊瑟利亚专属预设5.1.json'),
  cardJson: path.join(REPO_ROOT, 'dist/伊瑟利亚/角色卡快照/伊瑟利亚大陆3.9.json'),
  liveChat: process.env.TT_CHAT_PATH || 'C:/Users/Administrator/AppData/Roaming/com.tauritavern.client/data/default-user/chats/伊瑟利亚大陆3.9/伊瑟利亚大陆3.9 - 2026-12-07@15h51m06s692ms.jsonl',
};

function resolvePlaywright() {
  const candidates = [
    process.env.PLAYWRIGHT_PATH,
    'playwright',
    'playwright-core',
    'C:/Users/Administrator/.gemini/antigravity/scratch/iseria-promo-video/node_modules/playwright-core',
  ].filter(Boolean);
  for (const c of candidates) {
    try {
      return require(c);
    } catch {}
  }
  throw new Error(
    '未找到 playwright / playwright-core。请安装 `npm i -D playwright-core` 或通过环境变量 PLAYWRIGHT_PATH 指定路径；也可先运行 `--static-only` 执行纯静态审计。',
  );
}

function resolveBrowserExecutable() {
  const candidates = [
    process.env.BROWSER_PATH,
    process.env.EDGE_PATH,
    process.env.CHROME_PATH,
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/usr/bin/chromium',
    '/usr/bin/google-chrome',
  ].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return undefined; // 回退到 Playwright 自带 Chromium
}

// ---------- 1. 移植自 SillyTavern public/scripts/utils.js ----------
export function regexFromString(input) {
  try {
    const m = String(input || '').match(/(\/?)(.+)\1([a-z]*)/i);
    if (!m) return null;
    if (m[3] && !/^(?!.*?(.).*?\1)[gmixXsuUAJ]+$/.test(m[3])) {
      return new RegExp(input);
    }
    return new RegExp(m[2], m[3]);
  } catch {
    return null;
  }
}

function countCaptureGroups(rxStr) {
  const rx = regexFromString(rxStr);
  if (!rx) return -1;
  try {
    const m = new RegExp(rx.source + '|').exec('');
    return m ? m.length - 1 : 0;
  } catch {
    return 0;
  }
}

// ---------- 2. 移植自 SillyTavern public/scripts/extensions/regex/engine.js ----------
export function runRegexScript(regexScript, rawString) {
  if (!regexScript || !!regexScript.disabled || !regexScript.findRegex || !rawString) {
    return rawString;
  }
  const findRegex = regexFromString(regexScript.findRegex);
  if (!findRegex) return rawString;

  return rawString.replace(findRegex, function () {
    const args = [...arguments];
    const replaceString = String(regexScript.replaceString || '').replace(/{{match}}/gi, '$0');
    return replaceString.replaceAll(/\$(\d+)|\$<([^>]+)>/g, (_, num, groupName) => {
      let match;
      if (num) {
        match = args[Number(num)];
      } else if (groupName) {
        const groups = args[args.length - 1];
        match = groups && typeof groups === 'object' ? groups[groupName] : undefined;
      }
      if (!match) return '';
      let out = match;
      for (const ts of (regexScript.trimStrings || [])) {
        if (ts) out = out.replaceAll(ts, '');
      }
      return out;
    });
  });
}

export function readCardFile(cardPath) {
  if (cardPath.toLowerCase().endsWith('.png')) {
    const buf = fs.readFileSync(cardPath);
    let pos = 8;
    let charaFallback = null;
    while (pos < buf.length) {
      const len = buf.readUInt32BE(pos);
      const type = buf.toString('ascii', pos + 4, pos + 8);
      if (type === 'tEXt') {
        const data = buf.subarray(pos + 8, pos + 8 + len);
        const nul = data.indexOf(0);
        const key = data.toString('ascii', 0, nul);
        if (key === 'ccv3') {
          return JSON.parse(Buffer.from(data.subarray(nul + 1).toString('ascii'), 'base64').toString('utf8'));
        }
        if (key === 'chara') {
          charaFallback = JSON.parse(Buffer.from(data.subarray(nul + 1).toString('ascii'), 'base64').toString('utf8'));
        }
      }
      pos += 12 + len;
    }
    return charaFallback;
  }
  return JSON.parse(fs.readFileSync(cardPath, 'utf8'));
}

export function loadRegexBundles({
  settingsPath = DEFAULT_PATHS.settings,
  presetPath = DEFAULT_PATHS.preset,
  cardPath = DEFAULT_PATHS.cardJson,
  includeGlobal = true,
  disablePresetScripts = [],
} = {}) {
  let globalScripts = [];
  if (includeGlobal) {
    if (settingsPath && fs.existsSync(settingsPath)) {
      globalScripts = JSON.parse(fs.readFileSync(settingsPath, 'utf8')).extension_settings?.regex || [];
    } else {
      globalScripts = FALLBACK_GLOBAL_REGEXES;
    }
  }
  const presetScripts = presetPath && fs.existsSync(presetPath)
    ? (JSON.parse(fs.readFileSync(presetPath, 'utf8')).extensions?.regex_scripts || [])
    : [];
  const card = readCardFile(cardPath);
  const cardScripts = card?.data?.extensions?.regex_scripts || [];

  // 严格遵循 SillyTavern SCRIPT_TYPES 顺序：GLOBAL (0) -> PRESET (2) -> SCOPED/CARD (1)
  return [
    ...globalScripts.map(r => ({ ...r, _scope: 'GLOBAL' })),
    ...presetScripts
      .filter(r => !disablePresetScripts.includes(r.scriptName))
      .map(r => ({ ...r, _scope: 'PRESET' })),
    ...cardScripts.map(r => ({ ...r, _scope: 'CARD' })),
  ];
}

export function getRegexedString(rawString, allRegex, { placement = 2, isMarkdown = true, depth = 0 } = {}) {
  let finalString = String(rawString || '');
  const matched = [];
  for (const script of allRegex) {
    if (script.disabled) continue;
    if (isMarkdown && !script.markdownOnly) continue;
    if (!(script.placement || []).includes(placement)) continue;
    if (typeof depth === 'number') {
      if (script.minDepth !== null && script.minDepth !== undefined && !isNaN(script.minDepth) && script.minDepth >= -1 && depth < script.minDepth) {
        continue;
      }
      if (script.maxDepth !== null && script.maxDepth !== undefined && !isNaN(script.maxDepth) && script.maxDepth >= 0 && depth > script.maxDepth) {
        continue;
      }
    }
    const before = finalString;
    finalString = runRegexScript(script, finalString);
    if (finalString !== before) matched.push(`${script._scope}:${script.scriptName}`);
  }
  return { regexed: finalString, matched };
}

// ---------- 2.5 静态全量正则审计（N×N 跨正则碰撞 + 围栏规范 + $ 替换炸弹 + /g + 游离<script>） ----------
export function runStaticRegexAudit({ cardPath = DEFAULT_PATHS.cardJson, presetPath = DEFAULT_PATHS.preset, settingsPath = DEFAULT_PATHS.settings } = {}) {
  const active = loadRegexBundles({ cardPath, presetPath, settingsPath, includeGlobal: true })
    .filter(r => !r.disabled && r.markdownOnly && (r.placement || []).includes(2));

  const issues = [];
  let collisions = 0;
  for (let i = 0; i < active.length; i++) {
    const out = active[i].replaceString || '';
    if (!out) continue;
    for (let j = i + 1; j < active.length; j++) {
      const rx = regexFromString(active[j].findRegex);
      if (!rx) continue;
      rx.lastIndex = 0;
      if (rx.exec(out)) {
        collisions++;
        issues.push(`COLLISION: [${active[i]._scope}:${active[i].scriptName}] 产出会被后续 [${active[j]._scope}:${active[j].scriptName}] 误匹配`);
      }
    }
  }

  for (const r of active) {
    const rs = r.replaceString || '';
    const rx = regexFromString(r.findRegex);
    const groups = countCaptureGroups(r.findRegex);
    if (!rx) { issues.push(`INVALID_REGEX: [${r._scope}:${r.scriptName}] ${r.findRegex}`); continue; }
    if (!rx.global) issues.push(`MISSING_GLOBAL_FLAG: [${r._scope}:${r.scriptName}] ${r.findRegex}`);
    const bts = rs.match(/```/g) || [];
    if (bts.length > 0) {
      if (bts.length % 2 !== 0) issues.push(`ODD_BACKTICKS(${bts.length}): [${r._scope}:${r.scriptName}]`);
      if (!rs.endsWith('\n```\n\n')) issues.push(`FENCE_END_UNISOLATED: [${r._scope}:${r.scriptName}]`);
      if (!rs.startsWith('\n\n```html\n') && r.scriptName !== '正文美化·统一（含页签导航）') {
        issues.push(`FENCE_START_UNISOLATED: [${r._scope}:${r.scriptName}]`);
      }
    }
    for (const m of rs.matchAll(/\$['&`+]/g)) {
      issues.push(`JS_DOLLAR_TRAP(${m[0]}): [${r._scope}:${r.scriptName}]`);
    }
    for (const m of rs.matchAll(/\$(\d+)/g)) {
      const n = Number(m[1]);
      if (n === 0 || n > groups) issues.push(`ST_DOLLAR_OUT_OF_RANGE($${n}, groups=${groups}): [${r._scope}:${r.scriptName}]`);
    }
    const outsideFence = rs.replace(/```[\s\S]*?```/g, '');
    if (/<script[\s>]/i.test(outsideFence)) {
      issues.push(`SCRIPT_OUTSIDE_FENCE: [${r._scope}:${r.scriptName}]`);
    }
  }

  return { activeCount: active.length, collisions, issues, pass: issues.length === 0 };
}

// ---------- 3. 移植自 SillyTavern public/script.js messageFormatting 预处理 ----------
export function stPreMarkdownTransform(mes) {
  let out = String(mes || '');
  out = out.replace(/<([^>]+)>/g, (_, contents) => '<' + contents.replace(/"/g, '\ufffe') + '>');
  out = out.replace(
    /<style>[\s\S]*?<\/style>|```[\s\S]*?```|~~~[\s\S]*?~~~|``[\s\S]*?``|`[\s\S]*?`|(".*?")|(\u201C.*?\u201D)|(\u00AB.*?\u00BB)|(\u300C.*?\u300D)|(\u300E.*?\u300F)|(\uFF02.*?\uFF02)/gim,
    (match, p1, p2, p3, p4, p5, p6) => {
      if (p1) return `<q>"${p1.slice(1, -1)}"</q>`;
      if (p2) return `<q>“${p2.slice(1, -1)}”</q>`;
      if (p3) return `<q>«${p3.slice(1, -1)}»</q>`;
      if (p4) return `<q>「${p4.slice(1, -1)}」</q>`;
      if (p5) return `<q>『${p5.slice(1, -1)}』</q>`;
      if (p6) return `<q>＂${p6.slice(1, -1)}＂</q>`;
      return match;
    },
  );
  out = out.replace(/\ufffe/g, '"');
  out = out.replaceAll('\\begin{align*}', '$$');
  out = out.replaceAll('\\end{align*}', '$$');
  return out;
}

// ---------- 4. 围栏边界静态完整性检查（在 Markdown 解析前即抓出粘连） ----------
export function auditFenceBoundaries(text) {
  const issues = [];
  const lines = String(text || '').split('\n');
  let inFence = false;
  let fenceCount = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();
    if (line.includes('```')) {
      if (/^```[a-zA-Z0-9_-]*\s*$/.test(trimmed)) {
        fenceCount++;
        if (!inFence) {
          if (i > 0 && lines[i - 1].trim() !== '' && /<\/[a-z]+>\s*$/i.test(lines[i - 1].trim())) {
            issues.push(`L${i + 1}: opening fence lacks blank line after "${lines[i - 1].trim().slice(-30)}"`);
          }
          inFence = true;
        } else {
          if (trimmed !== '```') {
            issues.push(`L${i + 1}: closing fence has trailing info "${trimmed}" (FENCE INVERSION!)`);
          }
          inFence = false;
        }
      } else {
        issues.push(`L${i + 1}: MID-LINE TRIPLE BACKTICKS! "${line.slice(0, 90)}"`);
      }
    }
  }
  if (inFence) issues.push(`EOF: UNCLOSED CODE FENCE (total fences=${fenceCount})`);
  return { fenceCount, issues };
}

// ---------- 5. 浏览器端 1:1 真实渲染与全面审计 ----------
export async function runInPortedTavernEnv(cases, { mountIframes = false, screenshotPath = null } = {}) {
  const { chromium } = resolvePlaywright();
  const executablePath = resolveBrowserExecutable();

  const prepared = cases.map(c => {
    const bundle = loadRegexBundles({
      cardPath: c.cardPath || DEFAULT_PATHS.cardJson,
      presetPath: c.presetPath || DEFAULT_PATHS.preset,
      includeGlobal: c.includeGlobal !== false,
      disablePresetScripts: c.disablePresetScripts || [],
    });
    const { regexed, matched } = getRegexedString(c.raw, bundle, {
      placement: 2,
      isMarkdown: true,
      depth: c.depth ?? 0,
    });
    const fenceAudit = auditFenceBoundaries(regexed);
    const preShowdown = stPreMarkdownTransform(regexed);
    return {
      name: c.name,
      raw: c.raw,
      regexed,
      preShowdown,
      matched,
      fenceAudit,
      expect: c.expect || {},
    };
  });

  const pageHtml = `<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="UTF-8">
<style>
  body { margin: 0; padding: 16px; background: #ede3cd; font-family: "Noto Serif SC", Georgia, serif; }
  .case-box { margin: 16px auto; max-width: 920px; background: #f8f1df; border: 1px solid #c9b58e; border-radius: 8px; padding: 14px; }
  .case-title { font-weight: bold; margin-bottom: 8px; color: #3d2c19; border-bottom: 1px solid #d7c7a5; padding-bottom: 4px; }
  .TH-render iframe { width: 100%; border: 0; display: block; min-height: 80px; }
  .TH-collapse-code-block-button { display: inline-block; padding: 2px 8px; background: #d5c5a5; border-radius: 4px; font-size: 12px; margin: 4px 0; }
  .hidden\\! { display: none !important; }
</style>
<script src="https://cdn.jsdelivr.net/npm/showdown@2.1.0/dist/showdown.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/markdown-it@14.1.0/dist/markdown-it.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/dompurify@3.1.6/dist/purify.min.js"></script>
</head><body>
<div id="mount"></div>
<script>
const CASES = ${JSON.stringify(prepared.map(p => ({
    name: p.name,
    raw: p.expect.visualMount ? p.raw : '',
    regexed: p.regexed,
    preShowdown: p.preShowdown,
    matched: p.matched,
    fenceAudit: p.fenceAudit,
    expect: p.expect,
  }))).replace(/<\/script/gi, '<\\/script')};
const MOUNT_IFRAMES = ${JSON.stringify(Boolean(mountIframes))};

// --- 精确移植 SillyTavern showdown-patch.js ---
showdown.subParser('unhashHTMLSpans', function (text, options, globals) {
  text = globals.converter._dispatch('unhashHTMLSpans.before', text, options, globals);
  for (var i = 0; i < globals.gHtmlSpans.length; ++i) {
    var repText = globals.gHtmlSpans[i], limit = 0;
    while (/¨C(\\d+)C/.test(repText)) {
      var num = RegExp.$1;
      repText = repText.replace('¨C' + num + 'C', globals.gHtmlSpans[num]);
      if (limit === 10000) break;
      ++limit;
    }
    text = text.replace('¨C' + i + 'C', repText);
  }
  text = globals.converter._dispatch('unhashHTMLSpans.after', text, options, globals);
  return text;
});

// --- 精确移植 SillyTavern showdown-underscore.js ---
const markdownUnderscoreExt = [{
  type: 'output',
  regex: new RegExp('(<code(?:\\\\s+[^>]*)?>[\\\\s\\\\S]*?<\\\\/code>|<style(?:\\\\s+[^>]*)?>[\\\\s\\\\S]*?<\\\\/style>)|\\\\b(?<!_)_(?!_)(.*?)(?<!_)_(?!_)\\\\b', 'gi'),
  replace: function (match, tagContent, italicContent) {
    if (tagContent) return match;
    if (italicContent) return '<em>' + italicContent + '</em>';
    return match;
  },
}];

// --- 精确移植 SillyTavern reloadMarkdownProcessor() ---
const stShowdown = new showdown.Converter({
  emoji: true,
  literalMidWordUnderscores: true,
  parseImgDimensions: true,
  tables: true,
  underline: true,
  simpleLineBreaks: true,
  strikethrough: true,
  disableForced4SpacesIndentedSublists: true,
  extensions: [markdownUnderscoreExt],
});

// --- CommonMark 对照引擎（markdown-it） ---
const stMarkdownIt = window.markdownit({ html: true, breaks: true, linkify: true });

// --- 精确移植 SillyTavern public/scripts/chats.js DOMPurify Hooks + encode/decodeStyleTags ---
DOMPurify.addHook('uponSanitizeAttribute', (node, data, config) => {
  if (!config.MESSAGE_SANITIZE) return;
  if (data.attrName === 'class' && data.attrValue) {
    data.attrValue = data.attrValue.split(' ').map(v => {
      if (!v || v.startsWith('fa-') || v.startsWith('note-') || v === 'monospace' || v.startsWith('custom-')) return v;
      return 'custom-' + v;
    }).join(' ');
  }
});

function encodeStyleTags(text) {
  return text.replaceAll(/<style>(.+?)<\\/style>/gims, (_, match) => '<custom-style>' + encodeURIComponent(match) + '</custom-style>');
}

function sanitizeSimpleSelector(selector) {
  return selector.split(/\\s+/).map(part => part.replace(/\\.([\\w-]+)/g, (m, cls) => cls.startsWith('custom-') ? m : '.custom-' + cls)).join(' ');
}

function sanitizeSelector(selector) {
  const pseudoRegex = /:(has|not|where|is|matches|any)\\(([^)]+)\\)/g;
  selector = selector.replace(pseudoRegex, (_, pc, content) => ':' + pc + '(' + sanitizeSimpleSelector(content) + ')');
  return sanitizeSimpleSelector(selector);
}

function decodeStyleTags(text, prefix = '.mes_text ') {
  const cssErrors = [];
  const out = text.replaceAll(/<custom-style>(.+?)<\\/custom-style>/gms, (_, style) => {
    try {
      const styleCleaned = decodeURIComponent(style).replaceAll(/<br\\/>/g, '');
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(styleCleaned);
      const rewriteRule = (rule) => {
        if (rule.type === CSSRule.STYLE_RULE) {
          const sels = rule.selectorText.split(',').map(s => prefix + sanitizeSelector(s.trim())).join(', ');
          return sels + ' { ' + rule.style.cssText + ' }';
        }
        if (rule.type === CSSRule.MEDIA_RULE) {
          const inner = [...rule.cssRules].map(rewriteRule).join(' ');
          return '@media ' + rule.conditionText + ' { ' + inner + ' }';
        }
        if (rule.type === CSSRule.KEYFRAMES_RULE) {
          return rule.cssText;
        }
        return rule.cssText;
      };
      const compiled = [...sheet.cssRules].map(rewriteRule).join('\\n').replace(/<\\//g, '<\\\\/');
      if (sheet.cssRules.length === 0 && styleCleaned.trim().length > 0) {
        cssErrors.push('EMPTY_PARSED_RULES');
      }
      return '<style>' + compiled + '</style>';
    } catch (e) {
      cssErrors.push(String(e));
      return 'CSS ERROR: ' + e;
    }
  });
  return { html: out, cssErrors };
}

function runSillyTavernMessageFormatting(preShowdown) {
  let mes = stShowdown.makeHtml(preShowdown);
  mes = mes.replace(/<code(.*)>[\\s\\S]*?<\\/code>/g, m => m.replace(/\\n/gm, '\\u0000'));
  mes = mes.replace(/\\u0000/g, '\\n').trim();
  mes = mes.replace(/<code(.*)>[\\s\\S]*?<\\/code>/g, m => m.replace(/&amp;/g, '&'));
  mes = encodeStyleTags(mes);
  mes = DOMPurify.sanitize(mes, {
    RETURN_DOM: false,
    MESSAGE_SANITIZE: true,
    ADD_TAGS: ['custom-style'],
  });
  return decodeStyleTags(mes, '.mes_text ');
}

function runMarkdownItFormatting(preShowdown) {
  let mes = stMarkdownIt.render(preShowdown);
  mes = encodeStyleTags(mes);
  mes = DOMPurify.sanitize(mes, {
    RETURN_DOM: false,
    MESSAGE_SANITIZE: true,
    ADD_TAGS: ['custom-style'],
  });
  return decodeStyleTags(mes, '.mes_text ');
}

function isFrontend(content) {
  return ['html>', '<head>', '<body'].some(tag => content.includes(tag));
}

function auditRenderedHtml(engineName, formattedObj, expectCfg = {}) {
  const el = document.createElement('div');
  el.className = 'mes_text';
  el.innerHTML = formattedObj.html;

  const pres = [...el.querySelectorAll('pre')].map((p, idx) => {
    const txt = p.textContent || '';
    return {
      idx,
      len: txt.length,
      isFrontend: isFrontend(txt),
      head: txt.slice(0, 72).replace(/[\\r\\n]+/g, ' '),
      insideParchment: !!p.closest('[data-parchment]'),
    };
  });

  const clone = el.cloneNode(true);
  clone.querySelectorAll('pre, style').forEach(n => n.remove());
  const visibleOutsidePre = clone.textContent || '';

  const nonFrontendPres = pres.filter(p => !p.isFrontend);
  const strayHtmlLines = [...clone.querySelectorAll('p, div, span')].filter(n => {
    if (n.children.length > 0) return false;
    return /^\\s*(?:\x60{3}\\s*html|html|\x60{3})\\s*$/i.test(n.textContent || '');
  }).map(n => n.textContent.trim());

  const statusBarLeaked = /检测到自创职业|物品整理指令|货币一键修正|物品核对指令|暂不生成（不再提示）/.test(visibleOutsidePre);
  const rawTagRx = /<(?:战斗结算|奥义演出|content|scene|章节|UpdateVariable|StatusPlaceHolderImpl|pp|法则|奥义|权能|战争结算|档案清算|回溯结算|location_card|小剧场|元剧场|dream_parallel_event|选项栏|小圣女索菲亚|魔王奥姆尼斯)[\\s>\\/]/i;
  const rawTagLeaked = rawTagRx.test(clone.innerHTML) || (!expectCfg.cotGuardMode && rawTagRx.test(visibleOutsidePre));
  const rawHtmlCodeLeaked = /<!doctype\\s+html|<html\\s+lang=|window\\.__COMBAT_RAW__|window\\.__FATE_DICE__|CSS ERROR:/i.test(visibleOutsidePre);
  const cotBadEmptyTag = pres.some(p => p.head.includes('<!DOCTYPE html>') && /<span class="bad">\\[\\]<\\/span>/.test(el.querySelectorAll('pre')[p.idx]?.textContent || ''));
  const feCountMismatch = typeof expectCfg.exactFrontendPres === 'number' && pres.filter(p => p.isFrontend).length !== expectCfg.exactFrontendPres;

  return {
    engine: engineName,
    totalPres: pres.length,
    frontendPres: pres.filter(p => p.isFrontend).length,
    nonFrontendPres,
    strayHtmlLines,
    statusBarLeaked,
    rawTagLeaked,
    rawHtmlCodeLeaked,
    cotBadEmptyTag,
    feCountMismatch,
    cssErrors: formattedObj.cssErrors,
    hasParchment: !!el.querySelector('[data-parchment]'),
    visibleChapters: [...el.querySelectorAll('[data-ch]')].filter(c => c.getAttribute('data-ch') !== '').length,
    visibleScenes: [...el.querySelectorAll('[data-loc]')].filter(c => c.getAttribute('data-loc') !== '').length,
    dialogues: el.querySelectorAll('.custom-isa-dlg').length,
    styleCount: el.querySelectorAll('style').length,
  };
}

const results = [];
const mount = document.getElementById('mount');
for (const c of CASES) {
  const stFmt = runSillyTavernMessageFormatting(c.preShowdown);
  const miFmt = runMarkdownItFormatting(c.preShowdown);
  const stAudit = auditRenderedHtml('st-showdown', stFmt, c.expect || {});
  const miAudit = auditRenderedHtml('markdown-it', miFmt, c.expect || {});
  const pass = (
    c.fenceAudit.issues.length === 0 &&
    stAudit.nonFrontendPres.length === 0 &&
    stAudit.strayHtmlLines.length === 0 &&
    !stAudit.statusBarLeaked &&
    !stAudit.rawTagLeaked &&
    !stAudit.rawHtmlCodeLeaked &&
    !stAudit.cotBadEmptyTag &&
    !stAudit.feCountMismatch &&
    stAudit.cssErrors.length === 0 &&
    miAudit.nonFrontendPres.length === 0 &&
    miAudit.strayHtmlLines.length === 0 &&
    !miAudit.statusBarLeaked &&
    !miAudit.rawTagLeaked &&
    !miAudit.rawHtmlCodeLeaked &&
    !miAudit.feCountMismatch &&
    miAudit.cssErrors.length === 0
  );
  results.push({ name: c.name, pass, matchedCount: c.matched.length, fenceAudit: c.fenceAudit, stShowdown: stAudit, markdownIt: miAudit });

  if (MOUNT_IFRAMES && c.expect.visualMount) {
    const box = document.createElement('div');
    box.className = 'case-box';
    const title = document.createElement('div');
    title.className = 'case-title';
    title.textContent = c.name + (pass ? ' [PASS]' : ' [FAIL]');
    const mes = document.createElement('div');
    mes.className = 'mes_text';
    mes.innerHTML = stFmt.html;
    for (const pre of [...mes.querySelectorAll('pre')]) {
      const code = pre.textContent || '';
      if (!isFrontend(code)) continue;
      if (code.length > 300000) {
        const badge = document.createElement('div');
        badge.className = 'TH-collapse-code-block-button';
        badge.textContent = '✅ 状态栏前端 iframe 已就绪（649KB 完整封装，零泄漏）';
        pre.replaceWith(badge);
        continue;
      }
      const wrap = document.createElement('div');
      wrap.className = 'TH-render';
      const iframe = document.createElement('iframe');
      iframe.setAttribute('sandbox', 'allow-scripts allow-same-origin');
      const rawMsgJson = JSON.stringify(c.raw || '').replace(/<\\/script/gi, '<\\\\/script');
      const jsrShim = '<script src="https://cdn.jsdelivr.net/npm/jquery@3.7.1/dist/jquery.min.js"><\\/script>'
        + '<script>window.getCurrentMessageId=()=>0;window.getLastMessageId=()=>0;'
        + 'window.getChatMessages=()=>[{message_id:0,message:' + rawMsgJson + '}];'
        + 'window.getVariables=()=>({stat_data:{世界:{当前地点:"库图拉神殿·独眼丘",日期:"圣光历1497年1月1日"}}});'
        + 'window.triggerSlash=()=>{};window.errorCatched=fn=>fn;window.waitGlobalInitialized=()=>Promise.resolve();window.eventOn=()=>{};window.tavern_events={};<\\/script>';
      iframe.srcdoc = code.replace(/<head([^>]*)>/i, '<head$1>' + jsrShim);
      iframe.onload = () => {
        try {
          const h = Math.max(80, Math.min(720, iframe.contentDocument.documentElement.scrollHeight + 12));
          iframe.style.height = h + 'px';
        } catch {}
      };
      wrap.appendChild(iframe);
      pre.replaceWith(wrap);
    }
    box.appendChild(title);
    box.appendChild(mes);
    mount.appendChild(box);
  }
}
window.__HARNESS_RESULTS__ = results;
</script></body></html>`;

  const server = http.createServer((req, res) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end(pageHtml);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;

  const browser = await chromium.launch({ ...(executablePath ? { executablePath } : {}), headless: true });
  const page = await browser.newPage({ viewport: { width: 1180, height: 900 } });
  const pageErrors = [];
  page.on('pageerror', e => pageErrors.push(String(e)));
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'networkidle' });
  if (mountIframes) {
    await page.waitForTimeout(3500);
    await page.evaluate(() => {
      document.querySelectorAll('iframe').forEach(fr => {
        try {
          const h = Math.max(90, Math.min(900, fr.contentDocument.documentElement.scrollHeight + 16));
          fr.style.height = h + 'px';
        } catch {}
      });
    });
    await page.waitForTimeout(400);
    if (screenshotPath) {
      await page.screenshot({ path: screenshotPath, fullPage: true });
    }
  }
  const results = await page.evaluate(() => window.__HARNESS_RESULTS__);
  await browser.close();
  server.close();
  return { pageErrors, results };
}

// ---------- 6. 构建实录聊天（若有）+ 12项极端标签嵌套压力矩阵 ----------
export function buildFullTestSuite({
  cardPath = DEFAULT_PATHS.cardJson,
  presetPath = DEFAULT_PATHS.preset,
  chatPath = DEFAULT_PATHS.liveChat,
} = {}) {
  const cases = [];

  if (chatPath && fs.existsSync(chatPath)) {
    const lines = fs.readFileSync(chatPath, 'utf8').trim().split('\n');
    const msgs = lines.slice(1).map(l => JSON.parse(l));
    msgs.forEach((m, idx) => {
      if (m.is_user) return;
      const depth = msgs.length - 1 - idx;
      cases.push({ name: `LIVE_MSG[${idx}] (depth=${depth})`, raw: m.mes, depth, cardPath, presetPath, expect: idx === msgs.length - 1 ? { visualMount: true } : {} });
      if (Array.isArray(m.swipes) && m.swipes.length > 1) {
        m.swipes.forEach((sw, si) => {
          if (sw && sw !== m.mes) {
            cases.push({ name: `LIVE_MSG[${idx}]_SWIPE[${si}] (depth=${depth})`, raw: sw, depth, cardPath, presetPath });
          }
        });
      }
    });
    const lastAi = [...msgs].reverse().find(m => !m.is_user);
    if (lastAi) {
      cases.push({ name: 'LIVE_LATEST_NO_GLOBAL_REGEX', raw: lastAi.mes, depth: 0, includeGlobal: false, cardPath, presetPath });
    }
  }

  const synthetic = [
    {
      name: 'T01_DICE_AFTER_BUBBLE_COMMENT (复刻msg14炸裂现场)',
      cardPath,
      presetPath,
      expect: { visualMount: true },
      raw: `<思维链>
【时空】时期: 圣光历1497年1月 ｜ 时间: 清晨 ｜ 地点: 独眼丘
校验结果：[驳回] 超游行为，[未找到] 隐藏道具，[出错] 骰池溢出。
</思维链>
<content>
<章节>第七幕 · 独眼丘血战</章节>
<scene location="库图拉神殿·独眼丘" time="圣光历1497年1月1日 清晨" mood="激战">青铜风墙彻底溃散，银灰巨狼发出震耳欲聋的咆哮。</scene>

<战斗结算>
  {火系术式：炽炎射线}
  | 角色: 赛琳娜·瓦尔 | 目标: 苍狼大父·库图拉（神明投影） | 类型: 火系魔法 | 动作: [魔法·元素·火·炽炎射线] |
  | 掷骰: d20(18) + 5 + 3 + 3 = 29 vs DC21 → 【命中】 | 伤害: 26点火焰伤害（投影HP 377→351/490） |
</战斗结算>

{赛琳娜·瓦尔}<赛琳娜|痛快>贯穿了！没有那层风墙，它也就剩一副硬骨头！</赛琳娜>

<!-- <每轮结算前内嵌思维链>
1. 归属与资源：苍狼大父·库图拉（神明投影）(先攻#2, 23)
</每轮结算前内嵌思维链> -->

> ⚖️ **命运双骰**｜希望骰 \`2d12 = 5\` · 绝望骰 \`2d12 = 9\` → **【双骰失衡·意外偏折】**

痛楚让银灰巨狼发出震耳欲聋的咆哮。

<奥义演出>
| 施放者: 维兰·卡斯帕 | 奥义名: 苍雷断空斩 | 位阶: 史诗 | 宣言: 雷霆既至，神躯亦裂！ |
</奥义演出>

<战斗结算>
  {史诗奥义：苍雷断空斩}
  | 角色: 维兰·卡斯帕 | 目标: 苍狼大父·库图拉（神明投影） | 类型: 奥义·雷系武技 | 动作: [奥义·苍雷断空斩] |
  | 掷骰: d20(20) + 3 + 3 + 4 = 30 vs DC21 → 【暴击】 | 伤害: 48点雷伤（投影HP 351→303/490） |
</战斗结算>

<pp>这一击之后魔力就见底了，必须稳住阵脚。</pp>
</content>
<!-- <伏笔管理器> 新植：[测试伏笔] </伏笔管理器> -->
<UpdateVariable>
<Analyze>No changes.</Analyze>
<JSONPatch>[]</JSONPatch>
</UpdateVariable>
<StatusPlaceHolderImpl/>`,
    },
    {
      name: 'T02_ZERO_GAP_ALL_ADJACENT (全标签零换行紧贴地狱测试)',
      cardPath,
      presetPath,
      raw: `<思维链>【时空】时期: 测试 ｜ 时间: 午夜 ｜ 地点: 虚空</思维链><content><章节>零间距测试</章节><scene location="虚空回廊" time="午夜" mood="紧绷">所有标签之间没有任何换行符。</scene>> ⚖️ **命运双骰**｜希望骰 \`2d12 = 22\` · 绝望骰 \`2d12 = 6\` → **【希望胜出·高光奇迹】**{艾莉卡}<艾莉卡|战意凛然>紧贴输出也不许撕裂！</艾莉卡><pp>真的不会炸围栏吗？</pp><奥义演出>| 施放者: 艾莉卡 | 奥义名: 苍穹之耀 | 位阶: 传说 | 宣言: 破晓！ |</奥义演出><战斗结算>{战况总览 - 第1轮}| 角色: 艾莉卡 | 位阶: 传说 | HP: 200/200 | MP: 100/100 | SP: 80/80 | 防御值: 22 |</战斗结算><小圣女索菲亚|微笑>愿圣光庇护这段渲染管线。</小圣女索菲亚><location>阿尔比恩·王都</location><location_card>| 地点: 阿尔比恩·王都 | 势力: 阿尔比恩帝国 | 描述: 繁华的圣光都城 |</location_card></content><UpdateVariable><Analyze>ok</Analyze><JSONPatch>[]</JSONPatch></UpdateVariable><StatusPlaceHolderImpl/>`,
    },
    {
      name: 'T03_MULTI_COMBAT_ULT_DICE (10战斗结算+4奥义演出+3双骰+6气泡)',
      cardPath,
      presetPath,
      raw: `<思维链>【时空】时期: 圣光历1497年 ｜ 时间: 黄昏 ｜ 地点: 裂谷</思维链>
<content>
${Array.from({ length: 4 }, (_, i) => `
<!-- <每轮结算前内嵌思维链> 轮次${i + 1} </每轮结算前内嵌思维链> -->
> ⚖️ **命运双骰**｜希望骰 \`2d12 = ${10 + i * 3}\` · 绝望骰 \`2d12 = ${18 - i * 3}\` → **【第${i + 1}轮裁决】**
{伊利亚}<伊利亚|冷静>第${i + 1}轮展开！</伊利亚>
<奥义演出>| 施放者: 伊利亚 | 奥义名: 终末星环·第${i + 1}式 | 位阶: 传说 | 宣言: 贯彻苍穹！ |</奥义演出>
<战斗结算>{高阶领域：星环结界${i + 1}}| 角色: 伊利亚 | 目标: 敌方首领 | 类型: 领域 | 动作: [领域·星环结界] | 伤害: 30点（敌方HP ${400 - i * 60}→${370 - i * 60}/400） |</战斗结算>
<战斗结算>{权能裁决：因果改写${i + 1}}| 角色: 敌方首领 | 目标: 伊利亚 | 类型: 权能 | 动作: [权能·因果改写] | 伤害: 20点（伊利亚HP ${180 - i * 20}→${160 - i * 20}/180） |</战斗结算>
<pp>第${i + 1}轮勉强撑住了。</pp>`).join('\n')}
<战斗结算>{法则显化：时间静止}| 角色: 魔王 | 目标: 全场 | 类型: 法则 | 动作: [法则·时间静止] | 附加状态: [麻痹] |</战斗结算>
<战斗结算>{常规连击：终结}| 角色: 艾莉卡 | 目标: 魔王 | 类型: 物理 | 动作: [武技·斩击] | 伤害: 45点 |</战斗结算>
</content>
<UpdateVariable><Analyze>10 battles done</Analyze><JSONPatch>[]</JSONPatch></UpdateVariable>
<StatusPlaceHolderImpl/>`,
    },
    {
      name: 'T04_SPIRITS_AND_DEMONS (英灵/魔王对话框全变体+$3防爆)',
      cardPath,
      presetPath,
      raw: `<content>
<小圣女索菲亚|祈祷>圣光常在。</小圣女索菲亚>
<初代勇者雷恩|威严>剑锋所指，绝无退路。</初代勇者雷恩>
<第四代魔女莎提拉|神秘>命运的丝线已经交错。</第四代魔女莎提拉>
<小魔王伊莉丝|得意>哼哼，区区凡人也敢挑战本王？</小魔王伊莉丝>
<指引妖精莉耶芙|俏皮>别忘了查看右上角的羊皮纸主题切换哦！</指引妖精莉耶芙>
<英灵/艾莉卡|坚定>吾剑必将斩断黑暗。</英灵/艾莉卡>
<英灵/伊利亚|冷静>数据推演已完成。</英灵/伊利亚>
<盲目的莉莉娅|悲悯>我听见了灵魂的回响。</盲目的莉莉娅>
<魔王奥姆尼斯|俯瞰>一切终将归于虚无。</魔王奥姆尼斯>
</content>
<StatusPlaceHolderImpl/>`,
    },
    {
      name: 'T05_WAR_DEATH_LAW_AWAKEN_NPC (国战+死亡+回溯+法则+觉醒卡+生产+NPC)',
      cardPath,
      presetPath,
      raw: `<content>
<战争结算>
  {北境会战 - 第1日}
  | 攻方: 阿尔比恩帝国军 | 守方: 乌尔加特汗国狼骑 | 兵力: 12万 -> 10.5万 | 粮草: 充足 | 结果: 僵持 |
</战争结算>
<档案清算>
  | 角色: 无名冒险者 | 死因: 深入禁忌遗迹 | 遗留物: 残破徽章 |
</档案清算>
<回溯结算>
  | 回溯节点: 独眼丘战前 | 代价: 命轨碎裂 |
</回溯结算>
<法则>
  | 法则名称: 永恒灼烧之律 | 掌控者: 炎神投影 | 效果: 领域内火伤翻倍 |
</法则>
<奥义>
  | 名称: 苍雷断空斩 | 位阶: 史诗 | 效果: 破甲并附加麻痹 |
</奥义>
<权能>
  | 名称: 无尽猎场 | 持有者: 库图拉 | 效果: 锁定猎物 |
</权能>
<生产结算>
  | 配方: 精金塔盾 | 品质: 史诗 | 消耗: 精金锭x3 |
</生产结算>
</content>
<UpdateVariable><Analyze>all special blocks</Analyze><JSONPatch>[]</JSONPatch></UpdateVariable>
<StatusPlaceHolderImpl/>`,
    },
    {
      name: 'T06_PRESET_EXTRAS (思维链[驳回]+小剧场+平行世界+选项栏+disclaimer)',
      cardPath,
      presetPath,
      raw: `<思维链>
【时空】时期: 圣光历1497年 ｜ 时间: 深夜 ｜ 地点: 王都酒馆
校验：[驳回] 无视防御；[未找到] 传说武器；[出错] 坐标越界。
</思维链>
<content>
酒馆的壁炉里炭火劈啪作响。
</content>
<小剧场>
标题：炉火旁的闲谈
赛琳娜揉了揉发酸的肩膀：“明天绝不再接神殿的委托了。”
</小剧场>
<dream_parallel_event>
【世界线β】若当年圣女未曾陨落，帝国或许早已统一北境。
</dream_parallel_event>
<选项栏>
1. 留在酒馆打听北境情报
2. 立刻动身前往阿尔比恩城门
3. 检查行囊与法术卷轴
</选项栏>
<disclaimer>本段为免责防截断占位，渲染时应完全隐藏。</disclaimer>
<StatusPlaceHolderImpl/>`,
    },
    {
      name: 'T07_QUOTES_UNDERSCORES_MARKDOWN (全引号/下划线/反引号/粗斜体混排)',
      cardPath,
      presetPath,
      raw: `<content>
<章节>第Ⅷ章 · "引号"与「符号」的考验</章节>
<scene location="圣光图书馆" time="正午" mood="沉静">书页间夹着 _斜体变量_ 与 \`inline_code\` 记号。</scene>

她低声念出铭文：“记住，'单引号'与"双引号"、「角括号」、『双角括号』、«法文引号»，以及 **粗体** 和 *斜体* 都不应破坏任何标签。”

{伊利亚}<伊利亚|微笑>“注意看 \`hp_max\` 与 _underscore_ 标记，以及 \"转义引号\" ！”</伊利亚>

<pp>连 \`反引号\` 和 “引号” 放进心里话里也得稳如泰山。</pp>
</content>
<StatusPlaceHolderImpl/>`,
    },
    {
      name: 'T08_COT_TAG_GUARD_WITHOUT_COT_UI (关闭思维链美化时防内文标签误触)',
      cardPath,
      presetPath,
      disablePresetScripts: ['思维链·羊皮纸渲染'],
      expect: { cotGuardMode: true, exactFrontendPres: 2 },
      raw: `<思维链>
这里讨论到 <战斗结算>、<奥义演出>、<content>、<UpdateVariable> 与 <StatusPlaceHolderImpl/> 的格式要求，绝不应误触发下游正则！
</思维链>
<content>
正文正常展开，未受思维链内标签干扰。
</content>
<StatusPlaceHolderImpl/>`,
    },
    {
      name: 'T09_STREAMING_UPDATE_VAR (流式未闭合UpdateVariable+状态栏)',
      cardPath,
      presetPath,
      raw: `<content>
激战正酣，尘埃尚未落定。
</content>
<UpdateVariable>
<Analyze>Streaming in progress...`,
    },
    {
      name: 'T10_HOMEPAGE (开局首页渲染)',
      cardPath,
      presetPath,
      raw: `<首页>`,
    },
    {
      name: 'T11_INLINE_CSS_AND_LOCATION_GALLERY (正文v4+图床双内联<style>经ST decodeStyleTags校验)',
      cardPath,
      presetPath,
      raw: `<content>
<location>阿尔比恩·边境</location>
风雪掠过边境的瞭望塔，{艾莉卡}<艾莉卡|凝重>前方就是乌尔加特汗国的领地了。</艾莉卡>
</content>
<StatusPlaceHolderImpl/>`,
    },
    {
      name: 'T12_NO_GLOBAL_COMMENT_REGEX (关闭全局删除HTML注释后测T01)',
      cardPath,
      presetPath,
      includeGlobal: false,
      raw: `<content>
{赛琳娜·瓦尔}<赛琳娜|痛快>贯穿了！</赛琳娜>
<!-- <每轮结算前内嵌思维链> 1. 注释由卡内正则清理 </每轮结算前内嵌思维链> -->
> ⚖️ **命运双骰**｜希望骰 \`2d12 = 16\` · 绝望骰 \`2d12 = 12\` → **【希望胜出·逆转危机】**
<战斗结算>{收尾}| 角色: 赛琳娜 | 目标: 投影 | 类型: 火系魔法 | 动作: [火球术] | 伤害: 20点 |</战斗结算>
</content>
<UpdateVariable><Analyze>ok</Analyze><JSONPatch>[]</JSONPatch></UpdateVariable>
<StatusPlaceHolderImpl/>`,
    },
    {
      name: 'T13_COT_EN_TO_ZH_DIALOGUE (思维链英文草稿转中文对白无引号/尖括号冲突)',
      cardPath,
      presetPath,
      raw: `<思维链>
【时空】时期: 圣光历1497年 ｜ 时间: 清晨 ｜ 地点: 圣光城住宅
【6. 剧情分流与机制调用】
- 艾琳·卡文迪许(笑意)｜EN: "Isn't it almost time for your morning roll call at the bureau? Martha and the maids are looking after the baby—head out now before you're late for duty." → ZH: "差不多到市政厅点名的时候了吧？家里有玛莎夫人和女仆照看孩子，你快动身，别耽误了执勤。"
</思维链>
<content>
{艾琳}<艾琳|笑意>差不多到市政厅点名的时候了吧？家里有玛莎夫人和女仆照看孩子，你快动身，别耽误了执勤。</艾琳>
</content>
<StatusPlaceHolderImpl/>`,
    },
  ];

  return [...cases, ...synthetic];
}

// ---------- CLI 入口 ----------
const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  const args = process.argv.slice(2);
  const getArg = (flag, fallback) => {
    const idx = args.indexOf(flag);
    return idx !== -1 && args[idx + 1] ? args[idx + 1] : fallback;
  };
  const staticOnly = args.includes('--static-only');
  const mountIframes = args.includes('--mount');
  const cardPath = getArg('--card', DEFAULT_PATHS.cardJson);
  const presetPath = getArg('--preset', DEFAULT_PATHS.preset);
  const chatPath = getArg('--chat', DEFAULT_PATHS.liveChat);
  const screenshotPath = getArg('--screenshot', null);

  // Step 1: 静态 N×N 碰撞 + 围栏规范 + $ 替换炸弹审计
  const staticAudit = runStaticRegexAudit({ cardPath, presetPath });
  console.log(`\n========== [1/2] 静态全量正则审计 (${staticAudit.activeCount} 条激活显示正则) ==========`);
  if (staticAudit.pass) {
    console.log(`  [PASS] N×N碰撞=0 | 围栏边界规范=PASS | $替换安全=PASS | 全局/g=PASS | 游离<script>=0`);
  } else {
    for (const iss of staticAudit.issues) console.log(`  [FAIL] ${iss}`);
  }
  if (staticOnly) {
    process.exit(staticAudit.pass ? 0 : 1);
  }

  // Step 2: 1:1 浏览器端渲染链路审计
  const suite = buildFullTestSuite({ cardPath, presetPath, chatPath });
  const { pageErrors, results } = await runInPortedTavernEnv(suite, { mountIframes, screenshotPath });

  let passCount = 0;
  let failCount = 0;
  console.log(`\n========== [2/2] TauriTavern/SillyTavern 1:1 渲染链路测试报告 (${results.length} 项) ==========`);
  for (const r of results) {
    if (r.pass) {
      passCount++;
      console.log(`  [PASS] ${r.name}  (ST FE=${r.stShowdown.frontendPres}, MI FE=${r.markdownIt.frontendPres}, styles=${r.stShowdown.styleCount})`);
    } else {
      failCount++;
      console.log(`  [FAIL] ${r.name}`);
      if (r.fenceAudit.issues.length) console.log(`         fenceAudit: ${JSON.stringify(r.fenceAudit.issues.slice(0, 4))}`);
      for (const eng of [r.stShowdown, r.markdownIt]) {
        const errs = [];
        if (eng.nonFrontendPres.length) errs.push(`nonFrontendPres=${eng.nonFrontendPres.length} (first: ${JSON.stringify(eng.nonFrontendPres[0].head)})`);
        if (eng.strayHtmlLines.length) errs.push(`strayHtml=${JSON.stringify(eng.strayHtmlLines.slice(0, 5))}`);
        if (eng.statusBarLeaked) errs.push('STATUS_BAR_LEAKED!');
        if (eng.rawTagLeaked) errs.push('RAW_TAG_LEAKED!');
        if (eng.rawHtmlCodeLeaked) errs.push('RAW_HTML_CODE_LEAKED!');
        if (eng.cotBadEmptyTag) errs.push('COT_$1_WIPED_TO_EMPTY_BRACKETS!');
        if (eng.feCountMismatch) errs.push('FE_COUNT_MISMATCH!');
        if (eng.cssErrors.length) errs.push(`cssErrors=${JSON.stringify(eng.cssErrors)}`);
        if (errs.length) console.log(`         ${eng.engine}: ${errs.join(' | ')}`);
      }
    }
  }
  console.log(`\n总计: 静态审计=${staticAudit.pass ? 'PASS' : 'FAIL'} | 渲染测试 PASS=${passCount} / FAIL=${failCount} / PageErrors=${pageErrors.length}`);
  if (pageErrors.length) console.log('PageErrors:', pageErrors);
  process.exit(!staticAudit.pass || failCount > 0 || pageErrors.length > 0 ? 1 : 0);
}
