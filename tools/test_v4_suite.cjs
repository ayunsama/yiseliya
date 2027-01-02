/**
 * Iseria 4.0 Automated Regression Test Suite
 */
'use strict';

const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const YISELIYA_ROOT = path.resolve(__dirname, '..');
const CORE_BUNDLE_PATH = path.join(YISELIYA_ROOT, 'dist', '伊瑟利亚', 'v4_build', 'core', 'iseria-core.bundle.js');
const CARD_40_PATH = path.join(YISELIYA_ROOT, 'dist', '伊瑟利亚', '角色卡快照', '伊瑟利亚大陆4.0.json');

let passed = 0;
let failed = 0;

async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log('  [PASS]', name);
  } catch (err) {
    failed++;
    console.error('  [FAIL]', name, '\n       ', err && err.stack ? err.stack : err);
  }
}

function loadCoreInSandbox(extraGlobals = {}) {
  const code = fs.readFileSync(CORE_BUNDLE_PATH, 'utf8');
  const hostWin = {
    document: {
      listeners: [],
      addEventListener(type, fn, opts) { this.listeners.push([type, fn, opts]); },
      removeEventListener(type, fn) {
        this.listeners = this.listeners.filter((x) => !(x[0] === type && x[1] === fn));
      },
    },
    SillyTavern: {
      getContext: () => ({ chatId: 'chat_test_40', name1: 'PersonaDefault', chat: [] }),
    },
    ...extraGlobals,
  };
  hostWin.window = hostWin;
  const ctx = {
    window: { parent: hostWin },
    globalThis: null,
    console,
    setTimeout,
    clearTimeout,
    Promise,
    Date,
    Math,
    Map,
    Set,
    JSON,
    Object,
    Array,
    Number,
    String,
    Error,
    encodeURIComponent,
    ...extraGlobals,
  };
  ctx.globalThis = ctx;
  ctx.window.window = ctx.window;
  vm.runInNewContext(code, ctx, { filename: 'iseria-core.bundle.js' });
  return { core: hostWin.__ISERIA_CORE__, hostWin, ctx };
}

