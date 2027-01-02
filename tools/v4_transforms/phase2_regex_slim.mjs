/**
 * Phase 2 Transform — Regex Slimming (27 -> 16 ultra-lean regexes, -96% inline payload)
 * 1. 正文 <content> 回归原生主 DOM 渲染（零重复 48KB CSS、零每楼层 iframe），由 prose-theme.css + prose-runtime.js 单例托管
 * 2. 11 套独立块级卡片（奥义/权能、生产结算、领地鉴定、地点卡片、数据格式、NPC/敌人面板、死亡/回溯结算、国战、奥义演出、法则、英灵/魔王对话框）
 *    合并为 1 条极轻 CDN 外链路由薄壳（~2.6 KB）
 */
import fs from 'node:fs';
import path from 'node:path';
import { extractAllTemplates } from '../extract_v4_templates.mjs';

// 否定后行断言 (?<!\}[ \t]*[：:]?[ \t]*) 避免劫持 {角色名}<角色名|神态>...</角色名> 对话气泡，同时保留在行内正则前的防污染优势
const UNIFIED_WIDGET_FIND_REGEX =
  '/(?<!\\}[ \\t]*[：:]?[ \\t]*)<(奥义|权能|生产结算|鉴定结算|location_card|game_data|enemy_data|npc_data|ally_data|summon_data|contract_data|cluster_data|敌方数据|友军数据|召唤物数据|契约兽数据|集群数据|档案清算|回溯结算|战争结算|奥义演出|法则|小圣女索菲亚|初代勇者雷恩|第四代魔女莎提拉|小魔王伊莉丝|指引妖精莉耶芙|(?:英灵\\/?)?(?:艾莉卡|伊利亚|科里维坦|莉莉丝)|盲目的莉莉娅|索利昂|深渊魅魔阿丝茉德|Gemini|Claude|ChatGPT|(?:英灵\\/?)?梅贝尔|魔王奥姆尼斯)(?:\\|([^>\\r\\n]*))?>([\\s\\S]*?)<\\/\\1>/g';

