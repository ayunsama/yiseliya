/**
 * Phase 6 Transform — Opening Creation Hall 4.0 (opening_40.html) + Portable 7-Tab Codex & Ambient Audio
 * 1. 基于 iseria-ui-sparse/开局.html 生成 v4/panels/opening_40.html：
 *    - 世界书查找数组前置加入 '伊瑟利亚4.0', '伊瑟利亚大陆4.0'，默认 __iseriaBookName 升为 '伊瑟利亚4.0'
 *    - 注入 v4/panels/opening_40_patch.js（53 职业统一画风立绘预览 + 23 章起始章与客串直选）
 * 2. 更新 4.0 角色卡「开局」正则指向 iseria-ui@main/v4/panels/opening_40.html（缓存键 iseria_v40_opening）
 * 3. 注册「随身典籍与音景」(v4/scripts/iseria-codex-audio.js) 至 4.0 角色卡脚本列表
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

function buildOpening40(ctx) {
  const baseOpening = path.join(ctx.ISERIA_UI_ROOT, '开局.html');
  if (!fs.existsSync(baseOpening)) {
    throw new Error('[phase6] Missing base 开局.html at ' + baseOpening);
  }
  let html = fs.readFileSync(baseOpening, 'utf8');

  // 1. Update worldbook name lookup list for 4.0
  html = html.replace(
    "const _cands = ['伊瑟利亚3.9', '伊瑟利亚大陆3.9',",
    "const _cands = ['伊瑟利亚4.0', '伊瑟利亚大陆4.0', '伊瑟利亚3.9', '伊瑟利亚大陆3.9',"
  );
  html = html.replace(
    "window.__iseriaBookName = '伊瑟利亚3.9';",
    "window.__iseriaBookName = '伊瑟利亚4.0';"
  );

  // 1b. Wire 23-chapter selector into submitCC prompt text & MVU stat.主角.任务 (avoid hardcoding Prologue),
  //     and prevent page-init toggleMainQuestEntry(false) from wiping an already-enabled main story before hydrateCurrent()
  const oldQuestBlock =
    '            if (includeQuest) {\r\n' +
    '                currentQuest = "当前主线·序章: 异界者的第一滴血与职业试炼\\n" +\r\n' +
    '                    "背景: 本源意志将你强行投放在阿尔比恩王国边境的某个偏远镇子的后巷。你手无寸铁，没有任何职业基础，连通用语都说得磕磕绊绊。\\n" +\r\n' +
    '                    "目标: 尽快找到门路，获取一份能立足的力量体系。\\n" +\r\n' +
    '                    "奖励: 解锁第一个基础职业，获得生锈武器，少量铜盾与生存物资，开启王国主线。";\r\n' +
    '            }';
  const newQuestBlock =
    '            if (includeQuest) {\r\n' +
    '                var _v4Ch = (window.__ISERIA_OPENING40__ && window.__ISERIA_OPENING40__.getSelectedChapterInfo) ? window.__ISERIA_OPENING40__.getSelectedChapterInfo() : null;\r\n' +
    '                if (_v4Ch && _v4Ch.idx > 0) {\r\n' +
    '                    currentQuest = _v4Ch.key + ": " + _v4Ch.title + "\\n" +\r\n' +
    '                        "背景: 玩家已选择直接从「" + _v4Ch.label + "」开启官方主线，请严格读取并遵循世界书「" + _v4Ch.key + "」的剧情框架与阶段目标展开开场。";\r\n' +
    '                } else {\r\n' +
    '                    currentQuest = "当前主线·序章: 异界者的第一滴血与职业试炼\\n" +\r\n' +
    '                        "背景: 本源意志将你强行投放在阿尔比恩王国边境的某个偏远镇子的后巷。你手无寸铁，没有任何职业基础，连通用语都说得磕磕绊绊。\\n" +\r\n' +
    '                        "目标: 尽快找到门路，获取一份能立足的力量体系。\\n" +\r\n' +
    '                        "奖励: 解锁第一个基础职业，获得生锈武器，少量铜盾与生存物资，开启王国主线。";\r\n' +
    '                }\r\n' +
    '            }';
  if (html.includes(oldQuestBlock)) {
    html = html.replace(oldQuestBlock, newQuestBlock);
  } else if (html.includes(oldQuestBlock.replace(/\r\n/g, '\n'))) {
    html = html.replace(oldQuestBlock.replace(/\r\n/g, '\n'), newQuestBlock.replace(/\r\n/g, '\n'));
  } else {
    throw new Error('[phase6] Failed to locate Prologue currentQuest block in 开局.html');
  }

  // Sync stat.主角.任务 to chosen chapter inside submitCC before saving MVU
  if (!html.includes('mvuData.stat_data = stat;')) {
    throw new Error('[phase6] Failed to locate mvuData.stat_data = stat in 开局.html');
  }
  html = html.replace(
    'mvuData.stat_data = stat;',
    'if (window.__ISERIA_OPENING40__ && window.__ISERIA_OPENING40__.syncChapterToStat) { window.__ISERIA_OPENING40__.syncChapterToStat(stat, includeQuest); }\n                      mvuData.stat_data = stat;'
  );

  // Replace hardcoded "当前主线为序章。" in system instruction header
  const oldSysHeader = '(includeQuest ? "当前主线为序章。" : "")';
  if (!html.includes(oldSysHeader)) {
    throw new Error('[phase6] Failed to locate hardcoded prologue header in 开局.html');
  }
  html = html.replace(
    oldSysHeader,
    '(includeQuest ? ("当前主线为" + ((window.__ISERIA_OPENING40__ && window.__ISERIA_OPENING40__.getSelectedChapterLabel) ? window.__ISERIA_OPENING40__.getSelectedChapterLabel() : "序章") + "。") : "")'
  );

  // Route #include-quest change through opening_40_patch.js to prevent concurrent double worldbook writes
  const oldQuestBind = "$('#include-quest').on('change', function () { toggleMainQuestEntry(this.checked); });";
  if (!html.includes(oldQuestBind)) {
    throw new Error('[phase6] Failed to locate #include-quest change binding in 开局.html');
  }
  html = html.replace(
    oldQuestBind,
    "$('#include-quest').on('change', function () { if (window.__ISERIA_OPENING40__ && window.__ISERIA_OPENING40__.onIncludeQuestToggle) { window.__ISERIA_OPENING40__.onIncludeQuestToggle(this.checked); } else { toggleMainQuestEntry(this.checked); } });"
  );

  // Sync applyMainQuestPreset with 4.0 23-chapter picker UI so #v4-open-ch-sel stays aligned with #include-quest
  const oldPresetToggle = "    if (questCheck) questCheck.checked = true;\r\n    if (typeof toggleMainQuestEntry === 'function') toggleMainQuestEntry(true);";
  const newPresetToggle = "    if (questCheck) questCheck.checked = true;\r\n    if (window.__ISERIA_OPENING40__ && window.__ISERIA_OPENING40__.onIncludeQuestToggle) { window.__ISERIA_OPENING40__.onIncludeQuestToggle(true); } else if (typeof toggleMainQuestEntry === 'function') { toggleMainQuestEntry(true); }";
  if (html.includes(oldPresetToggle)) {
    html = html.replace(oldPresetToggle, newPresetToggle);
  } else if (html.includes(oldPresetToggle.replace(/\r\n/g, '\n'))) {
    html = html.replace(oldPresetToggle.replace(/\r\n/g, '\n'), newPresetToggle.replace(/\r\n/g, '\n'));
  }

  // Guard init-time toggleMainQuestEntry so default unchecked checkbox does NOT clobber an already-enabled main story
  const oldInitToggle = "toggleMainQuestEntry(document.getElementById('include-quest').checked);";
  if (!html.includes(oldInitToggle)) {
    throw new Error('[phase6] Failed to locate init toggleMainQuestEntry call in 开局.html');
  }
  html = html.replace(
    oldInitToggle,
    "if (document.getElementById('include-quest') && document.getElementById('include-quest').checked) { toggleMainQuestEntry(true); }"
  );

  // 2. Inject opening_40_patch.js cleanly before </body>
  const patchPath = path.join(ctx.V4_SRC_DIR, 'panels', 'opening_40_patch.js');
  execFileSync(process.execPath, ['--check', patchPath], { stdio: 'pipe' });
  const patchCode = fs.readFileSync(patchPath, 'utf8');
  const injectBlock = `\n<script id="iseria-v4-opening-patch">\n${patchCode}\n</script>\n`;
  if (/<\/body>/i.test(html)) {
    html = html.replace(/<\/body>/i, () => injectBlock + '</body>');
  } else {
    html += injectBlock;
  }

  const outDist = path.join(ctx.V4_DIST_DIR, 'panels', 'opening_40.html');
  fs.mkdirSync(path.dirname(outDist), { recursive: true });
  fs.writeFileSync(outDist, html, 'utf8');
  return { bytes: Buffer.byteLength(html, 'utf8') };
}

export async function applyTransform(card, ctx) {
  // 1. Build opening_40.html
  const openInfo = buildOpening40(ctx);

  // 2. Point 4.0 card 开局 regex -> v4/panels/opening_40.html
  const regexes = card.data.extensions.regex_scripts || [];
  const openingRe = regexes.find((r) => r.scriptName === '开局');
  if (openingRe && openingRe.replaceString) {
    openingRe.replaceString = openingRe.replaceString
      .replace(/@main\/%E5%BC%80%E5%B1%80\.html/gi, '@main/v4/panels/opening_40.html')
      .replace(/\/main\/%E5%BC%80%E5%B1%80\.html/gi, '/main/v4/panels/opening_40.html')
      .replace(/@main\/开局\.html/gi, '@main/v4/panels/opening_40.html');
  }

  // 3. Copy & register iseria-codex-audio.js
  const codexSrc = path.join(ctx.V4_SRC_DIR, 'scripts', 'iseria-codex-audio.js');
  const codexDist = path.join(ctx.V4_DIST_DIR, 'scripts', 'iseria-codex-audio.js');
  fs.mkdirSync(path.dirname(codexDist), { recursive: true });
  fs.copyFileSync(codexSrc, codexDist);
  execFileSync(process.execPath, ['--check', codexDist], { stdio: 'pipe' });

  const scripts = card.data.extensions.tavern_helper.scripts || [];
  const CODEX_ID = '40000000-0000-4000-8000-000000000004';
  const codexEntry = {
    name: '随身典籍与音景',
    id: CODEX_ID,
    enabled: true,
    content: ctx.makeV4RemoteLoader({
      label: '随身典籍与音景',
      relPath: 'v4/scripts/iseria-codex-audio.js',
      cacheKey: 'iseria_v40_codex_audio',
      waitForCore: true,
    }),
    info: 'Iseria 4.0 七大独立图鉴（神明/英灵/势力/种族/迷宫BOSS/世界体系/人物志）与场景自适应氛围音景',
    button: { enabled: false, buttons: [] },
    data: {},
  };
  const cIdx = scripts.findIndex((s) => s.id === CODEX_ID || s.name === '随身典籍与音景');
  if (cIdx >= 0) scripts[cIdx] = { ...scripts[cIdx], ...codexEntry };
  else scripts.splice(4, 0, codexEntry);

  console.log(`[phase6_opening_codex_audio] Built opening_40.html (${openInfo.bytes}B) & registered 7-tab Codex + Ambient Audio`);
}