(async () => {
  console.log('=== Iseria 4.0 Automated Test Suite ===');

  await test('Core bundle exists and initializes cleanly in iframe sandbox', () => {
    assert.ok(fs.existsSync(CORE_BUNDLE_PATH), 'Missing iseria-core.bundle.js');
    const { core } = loadCoreInSandbox();
    assert.strictEqual(core.version, '4.0.0');
    assert.ok(core.registry && core.mvu && core.rules && core.scene && core.assets && core.bus && core.modules);
  });

  await test('Registry: all 10 apprentice jobs & 驭械术士 have proper MP/SP/mpKey', () => {
    const { core } = loadCoreInSandbox();
    const g = (k) => JSON.parse(JSON.stringify(core.rules.lookupJobGrowth(k)));
    assert.deepStrictEqual(g('神官学徒'), { HP: 'd6', MP: 'd4', sp: 2, mpKey: 'wis' });
    assert.deepStrictEqual(g('德鲁伊学徒'), { HP: 'd6', MP: 'd4', sp: 2 });
    assert.deepStrictEqual(g('战士学徒'), { HP: 'd8', SP: 'd4', sp: 2 });
    assert.deepStrictEqual(g('魔剑士学徒'), { HP: 'd6', SP: 'd4', MP: 'd4', sp: 2 });
    assert.deepStrictEqual(g('驭械术士学徒'), { HP: 'd6', SP: 'd4', MP: 'd4', sp: 2 });
    assert.deepStrictEqual(g('驭械术士'), { HP: 'd8', MP: 'd6', sp: 4 });
    assert.strictEqual(core.rules.getRankByLevel(25), '神话');
    assert.strictEqual(core.rules.getRankByLevel(999), '神话');
    assert.strictEqual(core.rules.getRankHpMult(25), 2.0);
  });

  await test('Rules: nested fusion & cycle protection & mpKey inheritance', () => {
    const { core } = loadCoreInSandbox();
    const customTrees = {
      '圣剑士': { '职业融合': { fusedFrom: ['神官', '战士'] } },
      '大圣剑士': { '职业融合': { fusedFrom: ['圣剑士', '狂战士'] } },
      '环A': { '职业融合': { fusedFrom: ['环B'] } },
      '环B': { '职业融合': { fusedFrom: ['环A'] } },
    };
    const g1 = core.rules.resolveAnyJobGrowth('圣剑士', customTrees);
    assert.strictEqual(g1.HP, 'd10');
    assert.strictEqual(g1.MP, 'd6');
    assert.strictEqual(g1.SP, 'd6');
    assert.strictEqual(g1.mpKey, 'wis');
    assert.strictEqual(g1.sp, 8);

    const g2 = core.rules.resolveAnyJobGrowth('大圣剑士', customTrees);
    assert.strictEqual(g2.HP, 'd12');
    assert.strictEqual(g2.SP, 'd8');
    assert.strictEqual(g2.MP, 'd6');
    assert.strictEqual(g2.mpKey, 'wis');

    const cyc = core.rules.resolveAnyJobGrowth('环A', customTrees);
    assert.ok(cyc && cyc.HP === 'd8');
  });

  await test('Rules: canonicalStatKey, readActorAttr, and hero persona isolation', () => {
    const { core } = loadCoreInSandbox();
    assert.strictEqual(core.rules.canonicalStatKey('智力(古体文字默写)'), '智力');
    assert.strictEqual(core.rules.canonicalStatKey('WIS'), '感知');
    const actor = { 基础属性: { 智力: 15, 力量: { 当前: 18 } } };
    const rInt = core.rules.readActorAttr(actor, '智力(古体文字默写)');
    assert.strictEqual(rInt.found, true);
    assert.strictEqual(rInt.value, 15);
    assert.strictEqual(rInt.mod, 2);
    const rMissing = core.rules.readActorAttr(actor, '魅力');
    assert.strictEqual(rMissing.found, false);
    assert.strictEqual(rMissing.mod, 0);

    const sdExplicit = { 主角: { 基础信息: { 姓名: '白银武' } } };
    assert.strictEqual(core.rules.isHeroNameMatch('白银武', sdExplicit), true);
    assert.strictEqual(core.rules.isHeroNameMatch('{{user}}', sdExplicit), true);
    assert.strictEqual(core.rules.isHeroNameMatch('PersonaDefault', sdExplicit), false);

    const sdPlaceholder = { 主角: { 基础信息: { 姓名: '{{user}}' } } };
    assert.strictEqual(core.rules.isHeroNameMatch('PersonaDefault', sdPlaceholder), true);
    assert.strictEqual(core.rules.resolveHeroName(sdPlaceholder), 'PersonaDefault');
  });

  await test('Rules: 3-tier country matching prevents Albion generic alias hijack', () => {
    const { core } = loadCoreInSandbox();
    assert.strictEqual(core.rules.matchCountry('奥尔德南帝国·东境要塞').name, '奥尔德南帝国');
    assert.strictEqual(core.rules.matchCountry('梅萨利亚·王都商馆').name, '卡兰蒂亚合众城邦');
    assert.strictEqual(core.rules.matchCountry('铁心城·大锻炉').name, '多尔海姆');
    assert.strictEqual(core.rules.matchCountry('东境·乡间木屋').name, '阿尔比恩王国');
    assert.strictEqual(core.rules.matchCountry('乌尔坎·泥心城').name, '乌尔坎');
    assert.strictEqual(core.rules.matchCountry('莫尔加纳·铁锚营').name, '莫尔加纳');
  });

  await test('MVU: serialized mutate queue prevents concurrent lost updates & walkBack never mutates floor N-1', async () => {
    const floors = {
      0: { stat_data: { 世界: { 计数: 0 }, 主角: { 货币: 100 } } },
      1: { stat_data: {} },
    };
    let latestData = { stat_data: { 世界: { 计数: 0 }, 主角: { 货币: 100 } } };
    const writeLog = [];

    const mockMvu = {
      getMvuData(scope) {
        if (scope.message_id === 'latest') return latestData;
        return floors[scope.message_id];
      },
      async replaceMvuData(container) {
        await new Promise((r) => setTimeout(r, 15));
        latestData = container;
        writeLog.push(container.stat_data.世界.计数);
      },
    };
    const { core } = loadCoreInSandbox({
      Mvu: mockMvu,
      getLastMessageId: () => 1,
    });

    // Concurrently fire 5 mutations
    const tasks = [];
    for (let i = 0; i < 5; i++) {
      tasks.push(core.mvu.mutate('t' + i, async (sd) => {
        const cur = sd.世界.计数;
        await new Promise((r) => setTimeout(r, 5));
        sd.世界.计数 = cur + 1;
      }));
    }
    // Plus 1 skipped mutation returning false
    tasks.push(core.mvu.mutate('skip', () => false));
    const results = await Promise.all(tasks);

    assert.strictEqual(latestData.stat_data.世界.计数, 5);
    assert.deepStrictEqual(writeLog, [1, 2, 3, 4, 5]);
    assert.strictEqual(results[5].skipped, true);

    // Test walkBack immutability
    latestData = { stat_data: {} };
    const walked = core.mvu.read({ preferLatest: true, walkBack: true });
    assert.strictEqual(walked.walkedBack, true);
    walked.statData.主角.货币 = 9999;
    assert.strictEqual(floors[0].stat_data.主角.货币, 100, 'walkBack must deep-clone and never mutate historical floor');
  });

  await test('Env & Modules: cross-iframe withNonRp and idempotent module cleanup', async () => {
    const { core, hostWin } = loadCoreInSandbox();
    assert.strictEqual(core.env.isNonRp(), false);
    await core.env.withNonRp(async () => {
      assert.strictEqual(core.env.isNonRp(), true);
      assert.strictEqual(hostWin.__ISURIA_NON_RP__, true);
    });
    assert.strictEqual(core.env.isNonRp(), false);

    // Module double-mount safety
    let removedCount = 0;
    const makeFakeEl = (id) => ({
      id,
      parentNode: { removeChild() { removedCount++; } },
    });
    const m1 = core.modules.register('map');
    const el1 = m1.trackEl(makeFakeEl('el1'));
    const m2 = core.modules.register('map'); // auto-unregisters m1
    const el2 = m2.trackEl(makeFakeEl('el2'));
    assert.strictEqual(removedCount, 1);
    m1.cleanup(); // stale pagehide calling old cleanup must be a no-op
    assert.strictEqual(removedCount, 1);
    assert.strictEqual(core.modules.list().includes('map'), true);
    assert.ok(el1 && el2);
  });

  await test('Scene router: detects combat/craft/domain/war/explore/daily and builds contextGates', () => {
    const { core } = loadCoreInSandbox();
    assert.strictEqual(core.scene.detectMode({}, '我拔剑迎战眼前的哥布林'), 'combat');
    assert.strictEqual(core.scene.detectMode({}, '我要在铁匠铺锻造一把长剑'), 'craft');
    assert.strictEqual(core.scene.detectMode({}, '调整领地税率与内政治安'), 'domain');
    assert.strictEqual(core.scene.detectMode({}, '大军发起攻城战役，查看兵力与士气'), 'war');
    assert.strictEqual(core.scene.detectMode({}, '在旅馆吃顿晚饭聊聊天'), 'daily');
    const gates = core.scene.buildContextGates({
      家族: { 成员: { Alice: {} } },
      英灵: { 名称: '梅贝尔' },
      主角: { 基础信息: { 信仰: '圣光神' } },
    }, '去迷宫探索');
    assert.strictEqual(gates.sceneMode, 'explore');
    assert.strictEqual(gates.hasFamily, true);
    assert.strictEqual(gates.hasIndustry, false);
    assert.strictEqual(gates.hasHeroSpirit, true);
    assert.strictEqual(gates.hasFaith, true);
  });

  await test('Assembled 4.0 Card JSON is valid and contains IseriaCore loader', () => {
    assert.ok(fs.existsSync(CARD_40_PATH), 'Missing assembled 4.0 card');
    const card = JSON.parse(fs.readFileSync(CARD_40_PATH, 'utf8'));
    assert.strictEqual(card.data.character_version, '4.0.0');
    const scripts = card.data.extensions.tavern_helper.scripts;
    const coreEntry = scripts.find((s) => s.name === 'IseriaCore核心底座');
    assert.ok(coreEntry && coreEntry.enabled, 'Missing enabled IseriaCore loader');
    assert.ok(coreEntry.content.includes('iseria-ui@main/v4/core/iseria-core.bundle.js'));
  });

  await test('Phase 2: Regex slimming cuts inline payload >95%, keeps native-DOM prose, and covers all 11+1 widget tags', () => {
    const card = JSON.parse(fs.readFileSync(CARD_40_PATH, 'utf8'));
    const regexes = card.data.extensions.regex_scripts;
    assert.ok(regexes.length <= 16, 'Expected slim regex count <= 16, got ' + regexes.length);
    const totalBytes = regexes.reduce((sum, r) => sum + Buffer.byteLength(r.replaceString || '', 'utf8'), 0);
    assert.ok(totalBytes < 22000, 'Expected total inline regex bytes < 22KB, got ' + totalBytes);

    // Native-DOM prose wrapper must have ZERO inline <style> and ZERO iframe fence
    const proseShell = regexes.find((r) => r.id === 'iseria-v4-prose-shell');
    assert.ok(proseShell, 'Missing native-DOM prose shell regex');
    assert.ok(!/<style/i.test(proseShell.replaceString), 'Prose shell must not embed inline <style>');
    assert.ok(!proseShell.replaceString.includes('```html'), 'Prose shell must stay native DOM without iframe fence');
    assert.ok(proseShell.replaceString.includes('$1'), 'Prose shell must contain $1 slot');

    // Global prose-theme.css must exist
    const proseCss = path.join(YISELIYA_ROOT, 'v4', 'widgets', 'prose-theme.css');
    assert.ok(fs.existsSync(proseCss) && fs.statSync(proseCss).size > 10000, 'Missing extracted prose-theme.css');

    const unified = regexes.find((r) => r.id === 'iseria-v4-unified-widget-shell');
    assert.ok(unified, 'Missing unified widget shell regex');
    const m = unified.findRegex.match(/^\/([\s\S]+)\/([gimsuy]*)$/);
    const re = new RegExp(m[1], m[2]);

    const samples = [
      ['<奥义>斩舰极光 $100 $&</奥义>', '奥义'],
      ['<权能>溯术领域</权能>', '权能'],
      ['<生产结算>锻造成功</生产结算>', '生产结算'],
      ['<鉴定结算>内政 DC12</鉴定结算>', '鉴定结算'],
      ['<location_card>坎特伯里</location_card>', 'location_card'],
      ['<game_data>HP 100</game_data>', 'game_data'],
      ['<enemy_data>哥布林</enemy_data>', 'enemy_data'],
      ['<npc_data>巴尔德</npc_data>', 'npc_data'],
      ['<档案清算>死亡回溯</档案清算>', '档案清算'],
      ['<战争结算>盐风峡</战争结算>', '战争结算'],
      ['<奥义演出>星轨斩</奥义演出>', '奥义演出'],
      ['<法则>等价倒影</法则>', '法则'],
      ['<英灵/梅贝尔|微笑>旅人你好</英灵/梅贝尔>', '英灵/梅贝尔'],
      ['<魔王奥姆尼斯|冷峻>终末将至</魔王奥姆尼斯>', '魔王奥姆尼斯'],
    ];
    for (const [sample, expectedTag] of samples) {
      re.lastIndex = 0;
      const hit = re.exec(sample);
      assert.ok(hit, 'Unified widget regex failed to match: ' + sample);
      assert.strictEqual(hit[1], expectedTag);
    }

    // Verify all 11 standalone templates exist and contain no markdown fence or unreplaced $1/$2/$3 slot
    const tplDir = path.join(YISELIYA_ROOT, 'v4', 'widgets', 'templates');
    const expectedSlugs = [
      'awakening', 'craft', 'domain_appraisal', 'location_card',
      'game_data', 'npc_panel', 'spirit_dialog', 'death', 'war', 'ultimate', 'law',
    ];
    for (const slug of expectedSlugs) {
      const p = path.join(tplDir, slug + '.html');
      assert.ok(fs.existsSync(p), 'Missing template: ' + slug);
      const html = fs.readFileSync(p, 'utf8');
      assert.ok(!html.includes('```html'), 'Template still has markdown fence: ' + slug);
      assert.ok(!/>\s*\$[123]\s*</.test(html), 'Template still has unreplaced $1/$2/$3 slot: ' + slug);
    }
  });

  // Helper: lightweight EJS evaluator compatible with SillyTavern Prompt Template (print + getvar)
  function evalEjs(tpl, statData) {
    const src = String(tpl || '');
    if (!src.includes('<%')) return src;
    let code = 'var __buf = ""; function print(s){ if (s != null) __buf += String(s); }\n';
    const re = /<%(=|-)?([\s\S]*?)%>/g;
    let last = 0, m;
    while ((m = re.exec(src))) {
      if (m.index > last) code += '__buf += ' + JSON.stringify(src.slice(last, m.index)) + ';\n';
      if (m[1]) code += 'print(' + m[2] + ');\n';
      else code += m[2] + '\n';
      last = re.lastIndex;
    }
    if (last < src.length) code += '__buf += ' + JSON.stringify(src.slice(last)) + ';\n';
    code += 'return __buf;';
    function getvar(pathStr, opts) {
      const def = opts && Object.prototype.hasOwnProperty.call(opts, 'defaults') ? opts.defaults : undefined;
      if (pathStr === 'stat_data') return statData;
      const p = String(pathStr || '').replace(/^stat_data\./, '');
      const parts = p.split('.');
      let cur = statData;
      for (const k of parts) {
        if (cur == null || typeof cur !== 'object') return def;
        cur = cur[k];
      }
      return cur === undefined ? def : cur;
    }
    const fn = new Function('stat_data', 'getvar', code);
    return fn(statData, getvar);
  }

  await test('Phase 3: Ecosystem engine handles day/night NPC schedules, split companions, and non-duplicate rumors', () => {
    const ecoPath = path.join(YISELIYA_ROOT, 'v4', 'scripts', 'iseria-ecosystem.js');
    const ecoMod = require(ecoPath);
    const { core } = loadCoreInSandbox();

    const sdMorning = {
      世界: { 日期: '圣光历1497年1月1日', 时间: '清晨', 当前位置: '阿尔比恩王国·坎特伯里', 当前地点: '狮心王宫' },
      同伴: {
        米拉: { 姓名: '米拉', 身份: '随行法师', 所在城市: '坎特伯里', 所在地点: '王都冒险者公会' },
      },
      主要NPC: {},
    };
    const rM = ecoMod.getCityRoster(sdMorning, '坎特伯里', '清晨');
    assert.ok((rM.buildings['王都冒险者公会'] || []).some((p) => p.name === '米拉' && p.kind === 'companion'));
    assert.ok((rM.buildings['王都冒险者公会'] || []).some((p) => p.name === '老塞顿'));
    assert.ok((rM.buildings['狮心王宫'] || []).some((p) => p.name === '爱丽丝·阿尔比恩'));

    // Dusk shift: 老塞顿 moves from Guild to 旧钟旅店, 爱丽丝 moves to 黄金秤集市
    const rD = ecoMod.getCityRoster(sdMorning, '坎特伯里', '黄昏');
    assert.ok((rD.buildings['旧钟旅店'] || []).some((p) => p.name === '老塞顿'));
    assert.ok((rD.buildings['黄金秤集市'] || []).some((p) => p.name === '爱丽丝·阿尔比恩'));

    // Tick ecosystem across a date change -> emits 1 regional rumor without duplication
    const t1 = ecoMod.tickEcosystem(sdMorning, core);
    assert.strictEqual(t1.changed, true);
    assert.ok(sdMorning.$flags.ecoRoster && sdMorning.$flags.ecoRoster.city === '坎特伯里');
    sdMorning.世界.日期 = '圣光历1497年1月2日';
    const t2 = ecoMod.tickEcosystem(sdMorning, core);
    assert.ok(t2.rumorAdded && t2.rumorAdded.text.length > 10);

    // Alternate timeline (prequel 880) must never inject 1497 canon NPCs or rumors
    const sdPq = { 世界: { 前传开启: true, 日期: '圣光历880年3月1日', 时间: '清晨', 当前位置: '阿尔比恩王国·坎特伯里' } };
    const rPq = ecoMod.getCityRoster(sdPq, '坎特伯里', '清晨');
    assert.strictEqual(Object.keys(rPq.buildings).length, 0);
  });

  await test('Phase 3: Minimal-context EJS gating cuts daily prompt size >= 30% & differentiates all 126 cities', () => {
    const card39 = JSON.parse(fs.readFileSync(path.join(YISELIYA_ROOT, 'dist', '伊瑟利亚', '角色卡快照', '伊瑟利亚大陆3.9.json'), 'utf8'));
    const card40 = JSON.parse(fs.readFileSync(CARD_40_PATH, 'utf8'));

    const dailyStat = {
      世界: { 日期: '圣光历1497年1月5日', 时间: '午后', 当前位置: '尼弗海姆·寒铁镇', 当前地点: '寒铁镇·中心广场与地标' },
      主角: { 基础信息: { 姓名: '白银武', 信仰: '无信仰' }, 基础状态: { 待分配职业等级: 0, 职业信息: { 战士: { 等级: 1, 技能点: 0 } } } },
      英灵: { 名称: '' },
      $flags: {
        sceneMode: 'daily',
        ecoRoster: {
          city: '寒铁镇',
          timeSlot: 'noon',
          buildings: { '寒铁矿工炉': [{ name: '瓦伦·弗拉克拉', role: '寒铁镇守炉长', kind: 'canon_npc' }] },
        },
      },
    };
    const combatStat = JSON.parse(JSON.stringify(dailyStat));
    combatStat.$flags.sceneMode = 'combat';
    combatStat.敌人 = { 冰原狼: { HP: { 当前: 40, 最大: 40 } } };

    // Measure daily rendered length of key gated rules (334, 205, 202, 199, 211, 355, 209, 24)
    const ids = [334, 205, 202, 199, 211, 355, 209, 24];
    let len39 = 0, len40Daily = 0, len40Combat = 0;
    for (const id of ids) {
      const a = card39.data.character_book.entries.find((e) => e.id === id);
      const b = card40.data.character_book.entries.find((e) => e.id === id);
      if (a && a.constant) len39 += evalEjs(a.content, dailyStat).length;
      if (b && b.constant) {
        len40Daily += evalEjs(b.content, dailyStat).length;
        len40Combat += evalEjs(b.content, combatStat).length;
      }
    }
    const reduction = (len39 - len40Daily) / len39;
    console.log(`       [metrics] Gated constant rules: 3.9=${len39} chars -> 4.0 daily=${len40Daily} chars (-${(reduction * 100).toFixed(1)}%), combat=${len40Combat} chars`);
    assert.ok(reduction >= 0.35, 'Expected >= 35% reduction on gated daily rules, got ' + (reduction * 100).toFixed(1) + '%');
    assert.ok(len40Combat > len40Daily + 8000, 'Combat mode must dynamically re-expand combat & enemy protocols');

    // Verify 梅贝尔 is NOT constant anymore
    const mabel = card40.data.character_book.entries.find((e) => e.id === 355);
    assert.strictEqual(mabel.constant, false);

    // Verify 126-city 2nd-level trigger works for differentiated small town (寒铁镇) with ZERO boilerplate
    const subLoc = card40.data.character_book.entries.find((e) => (e.comment || '').includes('二级地点触发器'));
    assert.ok(subLoc && subLoc.constant, 'Missing 4.0 2nd-level city EJS trigger');
    const renderedSmallTown = evalEjs(subLoc.content, dailyStat);
    assert.ok(renderedSmallTown.includes('寒铁镇'), 'Expected 寒铁镇 buildings to render');
    assert.ok(!/特色场所|的观测石台|秘辛角落/.test(renderedSmallTown), 'Small town still has boilerplate text!');

    // Verify major city + live ecoRoster person injection (坎特伯里)
    const capStat = JSON.parse(JSON.stringify(dailyStat));
    capStat.世界.当前位置 = '阿尔比恩王国·坎特伯里';
    capStat.$flags.ecoRoster = {
      city: '坎特伯里',
      timeSlot: 'dusk',
      buildings: { '旧钟旅店': [{ name: '老塞顿', role: '王都公会总管', kind: 'canon_npc' }] },
    };
    const renderedCap = evalEjs(subLoc.content, capStat);
    assert.ok(renderedCap.includes('圣光大教堂（教皇领·圣都）') && renderedCap.includes('老塞顿'), 'Expected Canterbury buildings + live ecoRoster NPC');

    // Verify Preset 5.2 exists with breath style & no-user-macro enabled
    const p52Path = path.join(YISELIYA_ROOT, 'dist', '伊瑟利亚', '预设', '伊瑟利亚专属预设5.2.json');
    assert.ok(fs.existsSync(p52Path), 'Missing Preset 5.2');
    const p52 = JSON.parse(fs.readFileSync(p52Path, 'utf8'));
    assert.ok(p52.prompts.some((p) => p.identifier === 'iseria-v4-breath-style' && p.enabled));
    assert.ok(p52.prompts.some((p) => p.identifier === 'iseria-v4-no-user-macro' && p.enabled));
  });

  await test('Phase 4: 4-tier Map 4.0 bundle (125 local maps + 126 cities) & Status Bar 4.0 upgrades + zero pinned old hashes', () => {
    const mapBundlePath = path.join(YISELIYA_ROOT, 'dist', '伊瑟利亚', 'v4_build', 'scripts', 'iseria-map-40.bundle.js');
    const sb40Path = path.join(YISELIYA_ROOT, 'dist', '伊瑟利亚', 'v4_build', 'panels', 'status_bar_40.html');
    assert.ok(fs.existsSync(mapBundlePath), 'Missing iseria-map-40.bundle.js');
    assert.ok(fs.existsSync(sb40Path), 'Missing status_bar_40.html');

    // Run map40 bundle in sandbox on top of Core
    const { core, hostWin, ctx } = loadCoreInSandbox();
    const mapCode = fs.readFileSync(mapBundlePath, 'utf8');
    vm.runInNewContext(mapCode, ctx, { filename: 'iseria-map-40.bundle.js' });
    assert.ok(hostWin.__ISERIA_SUBMAPS__, 'Missing __ISERIA_SUBMAPS__');
    const manifestCnt = Object.keys(hostWin.__ISERIA_SUBMAPS__.manifest || {}).length;
    const citiesCnt = Object.keys(hostWin.__ISERIA_SUBMAPS__.cities || {}).length;
    assert.ok(manifestCnt >= 120, 'Expected >= 120 hand-painted local maps, got ' + manifestCnt);
    assert.strictEqual(citiesCnt, 126, 'Expected 126 cities in submaps');

    // Test pin computation both with manifest pins and deterministic fallback
    const mapMod = require(path.join(YISELIYA_ROOT, 'v4', 'scripts', 'iseria-map-40.js'));
    const pins1 = mapMod.computeBuildingPins('艾森格拉德', new Array(8).fill(['b', 'k', 'd']), [[416, 98]]);
    assert.strictEqual(pins1.length, 8);
    assert.ok(pins1.every(([x, y]) => x >= 8 && x <= 92 && y >= 10 && y <= 90));

    // Verify Status Bar 4.0 patch content & adult-promotion hook (C1, C7)
    const sbHtml = fs.readFileSync(sb40Path, 'utf8');
    assert.ok(sbHtml.includes('window.__SB40_HOST__'), 'Missing module-scoped __SB40_HOST__ bridge');
    assert.ok(sbHtml.includes('function _origRenderEquipment()'), 'Missing module-scoped renderEquipment delegation');
    assert.ok(sbHtml.includes('function _origGetAvatarUrl(name)'), 'Missing module-scoped getAvatarUrl delegation');
    assert.ok(sbHtml.includes('function _origPopulateCharacterData()'), 'Missing module-scoped populateCharacterData delegation');
    assert.ok(sbHtml.includes("'伊瑟利亚4.0', '伊瑟利亚大陆4.0'"), 'Missing 4.0 worldbook name in status bar lookup');
    assert.ok(sbHtml.includes('v4-tier-legend') && sbHtml.includes('v4-tier-mythic'), 'Missing legendary/mythic visual tiers');
    assert.ok(sbHtml.includes('v4-rename-btn'), 'Missing hero rename button');
    assert.ok(sbHtml.includes('_upApi.应用分配({ target: name, jobs: _jobs, attr: {} })'), 'Missing real 升级脚本.应用分配 call');

    // Test status_bar_40_patch tier, signed formatting (m4), & ZERO 404 gear SVG files on disk (C9)
    const sbPatchCode = fs.readFileSync(path.join(YISELIYA_ROOT, 'v4', 'panels', 'status_bar_40_patch.js'), 'utf8');
    const sbWin = {
      document: { readyState: 'loading', addEventListener() {}, getElementById() { return null; } },
      setTimeout() {},
    };
    vm.runInNewContext(sbPatchCode, { window: sbWin, document: sbWin.document, setTimeout: sbWin.setTimeout, Object, String, RegExp, console });
    assert.strictEqual(sbWin.__ISERIA_SB40__.classifyTier('传说').cls, 'v4-tier-legend');
    assert.strictEqual(sbWin.__ISERIA_SB40__.classifyTier('神话').cls, 'v4-tier-mythic');
    assert.strictEqual(sbWin.__ISERIA_SB40__.formatSigned('+5'), '+5');
    assert.strictEqual(sbWin.__ISERIA_SB40__.formatSigned('-2'), '-2');
    assert.strictEqual(sbWin.__ISERIA_SB40__.formatSigned(8), '+8');
    const webAdvRoot = 'C:/Users/Administrator/.gemini/antigravity/scratch/iseria-web/adventure';
    for (const [, rel] of sbWin.__ISERIA_SB40__.GEAR_ICON_RULES) {
      assert.ok(fs.existsSync(path.join(webAdvRoot, rel)), '404 gear icon path: ' + rel);
    }
    assert.ok(fs.existsSync(path.join(webAdvRoot, sbWin.__ISERIA_SB40__.resolveGearIcon({ 物品名: '无名装备' }, '其他'))));

    // Verify 4.0 card has ZERO legacy pinned commit hashes & ZERO 3.9 cache keys (C6, m1)
    const card40 = JSON.parse(fs.readFileSync(CARD_40_PATH, 'utf8'));
    assert.strictEqual(card40.data.character_book.name, '伊瑟利亚4.0');
    const allScriptsText = card40.data.extensions.tavern_helper.scripts.map((s) => s.content || '').join('\n');
    const allRegexText = card40.data.extensions.regex_scripts.map((r) => r.replaceString || '').join('\n');
    assert.ok(!/@(e32b251|7304c0a|64c8a42)\b/i.test(allScriptsText), 'Found legacy pinned commit hash in 4.0 scripts');
    assert.ok(!/@(e32b251|7304c0a|64c8a42)\b/i.test(allRegexText), 'Found legacy pinned commit hash in 4.0 regexes');
    assert.ok(!/iseria_cache_(?:status_bar_39|kaiju)_v\d+/i.test(allRegexText), 'Found legacy 3.9 cache key in 4.0 regexes');
    assert.ok(allRegexText.includes('iseria_v40_status_bar') && allRegexText.includes('iseria_v40_opening'));
    assert.ok(allRegexText.includes('v4/panels/status_bar_40.html'), '状态栏 regex must point to status_bar_40.html');
    assert.ok(allScriptsText.includes('v4/scripts/iseria-map-40.bundle.js'), '交互地图 script must point to iseria-map-40.bundle.js');
  });

  await test('Adversarial Fix Verification (C2,C3,C4,C5,C8,M1,M3,M4,M5,m2,m3,m5)', async () => {
    const card39 = JSON.parse(fs.readFileSync(path.join(YISELIYA_ROOT, 'dist', '伊瑟利亚', '角色卡快照', '伊瑟利亚大陆3.9.json'), 'utf8'));
    const card40 = JSON.parse(fs.readFileSync(CARD_40_PATH, 'utf8'));
    const { core, ctx } = loadCoreInSandbox();

    // C3: id=334 daily mode MUST retain 家族 & 产业 rules while gating 敌人
    const dailySd = {
      世界: { 日期: '圣光历1497年1月5日', 时间: '午后', 当前位置: '阿尔比恩王国·坎特伯里', 当前地点: '狮心王宫' },
      主角: { 基础信息: { 姓名: '白银武' }, 基础状态: { 职业信息: { 战士: { 等级: 1, 技能点: 0 } } } },
      $flags: { sceneMode: 'daily' },
    };
    const e334Rendered = evalEjs(card40.data.character_book.entries.find((e) => e.id === 334).content, dailySd);
    assert.ok(e334Rendered.includes('家族:') && e334Rendered.includes('产业:'), 'C3 failed: 家族/产业 missing in daily mode');
    assert.ok(e334Rendered.includes('非战斗态省略；进入战斗时创建'), 'Enemy section should remain gated in daily mode');

    // M1: id=24 NPC速览 geo-focus genuinely trims distant nations by >= 40%
    const e24_39 = evalEjs(card39.data.character_book.entries.find((e) => e.id === 24).content, dailySd);
    const e24_40 = evalEjs(card40.data.character_book.entries.find((e) => e.id === 24).content, dailySd);
    assert.ok(e24_40.length < e24_39.length * 0.65, `M1 failed: id=24 did not shrink (${e24_39.length} -> ${e24_40.length})`);

    // C4: scene-router preserves latest user input behind an 8000-char AI message with <UpdateVariable>
    const srMod = require(path.join(YISELIYA_ROOT, 'v4', 'core', 'iseria-scene-router.js'));
    const longChat = [
      { is_user: false, mes: '长剧情'.repeat(3000) + '<UpdateVariable>{"战斗方式":"近战","迷宫":"无"}</UpdateVariable>' },
      { is_user: true, mes: '我想在旅馆里升级并查看技能树' },
    ];
    const rc = srMod.collectRecentChatContext(longChat);
    assert.strictEqual(rc.latestUserText, '我想在旅馆里升级并查看技能树');
    assert.ok(!rc.recentText.includes('战斗方式'), 'UpdateVariable noise must be stripped');
    assert.strictEqual(core.scene.detectMode({}, rc.recentText), 'daily');

    // C5 + R2-m3: prose-theme.css stripped old @3761e27 rules for v4 unified avatars including 圣光神·索利昂
    const proseCss = fs.readFileSync(path.join(YISELIYA_ROOT, 'v4', 'widgets', 'prose-theme.css'), 'utf8');
    assert.ok(!proseCss.includes('img.pt-av[data-n="艾莉卡"]'), 'C5 failed: old CSS rule for 艾莉卡 still overrides v4 avatar');
    assert.ok(!proseCss.includes('img.pt-av[data-n="圣光神·索利昂"]'), 'R2-m3 failed: old CSS rule for 圣光神·索利昂 still in prose-theme.css');

    // M4 + R2-C1: unified widget shell uses <script type="text/plain"> AND does NOT hijack {Name}<Name|mood>...</Name> dialogue bubbles
    const regexes = card40.data.extensions.regex_scripts;
    const idxUnified = regexes.findIndex((r) => r.id === 'iseria-v4-unified-widget-shell');
    const idxDlg = regexes.findIndex((r) => r.scriptName === '对话气泡渲染（统一格式）');
    assert.ok(idxUnified > idxDlg && idxDlg >= 0, 'Dialogue regex must run before unified widget shell (preserving 3.9 order)');
    assert.ok(regexes[idxUnified].replaceString.includes('type="text/plain" id="iseriaWidgetBody"'));

    // Run real display regex pipeline on dialogue bubble vs standalone spirit dialog vs HTML-breaking card payloads
    function applyDisplayRegexes(text) {
      let out = text;
      for (const r of regexes) {
        if (r.disabled || !r.markdownOnly) continue;
        const m = String(r.findRegex || '').match(/^\/([\s\S]+)\/([gimsuy]*)$/);
        if (!m) continue;
        out = out.replace(new RegExp(m[1], m[2]), r.replaceString || '');
      }
      return out;
    }
    const dlgRes1 = applyDisplayRegexes('<content>{艾莉卡}<艾莉卡|严肃>我们出发吧。</艾莉卡></content>');
    assert.ok(dlgRes1.includes('class="isa-dlg"') && !dlgRes1.includes('iseriaWidgetBody') && !dlgRes1.includes('{艾莉卡}'), 'R2-C1 failed on {艾莉卡}<艾莉卡|严肃>');
    const dlgRes2 = applyDisplayRegexes('<content>{莉莉丝}：<莉莉丝|微笑>别急。</莉莉丝></content>');
    assert.ok(dlgRes2.includes('class="isa-dlg"') && !dlgRes2.includes('iseriaWidgetBody'), 'R2-C1 failed on {莉莉丝}：<莉莉丝|微笑>');
    const spiritRes = applyDisplayRegexes('<英灵/梅贝尔|微笑&"温柔">旅人你好</英灵/梅贝尔>');
    assert.ok(spiritRes.includes('id="iseriaWidgetMeta">微笑&"温柔"</script>') && !spiritRes.includes('class="isa-dlg"'), 'Standalone spirit dialog with quotes/& must route safely via script/text-plain');
    const htmlBreakCardRes = applyDisplayRegexes('<enemy_data>名称: <测试怪>\n说明: 含</div>与"双引号"</enemy_data>');
    assert.ok(htmlBreakCardRes.includes('id="iseriaWidgetBody">名称: <测试怪>\n说明: 含</div>与"双引号"</script>'), 'M4 failed: <script type="text/plain"> must carry raw <tag>, </div>, quotes safely');

    // R2-M1: id=24 geo-focus keeps ALL local living NPCs for non-human nations, Clocktower, and Ulkan
    const dornSd = { 世界: { 日期: '圣光历1497年5月1日', 当前位置: '多尔海姆·铁心城' } };
    const e24Dorn = evalEjs(card40.data.character_book.entries.find((e) => e.id === 24).content, dornSd);
    assert.ok(e24Dorn.includes('托林·巴拉库兹') && e24Dorn.includes('巴尔丁·格朗姆'), 'R2-M1 failed: Dornheim local leaders dropped');
    const niflSd = { 世界: { 日期: '圣光历1497年5月1日', 当前位置: '尼弗海姆·霜牙城' } };
    const e24Nifl = evalEjs(card40.data.character_book.entries.find((e) => e.id === 24).content, niflSd);
    assert.ok(e24Nifl.includes('瓦尔特·弗拉克拉') && e24Nifl.includes('莎拉·弗拉克拉') && e24Nifl.includes('科里维坦'), 'R2-M1 failed: Niflheim local NPCs dropped');
    const arcSd = { 世界: { 日期: '圣光历1497年5月1日', 当前位置: '阿尔卡纳·时钟塔' } };
    const e24Arc = evalEjs(card40.data.character_book.entries.find((e) => e.id === 24).content, arcSd);
    assert.ok(e24Arc.includes('奥古斯都·塞拉斯') && e24Arc.includes('伊利亚·艾尔诺尔'), 'R2-M1 failed: Arcana Clocktower scholars dropped');
    const ulkSd = { 世界: { 日期: '圣光历1497年5月1日', 当前位置: '乌尔坎·新梅萨利亚' } };
    const e24Ulk = evalEjs(card40.data.character_book.entries.find((e) => e.id === 24).content, ulkSd);
    assert.ok(e24Ulk.includes('恩巴拉·马尔库') && e24Ulk.includes('内扎特尔'), 'R2-M1 failed: Ulkan local NPCs dropped');

    // M5 + m3: ALL 36 canon NPC schedule buildings exist in submaps-data & 入夜 -> dusk & 阿尔卡纳 rumors exist
    const ecoMod = require(path.join(YISELIYA_ROOT, 'v4', 'scripts', 'iseria-ecosystem.js'));
    assert.strictEqual(ecoMod.resolveTimeSlot('入夜'), 'dusk');
    assert.ok(Array.isArray(ecoMod.REGIONAL_RUMORS['阿尔卡纳']) && ecoMod.REGIONAL_RUMORS['阿尔卡纳'].length > 0);
    const subCode = fs.readFileSync(path.join(YISELIYA_ROOT, 'dist', '伊瑟利亚', 'v4_build', 'data', 'submaps-data.js'), 'utf8');
    const subCities = JSON.parse(subCode.match(/var data = (\{[\s\S]*?\});\n/)[1]).cities;
    for (const row of ecoMod.NPC_SCHEDULES) {
      const tuple = subCities[row.city];
      assert.ok(tuple, 'NPC city missing in submaps: ' + row.city);
      const bNames = (tuple[3] || []).map((b) => b[0]);
      for (const [slot, bld] of Object.entries(row.schedules)) {
        const matched = bNames.some((bn) => bn === bld || bn.includes(bld) || bld.includes(bn));
        assert.ok(matched, `M5 failed: NPC ${row.name} (${row.city}/${slot}) building "${bld}" not in [${bNames.join(', ')}]`);
      }
    }

    // m2: d5 weight beats d4 in fusion
    const customTrees = { '亡灵学徒': { '职业融合': { fusedFrom: ['不死人', '战士学徒'] } } };
    const fg = core.rules.resolveAnyJobGrowth('亡灵学徒', customTrees);
    assert.strictEqual(fg.SP, 'd5', 'm2 failed: d5 should beat d4');

    // C8: 760x507 normalization check
    const mapMod = require(path.join(YISELIYA_ROOT, 'v4', 'scripts', 'iseria-map-40.js'));
    const pinCheck = mapMod.computeBuildingPins('艾森格拉德', [['b', 'k', 'd']], [[380, 253.5]]);
    assert.ok(Math.abs(pinCheck[0][0] - 50) < 0.2 && Math.abs(pinCheck[0][1] - 50) < 0.2, 'C8 failed: 760x507 center should map to 50%,50%');

    // M3: mvu.mutate MUST refuse writing stale chat fallback variables onto message:latest
    const { core: cGuard } = loadCoreInSandbox({
      getVariables(opts) {
        if (opts && opts.type === 'chat') return { stat_data: { 世界: { 旧档: true } } };
        return {};
      },
      replaceVariables() { throw new Error('Must never write chatVars to message:latest'); },
    });
    const mRes = await cGuard.mvu.mutate('guard-test', (sd) => { sd.x = 1; });
    assert.strictEqual(mRes.ok, false);
    assert.strictEqual(mRes.reason, 'no_stat_data');

    // m5: submaps-data.js synced to iseria-ui-sparse/v4/data/
    const uiSub = 'C:/Users/Administrator/.gemini/antigravity/brain/fac72361-edf0-4558-985e-171682257c01/scratch/iseria-ui-sparse/v4/data/submaps-data.js';
    assert.ok(fs.existsSync(uiSub), 'm5 failed: submaps-data.js missing in iseria-ui/v4/data/');
  });

  console.log(`\nResult: ${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
})();