function buildUnifiedWidgetShell() {
  return `\n\n\`\`\`html
<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="UTF-8"><style>html,body{margin:0;padding:0;background:transparent;overflow-x:hidden}</style></head><body>
<script type="text/plain" id="iseriaWidgetTag">$1</script>
<script type="text/plain" id="iseriaWidgetMeta">$2</script>
<script type="text/plain" id="iseriaWidgetBody">$3</script>
<div id="is-w-load" style="display:none;padding:18px;text-align:center;color:#8b7355;font-family:'Noto Serif SC',serif;font-size:13px">✦ 正在展开卷轴组件…</div>
<script type="module">
const TAG=(document.getElementById('iseriaWidgetTag')?.textContent||'').trim();
const META=(document.getElementById('iseriaWidgetMeta')?.textContent||'').trim();
const BODY_TEXT=document.getElementById('iseriaWidgetBody')?.textContent||'';
const FULL_RAW='<'+TAG+(META?'|'+META:'')+'>'+BODY_TEXT+'</'+TAG+'>';
window.__ISERIA_WIDGET_TAG__=TAG;
window.__ISERIA_WIDGET_META__=META;
window.__ISERIA_WIDGET_RAW__=BODY_TEXT;
window.__ISERIA_WIDGET_FULL__=FULL_RAW;
function routeSlug(t){
  if(t==='奥义'||t==='权能')return 'awakening';
  if(t==='生产结算')return 'craft';
  if(t==='鉴定结算')return 'domain_appraisal';
  if(t==='location_card')return 'location_card';
  if(t==='game_data')return 'game_data';
  if(/^(enemy_data|npc_data|ally_data|summon_data|contract_data|cluster_data|敌方数据|友军数据|召唤物数据|契约兽数据|集群数据)$/.test(t))return 'npc_panel';
  if(t==='档案清算'||t==='回溯结算')return 'death';
  if(t==='战争结算')return 'war';
  if(t==='奥义演出')return 'ultimate';
  if(t==='法则')return 'law';
  return 'spirit_dialog';
}
const SLUG=routeSlug(TAG);
const KEY='iseria_v40_tpl_'+SLUG;
const SRC=[
  'https://cdn.jsdelivr.net/gh/ayunsama/iseria-ui@main/v4/widgets/templates/'+SLUG+'.html',
  'https://fastly.jsdelivr.net/gh/ayunsama/iseria-ui@main/v4/widgets/templates/'+SLUG+'.html',
  'https://testingcf.jsdelivr.net/gh/ayunsama/iseria-ui@main/v4/widgets/templates/'+SLUG+'.html',
  'https://raw.githubusercontent.com/ayunsama/iseria-ui/main/v4/widgets/templates/'+SLUG+'.html'
];
const W=(()=>{try{return window.parent||window;}catch(_){return window;}})();
const MEM=W.__IS_V4_TPL__||(W.__IS_V4_TPL__={});
const INFLIGHT=W.__IS_V4_INFLIGHT__||(W.__IS_V4_INFLIGHT__={});
const CHK=W.__IS_V4_CHK__||(W.__IS_V4_CHK__={});
const escHtml=s=>String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const safeScript=s=>String(s||'').replace(/<\\/script/gi,'<\\\\/script');
function fillTpl(tpl){
  return tpl
    .replace('<!--__ISERIA_SLOT_TAG__-->',()=>escHtml(TAG))
    .replace('<!--__ISERIA_SLOT_META__-->',()=>escHtml(META))
    .replace('<!--__ISERIA_SLOT_TAG_RAW__-->',()=>safeScript(TAG))
    .replace('<!--__ISERIA_SLOT_META_RAW__-->',()=>safeScript(META))
    .replace('<!--__ISERIA_SLOT_BODY_ESC__-->',()=>escHtml(BODY_TEXT))
    .replace('<!--__ISERIA_SLOT_BODY_RAW__-->',()=>safeScript(BODY_TEXT))
    .replace('<!--__ISERIA_SLOT_FULL_ESC__-->',()=>escHtml(FULL_RAW))
    .replace('<!--__ISERIA_SLOT_FULL_RAW__-->',()=>safeScript(FULL_RAW));
}
function mountHtml(tpl){
  const filled=fillTpl(tpl);
  const doc=new DOMParser().parseFromString(filled,'text/html');
  document.head.querySelectorAll('style,link[rel=stylesheet]').forEach(n=>n.remove());
  doc.querySelectorAll('head style,head link[rel=stylesheet]').forEach(s=>document.head.appendChild(s.cloneNode(true)));
  document.body.innerHTML='';
  if(doc.body&&doc.body.className)document.body.className=doc.body.className;
  [...doc.body.childNodes].forEach(n=>{if(n.tagName!=='SCRIPT')document.body.appendChild(n.cloneNode(true));});
  doc.querySelectorAll('script').forEach(old=>{
    const s=document.createElement('script');
    [...old.attributes].forEach(a=>s.setAttribute(a.name,a.value));
    s.textContent=old.textContent;
    document.body.appendChild(s);
  });
}
async function fetchTpl(){
  if(INFLIGHT[KEY])return INFLIGHT[KEY];
  INFLIGHT[KEY]=(async()=>{
    for(const u of SRC){
      try{const r=await fetch(u,{cache:'no-store'});if(!r.ok)continue;const t=await r.text();if(t&&t.length>80)return t;}catch(_){}
    }
    throw new Error('CDN 模板加载失败: '+SLUG);
  })();
  try{return await INFLIGHT[KEY];}finally{delete INFLIGHT[KEY];}
}
function bgCheck(cur){
  if(CHK[KEY])return;CHK[KEY]=1;
  (async()=>{for(const u of SRC){try{const r=await fetch(u,{cache:'no-store'});if(!r.ok)continue;const t=await r.text();if(t&&t!==cur){MEM[KEY]=t;try{localStorage.setItem(KEY,t);}catch(_){}}return;}catch(_){}}})();
}
try{
  let tpl=MEM[KEY]||null;
  if(!tpl){try{tpl=localStorage.getItem(KEY);}catch(_){}if(tpl)MEM[KEY]=tpl;}
  if(tpl){mountHtml(tpl);bgCheck(tpl);}
  else{
    const ld=document.getElementById('is-w-load');if(ld)ld.style.display='block';
    tpl=await fetchTpl();
    MEM[KEY]=tpl;try{localStorage.setItem(KEY,tpl);}catch(_){}
    mountHtml(tpl);
  }
}catch(e){
  document.body.innerHTML='<div style="padding:18px;color:#b02a2a;text-align:center;font-size:13px">⚠ 组件加载失败 ('+SLUG+'): '+(e.message||e)+'</div>';
}
</script></body></html>
\`\`\`\n\n`;
}

