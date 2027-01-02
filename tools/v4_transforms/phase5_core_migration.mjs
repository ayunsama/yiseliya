/**
 * Phase 5 Transform — Full Legacy Core Migration onto IseriaCore 4.0 + DLC/Main-Story Controller Registration
 * 1. 将 7 个核心老脚本（自动升级 / 叙事减负 / 职业特性注入 / 动态势力 / 紧张度 / 世界状态 / 产业结算）
 *    系统迁移为依赖 IseriaCore 单一规则注册表、Core.env.isNonRp、Core.mvu 与 Core.bus 的 4.0 托管脚本
 *    输出至 v4_build/scripts/*.js（零触碰 3.9 原文件），并将 4.0 卡内 3 个巨型内嵌脚本改为轻薄远端加载器（立减 ~165KB 卡体积）
 * 2. 注册 Step 1 的「DLC与主线控制台」(v4/scripts/iseria-dlc-chapter-ctrl.js) 到 4.0 角色卡
 * 3. 顺手规范化卡内世界书 第十六章~第二十二章 的异常 constant 标志（改为 false，杜绝未启用误常驻）
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const CORE_PREAMBLE = `/* IseriaCore 4.0 Dynamic Bridge */
function __getV4Core() {
  try {
    const w = (typeof window !== 'undefined' && window) || globalThis;
    return (w && w.parent && w.parent.window && w.parent.window.__ISERIA_CORE__) || (w && w.__ISERIA_CORE__) || null;
  } catch (_e) { return null; }
}
`;

function injectAfterStrict(src, snippet) {
  if (/['"]use strict['"];/.test(src)) {
    return src.replace(/(['"]use strict['"];)/, `$1\n${snippet}`);
  }
  return `${snippet}\n${src}`;
}

function migrateLevelUp(src) {
  let out = injectAfterStrict(src, CORE_PREAMBLE);
  out = out.replace(
    'function getAbilityModifier(v) {',
    'function getAbilityModifier(v) {\n    const _c = __getV4Core(); if (_c && _c.rules) return _c.rules.getAbilityModifier(v);'
  );
  out = out.replace(
    'function calcRequiredExp(level) {',
    'function calcRequiredExp(level) {\n    const _c = __getV4Core(); if (_c && _c.rules) return _c.rules.calcRequiredExp(level);'
  );
  out = out.replace(
    'function getRankByLevel(level) {',
    'function getRankByLevel(level) {\n    const _c = __getV4Core(); if (_c && _c.rules) return _c.rules.getRankByLevel(level);'
  );
  out = out.replace(
    'const 职业每级成长 = {',
    'const 职业每级成长 = (__getV4Core() && __getV4Core().registry && __getV4Core().registry.jobGrowth) || {'
  );
  out = out.replace(
    'const RANK_LEVELS = [',
    'const RANK_LEVELS = (__getV4Core() && __getV4Core().registry && __getV4Core().registry.ranks) || ['
  );
  return out;
}

function migrateNarrativeOffload(src) {
  let out = injectAfterStrict(src, CORE_PREAMBLE);
  out = out.replace(
    'function canonicalStatKey(rawKey) {',
    'function canonicalStatKey(rawKey) {\n    const _c = __getV4Core(); if (_c && _c.rules) { const _ck = _c.rules.canonicalStatKey(rawKey); if (_ck) return _ck; }'
  );
  out = out.replace(
    'function readActorAttr(actor, statKey) {',
    'function readActorAttr(actor, statKey) {\n    const _c = __getV4Core(); if (_c && _c.rules) { const _r = _c.rules.readActorAttr(actor, statKey); if (_r && _r.found) return { key: _r.key, val: _r.value, found: true }; }'
  );
  out = out.replace(
    'function isNonRpFlagActive() {',
    'function isNonRpFlagActive() {\n    const _c = __getV4Core(); if (_c && _c.env && _c.env.isNonRp()) return true;'
  );
  return out;
}

function migrateJobTraits(src) {
  let out = injectAfterStrict(src, CORE_PREAMBLE);
  out = out.replace(
    'function resolveJobKey(name) {',
    'function resolveJobKey(name) {\n    const _c = __getV4Core(); if (_c && _c.rules) { const _k = _c.rules.resolveJobTraitKey(name); if (_k && LIB[_k]) return _k; }'
  );
  return out;
}

function migrateDynamicFactions(src) {
  let out = injectAfterStrict(src, CORE_PREAMBLE);
  out = out.replace(
    'const COUNTRIES = [',
    'const COUNTRIES = (__getV4Core() && __getV4Core().registry && __getV4Core().registry.countries) || ['
  );
  out = out.replace(
    'function matchCountry(locationText) {',
    'function matchCountry(locationText) {\n    const _c = __getV4Core(); if (_c && _c.rules) return _c.rules.matchCountry(locationText);'
  );
  out = out.replace(
    'function getLocationTextSync(statDataOverride) {',
    'function getLocationTextSync(statDataOverride) {\n    const _c = __getV4Core(); if (!statDataOverride && _c && _c.mvu) { const _mr = _c.mvu.read({ preferLatest: true, walkBack: true, allowChatFallback: true }); if (_mr && _mr.statData) statDataOverride = _mr.statData; }'
  );
  return out;
}

function migrateTension(src) {
  let out = injectAfterStrict(src, CORE_PREAMBLE);
  out = out.replace(
    'function isNonRpFlagActive() {',
    'function isNonRpFlagActive() {\n    const _c = __getV4Core(); if (_c && _c.env && _c.env.isNonRp()) return true;'
  );
  out = out.replace(
    'function readStatData() {',
    'function readStatData() {\n    const _c = __getV4Core(); if (_c && _c.mvu) { const _mr = _c.mvu.read({ preferLatest: true, walkBack: true, allowChatFallback: true }); if (_mr && _mr.statData) return _mr.statData; }'
  );
  return out;
}

function migrateWorldState(src) {
  let out = injectAfterStrict(src, CORE_PREAMBLE);
  out = out.replace(
    /function\s+handleWorldState\s*\(/,
    'function handleWorldState('
  );
  out = out.replace(
    'if (isProcessing) return;',
    'const _cWs = __getV4Core(); if (isProcessing || (_cWs && _cWs.env && _cWs.env.isNonRp())) return;'
  );
  return out;
}

function migrateIndustrySettle(src) {
  let out = injectAfterStrict(src, CORE_PREAMBLE);
  out = out.replace(
    'eventOn(Mvu.events.VARIABLE_UPDATE_ENDED, handleUpdate);',
    'eventOn(Mvu.events.VARIABLE_UPDATE_ENDED, (...args) => { const _c = __getV4Core(); if (_c && _c.env && _c.env.isNonRp()) return; return handleUpdate(...args); });'
  );
  out = out.replace(
    'eventOn(Mvu.events.VARIABLE_UPDATE_ENDED, handleBookkeeping);',
    'eventOn(Mvu.events.VARIABLE_UPDATE_ENDED, (...args) => { const _c = __getV4Core(); if (_c && _c.env && _c.env.isNonRp()) return; return handleBookkeeping(...args); });'
  );
  return out;
}

export async function applyTransform(card, ctx) {
  const legacyDir = path.join(ctx.ISERIA_UI_ROOT, 'scripts');
  const outScriptsDir = path.join(ctx.V4_DIST_DIR, 'scripts');
  fs.mkdirSync(outScriptsDir, { recursive: true });

  const migrations = [
    { cardName: '自动升级脚本', srcFile: '自动升级脚本.js', slug: 'levelup.js', cacheKey: 'iseria_v40_levelup', fn: migrateLevelUp },
    { cardName: '叙事减负自动化脚本', srcFile: '叙事减负自动化脚本.js', slug: 'narrative-offload.js', cacheKey: 'iseria_v40_narrative_offload', fn: migrateNarrativeOffload },
    { cardName: '职业特性注入器', srcFile: '职业特性注入器.js', slug: 'job-traits.js', cacheKey: 'iseria_v40_job_traits', fn: migrateJobTraits },
    { cardName: '动态势力控制器', srcFile: '动态势力控制器.js', slug: 'dynamic-factions.js', cacheKey: 'iseria_v40_dynamic_factions', fn: migrateDynamicFactions },
    { cardName: '紧张度', srcFile: '紧张度.js', slug: 'tension.js', cacheKey: 'iseria_v40_tension', fn: migrateTension },
    { cardName: '世界状态', srcFile: '世界状态.js', slug: 'world-state.js', cacheKey: 'iseria_v40_world_state', fn: migrateWorldState },
    { cardName: '产业结算脚本', srcFile: '产业结算脚本.js', slug: 'industry-settle.js', cacheKey: 'iseria_v40_industry_settle', fn: migrateIndustrySettle },
  ];

  const scripts = card.data.extensions.tavern_helper.scripts || [];
  let migratedCount = 0;

  for (const m of migrations) {
    const srcPath = path.join(legacyDir, m.srcFile);
    if (!fs.existsSync(srcPath)) {
      throw new Error('[phase5_core_migration] Missing legacy script: ' + srcPath);
    }
    const raw = fs.readFileSync(srcPath, 'utf8');
    const migrated = m.fn(raw);
    const outPath = path.join(outScriptsDir, m.slug);
    fs.writeFileSync(outPath, migrated, 'utf8');
    execFileSync(process.execPath, ['--check', outPath], { stdio: 'pipe' });

    const entry = scripts.find((s) => s.name === m.cardName);
    if (entry) {
      entry.content = ctx.makeV4RemoteLoader({
        label: m.cardName + ' (4.0)',
        relPath: 'v4/scripts/' + m.slug,
        cacheKey: m.cacheKey,
        waitForCore: true,
      });
      migratedCount++;
    }
  }

  // Register DLC & 23-Chapter Main Story Control Center
  const dlcSrc = path.join(ctx.V4_SRC_DIR, 'scripts', 'iseria-dlc-chapter-ctrl.js');
  const dlcDist = path.join(outScriptsDir, 'iseria-dlc-chapter-ctrl.js');
  fs.copyFileSync(dlcSrc, dlcDist);
  execFileSync(process.execPath, ['--check', dlcDist], { stdio: 'pipe' });

  const DLC_SCRIPT_ID = '40000000-0000-4000-8000-000000000003';
  const dlcLoader = ctx.makeV4RemoteLoader({
    label: 'DLC与主线控制台',
    relPath: 'v4/scripts/iseria-dlc-chapter-ctrl.js',
    cacheKey: 'iseria_v40_dlc_ctrl',
    waitForCore: true,
  });
  const dlcEntry = {
    name: 'DLC与主线控制台',
    id: DLC_SCRIPT_ID,
    enabled: true,
    content: dlcLoader,
    info: 'Iseria 4.0 DLC（5大扩展+2同人客串）与 23 章主线单章精准控制中心',
    button: { enabled: false, buttons: [] },
    data: {},
  };
  const dlcIdx = scripts.findIndex((s) => s.id === DLC_SCRIPT_ID || s.name === 'DLC与主线控制台');
  if (dlcIdx >= 0) scripts[dlcIdx] = { ...scripts[dlcIdx], ...dlcEntry };
  else scripts.splice(3, 0, dlcEntry);

  // Normalize abnormal constant=true on disabled main chapters 16..22 (ids 313..319) AND default-disable 880 Prequel entries
  // so fresh 1497 saves are never hijacked by status_bar_40.html prequel auto-detection or leaked into Codex
  const PREQUEL_EXTRA_GODS = new Set([
    '神明/丰收与四季之神·奥雷利亚',
    '神明/城垣与工匠之神·阿基洛斯',
    '神明/界碑与契约之神·特米利昂',
    '神明/星晷与航路之神·阿斯特蕾娅',
  ]);
  const wbEntries = card.data?.character_book?.entries || [];
  let fixedChapterConst = 0;
  let disabledPrequel = 0;
  for (const e of wbEntries) {
    const c = String(e.comment || '').trim();
    if (/^当前主线·第(十六|十七|十八|十九|二十|二十一|二十二)章$/.test(c) && e.constant === true) {
      e.constant = false;
      fixedChapterConst++;
    }
    if ((/^\[DLC\]前传\/|^角色\/前传·/.test(c) || PREQUEL_EXTRA_GODS.has(c)) && e.enabled !== false) {
      e.enabled = false;
      disabledPrequel++;
    }
  }

  console.log(
    `[phase5_core_migration] Migrated ${migratedCount}/7 legacy scripts onto IseriaCore 4.0, registered DLC controller, normalized ${fixedChapterConst} late main-chapter flags, default-disabled ${disabledPrequel} 880 prequel entries`
  );
}
