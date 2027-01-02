/**
 * Iseria 4.0 Widget Template & Prose Theme Extractor
 * 1. 从 3.9 正文美化提取：
 *    - v4/widgets/prose-theme.css（全局单次注入，消除每楼层 48KB 重复 <style>）
 *    - v4/widgets/prose-shell.snippet.html（极简纯 HTML <div data-parchment> 外框，零 <style> 零 iframe）
 * 2. 从 3.9 角色卡与领地鉴定前端提取 11 套独立块级卡片 HTML 模板至 v4/widgets/templates/
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const YISELIYA_ROOT = path.resolve(__dirname, '..');

const CARD_39_PATH = path.join(YISELIYA_ROOT, 'dist', '伊瑟利亚', '角色卡快照', '伊瑟利亚大陆3.9.json');
const DOMAIN_APPRAISAL_PATH = path.join(YISELIYA_ROOT, 'dist', '伊瑟利亚', '领地鉴定前端');
const WIDGETS_DIR = path.join(YISELIYA_ROOT, 'v4', 'widgets');
const OUT_TPL_DIR = path.join(WIDGETS_DIR, 'templates');

function stripFence(raw) {
  return String(raw || '')
    .trim()
    .replace(/^```html\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
}

function patchGetMessageData(html) {
  return html.replace(
    /function\s+getMessageData\s*\(\)\s*\{/,
    'function getMessageData() {\n            if (typeof window.__ISERIA_WIDGET_FULL__ === "string" && window.__ISERIA_WIDGET_FULL__.trim()) { return window.__ISERIA_WIDGET_FULL__; }\n'
  );
}

const LOC_BANNER_AND_TAB_CSS = `
/* === Iseria 4.0 Location Banner & Journey Tabs === */
.iseria-loc-banner{position:relative;margin:14px 0 18px;border-radius:10px;overflow:hidden;border:1px solid rgba(166,139,85,.55);background:linear-gradient(135deg,#2a2117,#1a140d);min-height:142px;box-shadow:0 6px 20px rgba(26,18,8,.28);display:flex;align-items:flex-end}
.iseria-loc-banner img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.92;transition:opacity .35s ease}
.iseria-loc-banner::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(18,13,8,.08) 0%,rgba(18,13,8,.76) 100%);pointer-events:none}
.iseria-loc-banner .ilb-cap{position:relative;z-index:2;padding:10px 14px;width:100%;display:flex;align-items:baseline;justify-content:space-between;gap:10px;color:#f5ebd6;font-family:"Noto Serif SC","Songti SC",serif}
.iseria-loc-banner .ilb-name{font-size:15px;font-weight:700;letter-spacing:2px;text-shadow:0 1px 6px rgba(0,0,0,.85)}
.iseria-loc-banner .ilb-tag{font-size:11px;letter-spacing:1.5px;color:#e0c382;opacity:.9}
.iseria-v4-tab-wrap{position:relative;margin:10px 0 2px;font-family:'ZhuqueFangsong','Noto Serif SC',serif}
.iseria-v4-tab-btn{display:inline-flex;align-items:center;gap:6px;padding:3px 12px;border:1px solid rgba(166,139,85,.55);border-radius:14px;background:rgba(42,32,20,.72);color:#e8d5a8;font-size:11.5px;letter-spacing:2px;cursor:pointer;user-select:none;transition:all .18s}
.iseria-v4-tab-btn:hover{background:rgba(62,46,26,.9);border-color:#d4b478}
.iseria-v4-tab-panel{display:none;margin-top:6px;padding:10px 12px;background:rgba(26,19,12,.94);border:1px solid rgba(184,149,106,.5);border-radius:10px;box-shadow:0 8px 28px rgba(0,0,0,.45)}
.iseria-v4-tab-wrap.open .iseria-v4-tab-panel{display:block}
.iseria-v4-tab-title{font-size:10.5px;letter-spacing:4px;color:#c9a86a;text-align:center;margin-bottom:8px;opacity:.85}
.iseria-v4-tab-chips{display:flex;flex-wrap:wrap;gap:6px;justify-content:center}
.iseria-v4-chip{display:inline-flex;align-items:center;gap:4px;padding:3px 10px;border:1px solid rgba(212,180,120,.5);border-radius:12px;background:transparent;color:#e8d5a8;font-size:11.5px;cursor:pointer;transition:all .16s}
.iseria-v4-chip:hover{background:rgba(212,180,120,.16);border-color:#d4b478}
.iseria-v4-chip.now{background:linear-gradient(135deg,#d4b478,#f0d48a);color:#2a2016;font-weight:700;border-color:#f0d48a}
`;

export function extractAllTemplates() {
  fs.mkdirSync(OUT_TPL_DIR, { recursive: true });
  const card = JSON.parse(fs.readFileSync(CARD_39_PATH, 'utf8'));
  const regexes = card.data.extensions.regex_scripts;
  const byName = new Map(regexes.map((r) => [r.scriptName, r]));

  // 1. Extract prose theme CSS + lightweight pure-HTML shell from 正文美化·统一（含页签导航）
  const proseEntry = byName.get('正文美化·统一（含页签导航）');
  if (!proseEntry) throw new Error('Missing 正文美化·统一（含页签导航）');
  const proseRaw = String(proseEntry.replaceString || '');
  const fenceIdx = proseRaw.indexOf('```html');
  const proseDomPart = (fenceIdx >= 0 ? proseRaw.slice(0, fenceIdx) : proseRaw).trim();

  // Extract inline <style> blocks into shared prose-theme.css
  const extractedStyles = [];
  const proseShellHtml = proseDomPart
    .replace(/<style\b[^>]*>([\s\S]*?)<\/style>/gi, (_m, cssBody) => {
      extractedStyles.push(cssBody.trim());
      return '';
    })
    .trim();

  if (!proseShellHtml.includes('$1')) {
    throw new Error('Prose shell missing $1 body placeholder');
  }
  // 清理已被 4.0 新画风 UNIFIED_AVATARS 接管角色的旧 @3761e27 CSS content:url 规则（与 resolveUnifiedAvatar 匹配规则严格一致，不因姓氏误剥其他角色）
  const v4UnifiedNames = new Set([
    '艾莉卡', '伊利亚', '伊莉雅', '科里维坦', '莉莉丝', '莉莉丝·诺恩', '梅贝尔', '索菲亚', '雷恩', '莎提拉',
    '伊莉丝', '莉耶芙', '莉莉娅', '索利昂', '圣光神·索利昂', '阿丝茉德', '爱丽丝', '阿莉娅', '艾莉娅', '艾莉亚', '艾莉亚·伍德',
    '阿奎娅', '达芙妮', '黛芙妮', '杜拉', '洛伦兹', '米拉', '皮平', '赛菲', '维娅拉', '伊拉', '巴尔德', '赫克托', '赫克托·巴尔德',
    '亚瑟', '亚瑟·伍德', '庇护十二世', '安塞姆', '奥古斯特四世', '尤瑟', '老塞顿', '维克托', '尤里乌斯',
    '伊尔莎', '海因茨', '白烬', '维森特', '奥姆尼斯', '魔王奥姆尼斯',
  ]);
  const cleanedCss = extractedStyles.join('\n\n').replace(
    /^[ \t]*img\.pt-av\[data-n="([^"]+)"\][^\r\n]*$/gm,
    (line, key) => {
      const stripped = String(key || '').replace(/^英灵\/?/, '');
      const first = stripped.split(/[·・\s（(]/)[0] || '';
      if (v4UnifiedNames.has(key) || v4UnifiedNames.has(stripped) || v4UnifiedNames.has(first)) return '';
      return line;
    }
  );
  const proseThemeCss = cleanedCss + '\n' + LOC_BANNER_AND_TAB_CSS;
  fs.writeFileSync(path.join(WIDGETS_DIR, 'prose-theme.css'), proseThemeCss, 'utf8');
  fs.writeFileSync(path.join(WIDGETS_DIR, 'prose-shell.snippet.html'), proseShellHtml, 'utf8');

  // 2. Extract 11 standalone iframe widget templates (zero <content> iframe!)
  const specs = [
    {
      slug: 'awakening',
      sourceName: '觉醒卡渲染（奥义/权能）',
      transform(html) {
        return html
          .replace(/(id="rawKind"[^>]*>)\$1(<\/div>)/, '$1<!--__ISERIA_SLOT_TAG__-->$2')
          .replace(/(id="rawData"[^>]*>)\$2(<\/div>)/, '$1<!--__ISERIA_SLOT_BODY_ESC__-->$2');
      },
    },
    {
      slug: 'craft',
      sourceName: '生产结算前端',
      transform(html) {
        return html.replace(/(id="rawData"[^>]*>)\$1(<\/div>)/, '$1<!--__ISERIA_SLOT_BODY_ESC__-->$2');
      },
    },
    {
      slug: 'location_card',
      sourceName: '地点卡片渲染',
      transform(html) {
        return patchGetMessageData(html);
      },
    },
    {
      slug: 'game_data',
      sourceName: '数据格式渲染',
      transform(html) {
        return html.replace(/(id="raw-data"[^>]*>)\$1(<\/pre>)/, '$1<!--__ISERIA_SLOT_BODY_ESC__-->$2');
      },
    },
    {
      slug: 'npc_panel',
      sourceName: 'NPC/敌人面板',
      transform(html) {
        return html.replace(/(id="iseria-npc-raw">)\$1(<\/script>)/, '$1<!--__ISERIA_SLOT_FULL_RAW__-->$2');
      },
    },
    {
      slug: 'spirit_dialog',
      sourceName: '英灵与魔王对话框·统一',
      transform(html) {
        return html
          .replace(/(id="sp-raw-tag">)\$1(<\/script>)/, '$1<!--__ISERIA_SLOT_TAG_RAW__-->$2')
          .replace(/(id="sp-raw-mood">)\$2(<\/script>)/, '$1<!--__ISERIA_SLOT_META_RAW__-->$2')
          .replace(/(id="sp-raw-text">)\$3(<\/script>)/, '$1<!--__ISERIA_SLOT_BODY_RAW__-->$2');
      },
    },
    {
      slug: 'death',
      sourceName: '死亡结算',
      transform(html) {
        return patchGetMessageData(html);
      },
    },
    {
      slug: 'war',
      sourceName: '国战渲染',
      transform(html) {
        return html.replace(/(id="rawData"[^>]*>)\$1(<\/div>)/, '$1<!--__ISERIA_SLOT_FULL_ESC__-->$2');
      },
    },
    {
      slug: 'ultimate',
      sourceName: '大招演出',
      transform(html) {
        return html.replace(/(id="rawData"[^>]*>)\$1(<\/div>)/, '$1<!--__ISERIA_SLOT_BODY_ESC__-->$2');
      },
    },
    {
      slug: 'law',
      sourceName: '法则制定',
      transform(html) {
        return html.replace(/(id="rawData"[^>]*>)\$1(<\/div>)/, '$1<!--__ISERIA_SLOT_BODY_ESC__-->$2');
      },
    },
  ];

  // Clean obsolete prose.html if present from earlier step
  const staleProse = path.join(OUT_TPL_DIR, 'prose.html');
  if (fs.existsSync(staleProse)) fs.unlinkSync(staleProse);

  const report = [];
  for (const sp of specs) {
    const entry = byName.get(sp.sourceName);
    if (!entry) throw new Error('Missing 3.9 regex source: ' + sp.sourceName);
    const cleaned = stripFence(entry.replaceString);
    const outHtml = sp.transform(cleaned);
    const outPath = path.join(OUT_TPL_DIR, `${sp.slug}.html`);
    fs.writeFileSync(outPath, outHtml, 'utf8');
    report.push({ slug: sp.slug, bytes: Buffer.byteLength(outHtml, 'utf8') });
  }

  if (fs.existsSync(DOMAIN_APPRAISAL_PATH)) {
    const rawDomain = stripFence(fs.readFileSync(DOMAIN_APPRAISAL_PATH, 'utf8'));
    const domainHtml = rawDomain.replace(/(id="rawData"[^>]*>)\$1(<\/div>)/, '$1<!--__ISERIA_SLOT_BODY_ESC__-->$2');
    const outPath = path.join(OUT_TPL_DIR, 'domain_appraisal.html');
    fs.writeFileSync(outPath, domainHtml, 'utf8');
    report.push({ slug: 'domain_appraisal', bytes: Buffer.byteLength(domainHtml, 'utf8') });
  }

  return {
    proseThemeBytes: Buffer.byteLength(proseThemeCss, 'utf8'),
    proseShellBytes: Buffer.byteLength(proseShellHtml, 'utf8'),
    proseShellHtml,
    templates: report,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const res = extractAllTemplates();
  console.log('[extract_v4_templates] Extracted:', {
    proseThemeBytes: res.proseThemeBytes,
    proseShellBytes: res.proseShellBytes,
    templates: res.templates,
  });
}