function makePanelShell({ id, name, findRegex, relPath, cacheKey, placement, loadingText }) {
  return {
    id,
    scriptName: name,
    disabled: false,
    runOnEdit: true,
    findRegex,
    replaceString: `\n\n\`\`\`html
<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="UTF-8"><style>html,body{margin:0;padding:0;background:transparent;overflow-x:hidden}</style></head><body>
<div id="rawData" style="display:none;">$1</div>
<div id="is-p-load" style="display:none;padding:24px;text-align:center;color:#8b7355;font-family:'Noto Serif SC',serif;font-size:13px">${loadingText}</div>
<script type="module">
const RAW=(document.getElementById('rawData')||{}).textContent||(document.getElementById('rawData')||{}).innerText||'';
window.__COMBAT_RAW__=RAW;
const KEY=${JSON.stringify(cacheKey)};
const SRC=[
  'https://cdn.jsdelivr.net/gh/ayunsama/iseria-ui@main/${relPath}',
  'https://fastly.jsdelivr.net/gh/ayunsama/iseria-ui@main/${relPath}',
  'https://testingcf.jsdelivr.net/gh/ayunsama/iseria-ui@main/${relPath}',
  'https://raw.githubusercontent.com/ayunsama/iseria-ui/main/${relPath}'
];
const W=(()=>{try{return window.parent||window;}catch(_){return window;}})();
const MEM=W.__IS_V4_TPL__||(W.__IS_V4_TPL__={});
const CHK=W.__IS_V4_CHK__||(W.__IS_V4_CHK__={});
function mountHtml(t){
  const doc=new DOMParser().parseFromString(t,'text/html');
  doc.querySelectorAll('head style,head link[rel=stylesheet]').forEach(s=>document.head.appendChild(s.cloneNode(true)));
  document.body.innerHTML='';
  if(doc.body&&doc.body.className)document.body.className=doc.body.className;
  [...doc.body.childNodes].forEach(n=>{if(n.tagName!=='SCRIPT')document.body.appendChild(n.cloneNode(true));});
  doc.querySelectorAll('script').forEach(old=>{const s=document.createElement('script');[...old.attributes].forEach(a=>s.setAttribute(a.name,a.value));s.textContent=old.textContent;document.body.appendChild(s);});
}
function bgCheck(cur){
  if(CHK[KEY])return;CHK[KEY]=1;
  (async()=>{for(const u of SRC){try{const r=await fetch(u,{cache:'no-store'});if(!r.ok)continue;const t=await r.text();if(t&&t!==cur){MEM[KEY]=t;try{localStorage.setItem(KEY,t);}catch(_){}}return;}catch(_){}}})();
}
try{
  let t=MEM[KEY]||null;
  if(!t){try{t=localStorage.getItem(KEY);}catch(_){}if(t)MEM[KEY]=t;}
  if(t){mountHtml(t);bgCheck(t);}
  else{
    const ld=document.getElementById('is-p-load');if(ld)ld.style.display='block';
    for(const u of SRC){try{const r=await fetch(u,{cache:'no-store'});if(!r.ok)continue;t=await r.text();if(t)break;}catch(_){}}
    if(!t)throw new Error('全部 CDN 源加载失败');
    MEM[KEY]=t;try{localStorage.setItem(KEY,t);}catch(_){}
    mountHtml(t);
  }
}catch(e){document.body.innerHTML='<div style="padding:24px;color:#b02a2a;text-align:center;font-size:13px">⚠ 面板远程加载失败: '+(e.message||e)+'</div>';}
</script></body></html>
\`\`\`\n\n`,
    trimStrings: [],
    placement,
    substituteRegex: 0,
    minDepth: null,
    maxDepth: null,
    markdownOnly: true,
    promptOnly: false,
  };
}

function copyDir(src, dst) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dst, { recursive: true });
  for (const ent of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, ent.name);
    const d = path.join(dst, ent.name);
    if (ent.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

export async function applyTransform(card, ctx) {
  // 1. Extract prose theme + pure-HTML shell + 11 standalone widget templates
  const extracted = extractAllTemplates();

  // Remove stale prose.html from build & UI targets if present
  for (const dir of [
    path.join(ctx.V4_DIST_DIR, 'widgets', 'templates'),
    path.join(ctx.ISERIA_UI_ROOT, 'v4', 'widgets', 'templates'),
  ]) {
    const stale = path.join(dir, 'prose.html');
    if (fs.existsSync(stale)) fs.unlinkSync(stale);
  }

  // Sync v4/widgets -> v4_build/widgets & iseria-ui/v4/widgets
  const widgetsSrc = path.join(ctx.V4_SRC_DIR, 'widgets');
  copyDir(widgetsSrc, path.join(ctx.V4_DIST_DIR, 'widgets'));
  if (fs.existsSync(ctx.ISERIA_UI_ROOT)) {
    copyDir(widgetsSrc, path.join(ctx.ISERIA_UI_ROOT, 'v4', 'widgets'));
  }
  console.log(
    `[phase2_regex_slim] Prose theme=${extracted.proseThemeBytes}B, shell=${extracted.proseShellBytes}B, standalone templates=${extracted.templates.length}`
  );

  // 2. Grab light preserved entries from 3.9 regexes
  const old = card.data.extensions.regex_scripts || [];
  const byName = new Map(old.map((r) => [r.scriptName, r]));
  const pick = (name) => {
    const r = byName.get(name);
    if (!r) throw new Error('[phase2_regex_slim] Missing base regex: ' + name);
    return JSON.parse(JSON.stringify(r));
  };

  const openingOld = pick('开局');
  const statusOld = pick('状态栏');

  // 3. Assemble slim 16-regex pipeline (strict SillyTavern order)
  const slimRegexes = [
    pick('思维链内标签防误触'),
    {
      id: 'iseria-v4-clean-display-noise',
      scriptName: '清洗注释与隐蔽标记（展示层）',
      disabled: false,
      runOnEdit: true,
      findRegex: '/<!--(?:(?!-->)[\\s\\S])*?-->|<--(?:(?!-->)[\\s\\S])*?-->|<Memory>[\\s\\S]*?<\\/Memory>|<initvar>[\\s\\S]*?<\\/initvar>/g',
      replaceString: '',
      trimStrings: [],
      placement: [1, 2],
      substituteRegex: 0,
      minDepth: null,
      maxDepth: null,
      markdownOnly: true,
      promptOnly: false,
    },
    {
      id: 'iseria-v4-prompt-hide-ui',
      scriptName: '对AI隐藏UI占位与档案标记',
      disabled: false,
      runOnEdit: true,
      findRegex: '/(?:<StatusPlaceHolderImpl\\/>|<首页>|<Memory>[\\s\\S]*?<\\/Memory>|<initvar>[\\s\\S]*?<\\/initvar>)/g',
      replaceString: '',
      trimStrings: [],
      placement: [1, 2],
      substituteRegex: 0,
      minDepth: null,
      maxDepth: null,
      markdownOnly: false,
      promptOnly: true,
    },
    pick('只发送最近3楼的变量'),
    pick('格式动态剧情'),
    pick('对话气泡渲染（统一格式）'),
    pick('心里话'),
    pick('正文元素渲染（章节头+场景卡）'),
    {
      id: 'iseria-v4-location-banner',
      scriptName: '地点横幅轻挂载（取代旧20KB图床）',
      disabled: false,
      runOnEdit: true,
      findRegex: '/<location>\\s*([^<]*?)\\s*<\\/location>/g',
      replaceString: '\n\n<div class="iseria-loc-banner" data-loc="$1"></div>\n\n',
      trimStrings: [],
      placement: [1, 2],
      substituteRegex: 0,
      minDepth: null,
      maxDepth: null,
      markdownOnly: true,
      promptOnly: false,
    },
    // Lightweight native-DOM parchment wrapper (0 inline CSS, 0 extra iframe)
    {
      id: 'iseria-v4-prose-shell',
      scriptName: '正文羊皮纸容器（4.0 轻量主DOM版）',
      disabled: false,
      runOnEdit: true,
      findRegex: '/<content>([\\s\\S]*?)<\\/content>/g',
      replaceString: '\n\n' + extracted.proseShellHtml + '\n\n',
      trimStrings: [],
      placement: [1, 2],
      substituteRegex: 0,
      minDepth: null,
      maxDepth: null,
      markdownOnly: true,
      promptOnly: false,
    },
    pick('变量折叠'),
    pick('变量折叠·流式更新中'),
    // 统一卡片渲染器置于行内正文正则之后（与 3.9 经验证顺序一致），并用 <script type="text/plain"> 三槽 + 否定后行断言双重防护
    {
      id: 'iseria-v4-unified-widget-shell',
      scriptName: 'Iseria 4.0 统一卡片渲染器（CDN）',
      disabled: false,
      runOnEdit: true,
      findRegex: UNIFIED_WIDGET_FIND_REGEX,
      replaceString: buildUnifiedWidgetShell(),
      trimStrings: [],
      placement: [1, 2],
      substituteRegex: 0,
      minDepth: null,
      maxDepth: null,
      markdownOnly: true,
      promptOnly: false,
    },
    openingOld,
    statusOld,
    makePanelShell({
      id: 'regex-efc040d7-3745-44ec-907b-bbe7c4a31621',
      name: '战斗结算面板',
      findRegex: '/<(?:战斗结算|检定结算)>([\\s\\S]*?)<\\/(?:战斗结算|检定结算)>/g',
      relPath: 'battle/combat_panel.html',
      cacheKey: 'iseria_v40_combat_panel',
      placement: [1, 2],
      loadingText: '⚔ 正在展开战斗卷轴…',
    }),
  ];

  card.data.extensions.regex_scripts = slimRegexes;
}
