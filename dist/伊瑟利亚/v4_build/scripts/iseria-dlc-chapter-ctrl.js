/**
 * Iseria 4.0 DLC & 23-Chapter Main Story Control Center
 * 功能：
 *   1. 一键开关 5 大独立 DLC（前传880 / 终焉IF / 大炎王朝 / 咩咩大陆 / 地下国度）与 2 位异世界客串（鲁迪乌斯 / 菜月昴）
 *   2. 互斥保护（880前传 ⇄ 1497终焉IF 自动防串戏）与 MVU/Chat 轨道变量自动联动
 *   3. 完整 23 章官方主线单章精准挂载器（自由沙盒模式 ⇄ 官方主线模式；开启目标章时自动关闭其余 22 章并规范化 constant，同步更新 stat_data.主角.任务）
 *   4. 双入口：接入 Core.dock 右下角工具匣 + 暴露 Core.dlcCtrl.open() 供状态栏 4.0 顶部快捷呼出
 */
(function (root) {
  'use strict';

  function getCore() {
    try {
      const localWin = (typeof window !== 'undefined' && window) || root;
      if (localWin && localWin.parent && localWin.parent.window && localWin.parent.window.__ISERIA_CORE__) {
        return localWin.parent.window.__ISERIA_CORE__;
      }
      if (localWin && localWin.__ISERIA_CORE__) return localWin.__ISERIA_CORE__;
    } catch (_e) {}
    return root && root.__ISERIA_CORE__;
  }

  function resolveGlobalFn(name, core) {
    try { if (typeof globalThis !== 'undefined' && typeof globalThis[name] === 'function') return globalThis[name]; } catch (_e) {}
    try { if (root && typeof root[name] === 'function') return root[name]; } catch (_e) {}
    try { if (core && core.env && core.env.win && typeof core.env.win[name] === 'function') return core.env.win[name]; } catch (_e) {}
    return null;
  }

  function escHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
    ));
  }

  const PREQUEL_EXTRA_GODS = new Set([
    '神明/丰收与四季之神·奥雷利亚',
    '神明/城垣与工匠之神·阿基洛斯',
    '神明/界碑与契约之神·特米利昂',
    '神明/星晷与航路之神·阿斯特蕾娅',
  ]);

  // ===== 5 大 DLC + 2 同人客串元数据定义（精准对齐 4.0 世界书 comment） =====
  const DLC_DEFS = [
    {
      id: 'prequel880',
      category: 'timeline',
      name: '前传：圣光西征与城邦独立战（880 年）',
      tag: '时代剧本',
      desc: '圣光历 880–900 年二十年史诗：圣光西征、城邦独立战争与第三代魔王讨伐。与终焉 IF 线互斥。',
      conflicts: ['apocalypse_if'],
      matchEntry: (name) => /^\[DLC\]前传\/|^角色\/前传·/.test(name) || PREQUEL_EXTRA_GODS.has(name),
      applyVars(sd, enabled) {
        if (!sd.世界) sd.世界 = {};
        sd.世界.前传开启 = !!enabled;
        if (enabled) sd.终焉纪元IF线 = false;
      },
      chatVars: (enabled) => (enabled ? { 前传DLC: true, 终焉纪元IF线: false } : { 前传DLC: false }),
    },
    {
      id: 'apocalypse_if',
      category: 'timeline',
      name: '魔王胜利 IF 线 · 终焉纪元',
      tag: 'IF 剧本',
      desc: '第五代魔王胜利后的绝望纪元，以压迫指数 100→0 为主轴的反攻史诗。与 880 前传互斥。',
      conflicts: ['prequel880'],
      matchEntry: (name) => /^\[DLC\]魔王胜利IF线\//.test(name),
      applyVars(sd, enabled) {
        sd.终焉纪元IF线 = !!enabled;
        if (enabled) {
          if (!sd.世界) sd.世界 = {};
          sd.世界.前传开启 = false;
        }
      },
      chatVars: (enabled) => (enabled ? { 终焉纪元IF线: true, 前传DLC: false } : { 终焉纪元IF线: false }),
    },
    {
      id: 'dayan',
      category: 'region',
      name: '大炎王朝（东方龙朝）',
      tag: '区域扩展',
      desc: '解锁东方大炎王朝、炎祖信仰、炎脉龙裔、专属职业（炎术士/炎脉武士/铁冠卫/炎祖祭司）与动态剧情。',
      conflicts: [],
      matchEntry: (name) => /^\[DLC\]大炎王朝/.test(name),
    },
    {
      id: 'underground',
      category: 'region',
      name: '地下国度（地底鼠人王庭）',
      tag: '区域扩展',
      desc: '解锁地底裂隙关市、鼠人王庭、鼠人种族及地下势力 NPC。',
      conflicts: [],
      matchEntry: (name) => /^\[DLC\]地下国度\//.test(name) || name === '种族/鼠人',
      applyVars(sd, enabled) {
        if (!sd.世界) sd.世界 = {};
        if (!sd.世界.地下国度 || typeof sd.世界.地下国度 !== 'object') sd.世界.地下国度 = {};
        sd.世界.地下国度.开启 = !!enabled;
      },
    },
    {
      id: 'meimei',
      category: 'region',
      name: '咩咩大陆（欢乐童话风）',
      tag: '趣味扩展',
      desc: '解锁轻松奇幻风的咩咩大陆、乌云魔王与绒毛骑士/咩语神官等特色设定。',
      conflicts: [],
      matchEntry: (name) => /^\[DLC\]咩咩大陆/.test(name),
    },
    {
      id: 'crossover_rudeus',
      category: 'crossover',
      name: '异世界客串 · 鲁迪乌斯',
      tag: '同人客串',
      desc: '开启后允许无职转生联动角色鲁迪乌斯按关键词介入剧情；纯正西幻游玩可一键关闭。',
      conflicts: [],
      matchEntry: (name) => name === '【同人角色】鲁迪乌斯',
    },
    {
      id: 'crossover_subaru',
      category: 'crossover',
      name: '异世界客串 · 菜月昴',
      tag: '同人客串',
      desc: '开启后允许 Re:0 联动角色菜月昴按关键词介入剧情；纯正西幻游玩可一键关闭。',
      conflicts: [],
      matchEntry: (name) => name === '【同人角色】菜月昴',
    },
    {
      id: 'crossover_frieren',
      category: 'crossover',
      name: '异世界客串 · 芙莉莲',
      tag: '西幻史诗',
      desc: '《葬送的芙莉莲》千年精灵魔法使，游走于希尔凡蒂尔与时钟塔收集民间奇术，与英灵/魔王线宿命共鸣。',
      conflicts: [],
      matchEntry: (name) => name === '【同人角色】芙莉莲',
    },
    {
      id: 'crossover_holo',
      category: 'crossover',
      name: '异世界客串 · 赫萝与劳伦斯',
      tag: '商贸旅途',
      desc: '《狼与香辛料》丰收贤狼与行商搭档，活跃于卡兰蒂亚海港与黄金秤集市，盘活商贸与产业经营线。',
      conflicts: [],
      matchEntry: (name) => name === '【同人角色】赫萝与劳伦斯',
    },
    {
      id: 'crossover_laios',
      category: 'crossover',
      name: '异世界客串 · 莱欧斯与玛露西尔',
      tag: '迷宫生态',
      desc: '《迷宫饭》魔物生态探索与野炊组合，驻扎于 24 座迷宫入口营地，提供魔物弱点与短休料理补给。',
      conflicts: [],
      matchEntry: (name) => name === '【同人角色】莱欧斯与玛露西尔',
    },
    {
      id: 'crossover_goblinslayer',
      category: 'crossover',
      name: '异世界客串 · 哥布林杀手',
      tag: '边境硬核',
      desc: '《哥布林杀手》务实边疆老兵，常驻石桥镇/蔷薇镇公会，专精洞窟地形杀与新手期战术教学。',
      conflicts: [],
      matchEntry: (name) => name === '【同人角色】哥布林杀手',
    },
    {
      id: 'crossover_geralt',
      category: 'crossover',
      name: '异世界客串 · 杰洛特',
      tag: '暗黑奇幻',
      desc: '《巫师》狼学派猎魔人，钢银双剑、五法印与炼金剑油，游走于乡野酒馆与悬赏栏破解诅咒怪谈。',
      conflicts: [],
      matchEntry: (name) => name === '【同人角色】杰洛特',
    },
    {
      id: 'crossover_tanya',
      category: 'crossover',
      name: '异世界客串 · 谭雅·提古雷查夫',
      tag: '帝国军政',
      desc: '《幼女战记》魔导航空步兵少校，入驻奥尔德南帝国边境要塞，以冷血功利与反神权视角碰撞军政线。',
      conflicts: [],
      matchEntry: (name) => name === '【同人角色】谭雅·提古雷查夫',
    },
    {
      id: 'crossover_guts',
      category: 'crossover',
      name: '异世界客串 · 格斯',
      tag: '暗黑硬汉',
      desc: '《剑风传奇》黑色剑士，挥舞斩龙巨剑现身莫尔加纳边缘与终焉 IF 线，与艾莉卡形成双巨剑共鸣。',
      conflicts: [],
      matchEntry: (name) => name === '【同人角色】格斯',
    },
    {
      id: 'crossover_kazuma',
      category: 'crossover',
      name: '异世界客串 · 佐藤和真小队',
      tag: '轻喜整活',
      desc: '《为美好的世界献上祝福》和真/惠惠/达克妮丝，边境公会债务榜常客，负责轻喜剧调剂与歪招破局。',
      conflicts: [],
      matchEntry: (name) => name === '【同人角色】佐藤和真小队',
    },
    {
      id: 'crossover_elaina',
      category: 'crossover',
      name: '异世界客串 · 伊蕾娜',
      tag: '游方见闻',
      desc: '《魔女之旅》灰之魔女，骑扫帚游历 126 座城镇旅馆撰写游记，作为旁观者交换各地隐秘传闻。',
      conflicts: [],
      matchEntry: (name) => name === '【同人角色】伊蕾娜',
    },
  ];

  // ===== 完整 23 章官方主线定义（序章 + 第1~22章，分 5 幕） =====
  const MAIN_CHAPTERS = [
    { idx: 0, act: '第一幕 · 边境余烬', label: '序章', key: '当前主线·序章', title: '异界者的第一滴血与职业试炼' },
    { idx: 1, act: '第一幕 · 边境余烬', label: '第一章', key: '当前主线·第一章', title: '第一桶金与染血的委托' },
    { idx: 2, act: '第一幕 · 边境余烬', label: '第二章', key: '当前主线·第二章', title: '蔷薇镇的晨光与坎特伯里之信' },
    { idx: 3, act: '第一幕 · 边境余烬', label: '第三章', key: '当前主线·第三章', title: '王冠的裂痕与圣都的阴影' },
    { idx: 4, act: '第二幕 · 密函与星尘', label: '第四章', key: '当前主线·第四章', title: '边境的阴云与断裂的密函' },
    { idx: 5, act: '第二幕 · 密函与星尘', label: '第五章', key: '当前主线·第五章', title: '林登的暗影与深渊的凝视' },
    { idx: 6, act: '第二幕 · 密函与星尘', label: '第六章', key: '当前主线·第六章', title: '阿尔卡纳的解析与傲慢的星尘' },
    { idx: 7, act: '第二幕 · 密函与星尘', label: '第七章', key: '当前主线·第七章', title: '真理的崩塌与深渊的广播' },
    { idx: 8, act: '第二幕 · 密函与星尘', label: '第八章', key: '当前主线·第八章', title: '异端的葬礼与黑荆棘的魔女' },
    { idx: 9, act: '第三幕 · 精灵王廷与渊蚀', label: '第九章', key: '当前主线·第九章', title: '绝罚宣告与静壁之森' },
    { idx: 10, act: '第三幕 · 精灵王廷与渊蚀', label: '第十章', key: '当前主线·第十章', title: '衰败的星辉与黄金的消耗品' },
    { idx: 11, act: '第三幕 · 精灵王廷与渊蚀', label: '第十一章', key: '当前主线·第十一章', title: '囚笼中的星辉与燃尽的怒火' },
    { idx: 12, act: '第三幕 · 精灵王廷与渊蚀', label: '第十二章', key: '当前主线·第十二章', title: '裂碎的星冠与罪兵的随行' },
    { idx: 13, act: '第三幕 · 精灵王廷与渊蚀', label: '第十三章', key: '当前主线·第十三章', title: '倒悬的黑树与真理的降临' },
    { idx: 14, act: '第四幕 · 王都裂解与圣都', label: '第十四章', key: '当前主线·第十四章', title: '崩落的王权与魔女的归乡' },
    { idx: 15, act: '第四幕 · 王都裂解与圣都', label: '第十五章', key: '当前主线·第十五章', title: '裂解的圣都与新教的余烬' },
    { idx: 16, act: '第四幕 · 王都裂解与圣都', label: '第十六章', key: '当前主线·第十六章', title: '圣痕下的盲区' },
    { idx: 17, act: '第四幕 · 王都裂解与圣都', label: '第十七章', key: '当前主线·第十七章', title: '折翼圣堂与悲悯之刃' },
    { idx: 18, act: '第四幕 · 王都裂解与圣都', label: '第十八章', key: '当前主线·第十八章', title: '四王之秋与暗陵之谋' },
    { idx: 19, act: '第四幕 · 王都裂解与圣都', label: '第十九章', key: '当前主线·第十九章', title: '染血的法统与终焉加冕' },
    { idx: 20, act: '第五幕 · 诸国同盟与决战前夜', label: '第二十章', key: '当前主线·第二十章', title: '断钢之鞘与帝国的假面' },
    { idx: 21, act: '第五幕 · 诸国同盟与决战前夜', label: '第二十一章', key: '当前主线·第二十一章', title: '极北冰歌与末代龙威' },
    { idx: 22, act: '第五幕 · 诸国同盟与决战前夜', label: '第二十二章', key: '当前主线·第二十二章', title: '炉火未熄之盟' },
  ];

  const MAIN_MANAGER_NAMES = new Set(['主线任务管理器', '主线推进协议']);
  const ALL_CHAPTER_KEYS = new Set(MAIN_CHAPTERS.map((c) => c.key));

  function entryNameOf(e) {
    return String((e && (e.name || e.comment)) || '').trim();
  }

  function isEntryEnabled(e) {
    if (!e) return false;
    if (typeof e.enabled === 'boolean') return e.enabled;
    if (typeof e.disable === 'boolean') return !e.disable;
    return true;
  }

  function setEntryEnabled(e, enabled) {
    if (!e) return;
    if ('enabled' in e || !('disable' in e)) e.enabled = !!enabled;
    if ('disable' in e) e.disable = !enabled;
  }

  const CN_NUMS = [
    '零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十',
    '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十',
    '二十一', '二十二',
  ];

  function parseChapterIdxFromKey(taskName) {
    const s = String(taskName || '');
    if (!s.includes('当前主线')) return -1;
    if (s.includes('序章')) return 0;
    const m = s.match(/第(.+)章/);
    if (!m || !m[1]) return -1;
    const idx = CN_NUMS.indexOf(m[1]);
    return idx >= 0 && idx < MAIN_CHAPTERS.length ? idx : -1;
  }

  /**
   * 镜像 id=288 主线任务管理器 的精确推算规则，从 stat_data.主角.任务 解析当前会被 getwi 注入的激活章索引
   */
  function resolveActiveChapterIdxFromStatData(statData, fallbackChatIdx) {
    const tasks = statData && statData.主角 && statData.主角.任务;
    if (tasks && typeof tasks === 'object') {
      let maxDoneIdx = -1;
      let activeIdx = -1;
      let pausedIdx = -1;
      for (const taskName of Object.keys(tasks)) {
        const idx = parseChapterIdxFromKey(taskName);
        if (idx < 0) continue;
        const info = tasks[taskName] || {};
        if (info.状态 === '已完成') {
          if (idx > maxDoneIdx) maxDoneIdx = idx;
        } else if (info.状态 === '已暂停') {
          if (pausedIdx < 0) pausedIdx = idx;
        } else if (activeIdx < 0) {
          activeIdx = idx;
        }
      }
      if (maxDoneIdx >= 0) {
        return Math.min(maxDoneIdx + 1, MAIN_CHAPTERS.length - 1);
      }
      if (activeIdx >= 0) return activeIdx;
      if (pausedIdx >= 0) return pausedIdx;
    }
    if (typeof fallbackChatIdx === 'number' && fallbackChatIdx >= 0 && fallbackChatIdx < MAIN_CHAPTERS.length) {
      return fallbackChatIdx;
    }
    return -1;
  }

  /**
   * 纯计算：从世界书条目数组 + 可选 stat_data 读取当前 DLC 与主线激活状态 + 预计上下文字符占用
   * 注意：23 章世界书条目默认保持 enabled=false & selective，由 id=288 主线任务管理器按 stat_data.主角.任务 单次 getwi 注入
   */
  function inspectEntriesState(entries, statData, fallbackChatIdx) {
    const list = Array.isArray(entries) ? entries : [];
    const dlcStates = {};
    let totalEnabledChars = 0;

    for (const def of DLC_DEFS) {
      const matched = list.filter((e) => def.matchEntry(entryNameOf(e)));
      const enabledList = matched.filter(isEntryEnabled);
      const chars = matched.reduce((s, e) => s + String(e.content || '').length, 0);
      const active = matched.length > 0 && enabledList.length >= Math.ceil(matched.length / 2);
      if (active) totalEnabledChars += chars;
      dlcStates[def.id] = {
        id: def.id,
        active,
        totalEntries: matched.length,
        enabledEntries: enabledList.length,
        chars,
      };
    }

    const mgrEntries = list.filter((e) => MAIN_MANAGER_NAMES.has(entryNameOf(e)));
    const mainEnabled = mgrEntries.some(isEntryEnabled);
    if (mainEnabled) {
      totalEnabledChars += mgrEntries.filter(isEntryEnabled).reduce((s, e) => s + String(e.content || '').length, 0);
    }

    let legacyEnabledChapterIdx = -1;
    const chapterMeta = {};
    for (const ch of MAIN_CHAPTERS) {
      const e = list.find((x) => entryNameOf(x) === ch.key);
      const en = isEntryEnabled(e);
      const content = String((e && e.content) || '');
      const bm = content.match(/背景概述[：:]\s*([^\r\n]+)/);
      chapterMeta[ch.idx] = {
        enabled: en,
        chars: content.length,
        brief: bm ? bm[1].trim() : '',
      };
      if (en) legacyEnabledChapterIdx = ch.idx;
    }

    const resumedChapterIdx = resolveActiveChapterIdxFromStatData(statData, fallbackChatIdx);
    let activeChapterIdx = -1;
    if (mainEnabled) {
      activeChapterIdx = resumedChapterIdx >= 0 ? resumedChapterIdx : legacyEnabledChapterIdx;
      if (activeChapterIdx >= 0 && chapterMeta[activeChapterIdx]) {
        totalEnabledChars += chapterMeta[activeChapterIdx].chars;
      }
    }

    return { dlcStates, mainEnabled, activeChapterIdx, resumedChapterIdx, chapterMeta, totalEnabledChars };
  }

  /**
   * 纯转换：对世界书条目数组应用 DLC 开关（含自动互斥关闭冲突剧本；conflictsOff 仅记录实际被关闭的冲突项）
   */
  function applyDlcToggleToEntries(entries, dlcId, nextEnabled) {
    const def = DLC_DEFS.find((d) => d.id === dlcId);
    if (!def) return { ok: false, reason: 'unknown_dlc' };
    const candidateConflicts = nextEnabled ? (def.conflicts || []) : [];
    const conflictDefs = DLC_DEFS.filter((d) => candidateConflicts.includes(d.id));
    const actuallyClosedSet = new Set();

    let touched = 0;
    for (const e of entries) {
      const name = entryNameOf(e);
      if (def.matchEntry(name)) {
        setEntryEnabled(e, !!nextEnabled);
        touched++;
      } else {
        for (const cd of conflictDefs) {
          if (cd.matchEntry(name)) {
            if (isEntryEnabled(e)) actuallyClosedSet.add(cd.id);
            setEntryEnabled(e, false);
            touched++;
            break;
          }
        }
      }
    }
    return { ok: true, def, conflictsOff: Array.from(actuallyClosedSet), touched };
  }

  /**
   * 纯转换：对世界书条目数组应用主线总开关并确保 23 章正文全部保持 enabled=false & selective
   * 原因：id=288 主线任务管理器通过 @@preprocessing + getwi(当前主线·第X章) 按 stat_data.主角.任务 单次注入，
   * 若将章节条目设为 enabled=true/constant=true 会导致双重注入并在自然推进至下一章后残留旧章蓝灯。
   */
  function applyMainChapterToEntries(entries, enabled, chapterIdx) {
    const targetCh = enabled ? MAIN_CHAPTERS.find((c) => c.idx === Number(chapterIdx)) || MAIN_CHAPTERS[0] : null;
    let touched = 0;
    for (const e of entries) {
      const name = entryNameOf(e);
      if (MAIN_MANAGER_NAMES.has(name)) {
        setEntryEnabled(e, !!enabled);
        touched++;
      } else if (ALL_CHAPTER_KEYS.has(name)) {
        setEntryEnabled(e, false);
        if (e.strategy && typeof e.strategy === 'object') {
          e.strategy.type = 'selective';
        }
        if ('constant' in e) {
          e.constant = false;
        }
        touched++;
      }
    }
    return { ok: true, enabled: !!enabled, chapter: targetCh, touched };
  }

  /**
   * 同步更新 stat_data.主角.任务 中的主线任务项（供 id=288 主线任务管理器 与 AI 叙事实时对齐）
   * 关键：切章时必须移除其他所有 当前主线·* 键（绝不可把旧章标为「已完成」），
   * 否则 id=288 会按 maxDoneIdx+1 劫持跳章目标（例如 Ch1->Ch5 会被拉回 Ch2，Ch5->Ch2 会被拉到 Ch6）。
   */
  function applyMainChapterToStatData(sd, enabled, chapter) {
    if (!sd || typeof sd !== 'object') return false;
    if (!sd.主角 || typeof sd.主角 !== 'object') sd.主角 = {};
    if (!sd.主角.任务 || typeof sd.主角.任务 !== 'object') sd.主角.任务 = {};
    const tasks = sd.主角.任务;

    if (!enabled || !chapter) {
      // 切回沙盒模式时将原进行中主线暂停，保留支线委托
      for (const k of Object.keys(tasks)) {
        if ((ALL_CHAPTER_KEYS.has(k) || k.includes('当前主线')) && tasks[k] && tasks[k].状态 === '进行中') {
          tasks[k].状态 = '已暂停';
        }
      }
      return true;
    }

    for (const k of Object.keys(tasks)) {
      if ((ALL_CHAPTER_KEYS.has(k) || k.includes('当前主线')) && k !== chapter.key) {
        delete tasks[k];
      }
    }
    tasks[chapter.key] = {
      等级: '特殊',
      类型: '主线',
      来源: '本源意志',
      内容: chapter.title,
      预估报酬: '主线推进',
      状态: '进行中',
    };
    return true;
  }

  const CSS = `
#iv4-dlc-modal{
  position:fixed; inset:0; z-index:99992; display:none; align-items:center; justify-content:center;
  background:rgba(16,11,5,.68); padding:14px; font-family:"Noto Serif SC","Songti SC",serif;
}
#iv4-dlc-box{
  width:min(820px,96vw); max-height:88vh; display:flex; flex-direction:column; overflow:hidden;
  border-radius:10px; color:#362817;
  background:radial-gradient(circle at 18% 8%, #faf2df 0%, #eee0bf 70%, #e1cf9f 100%);
  border:2px solid #8a6d3f; box-shadow:0 24px 80px rgba(12,7,2,.65);
}
#iv4-dlc-box, #iv4-dlc-box *{ box-sizing:border-box; }
.iv4d-hd{
  display:flex; align-items:center; gap:10px; padding:11px 16px;
  background:linear-gradient(180deg,#f8f0dc,#eadab6); border-bottom:1.5px solid #9b7d4c;
}
.iv4d-hd-title{ font-size:17px; font-weight:700; letter-spacing:1.8px; }
.iv4d-budget{
  margin-left:auto; font-size:11.5px; padding:3px 10px; border-radius:12px;
  background:rgba(138,109,63,.16); border:1px solid rgba(138,109,63,.42); color:#5b421f;
}
.iv4d-close{
  cursor:pointer; border:1px solid #4e3619; background:#5a3f1e; color:#f8eed6;
  border-radius:5px; padding:4px 10px; font-size:12px;
}
.iv4d-tabs{
  display:flex; gap:6px; padding:8px 16px; background:rgba(218,198,154,.45);
  border-bottom:1px solid rgba(138,109,63,.35);
}
.iv4d-tab{
  cursor:pointer; padding:6px 14px; border-radius:6px; font-family:inherit; font-size:13px; font-weight:700;
  border:1px solid rgba(138,109,63,.4); background:rgba(255,250,240,.65); color:#5a4324;
}
.iv4d-tab.active{
  background:linear-gradient(180deg,#9c702d,#73501a); color:#fff7e4; border-color:#4e3410;
}
.iv4d-body{ flex:1 1 auto; overflow-y:auto; padding:14px 16px; }
.iv4d-group-hd{
  font-size:12px; font-weight:700; letter-spacing:1.5px; color:#6b4e27;
  margin:10px 0 8px; padding-bottom:4px; border-bottom:1px solid rgba(138,109,63,.3);
}
.iv4d-group-hd:first-child{ margin-top:0; }
.iv4d-dlc-grid{ display:grid; grid-template-columns:repeat(auto-fill,minmax(320px,1fr)); gap:10px; }
.iv4d-card{
  padding:11px 12px; border-radius:8px; border:1.5px solid rgba(138,109,63,.42);
  background:rgba(255,251,241,.78); display:flex; flex-direction:column; gap:6px;
  transition:border-color .15s, box-shadow .15s;
}
.iv4d-card.on{
  border-color:#b57e22; background:linear-gradient(135deg,#fff9ea,#f4e4bd);
  box-shadow:0 3px 12px rgba(181,126,34,.22);
}
.iv4d-card-top{ display:flex; align-items:center; gap:8px; }
.iv4d-card-name{ font-size:13.5px; font-weight:700; color:#2f2111; flex:1; }
.iv4d-pill{ font-size:10.5px; padding:1px 6px; border-radius:9px; background:rgba(138,109,63,.16); color:#664a22; }
.iv4d-card-desc{ font-size:12px; line-height:1.55; color:#5a462c; }
.iv4d-card-foot{ display:flex; align-items:center; justify-content:space-between; font-size:11px; color:#7a6240; margin-top:2px; }
.iv4d-switch{
  cursor:pointer; padding:4px 12px; border-radius:14px; font-family:inherit; font-size:11.5px; font-weight:700;
  border:1px solid #8a6d3f; background:#e7d8b5; color:#4f3a1d;
}
.iv4d-switch.on{ background:linear-gradient(180deg,#3d7a4f,#2a5937); color:#f2fff5; border-color:#1e4228; }
.iv4d-main-bar{
  display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:10px;
  padding:10px 12px; border-radius:8px; background:rgba(255,250,238,.82);
  border:1.5px solid rgba(138,109,63,.45); margin-bottom:12px;
}
.iv4d-ch-grid{ display:grid; grid-template-columns:repeat(auto-fill,minmax(220px,1fr)); gap:8px; }
.iv4d-ch{
  padding:8px 10px; border-radius:7px; cursor:pointer; border:1px solid rgba(138,109,63,.38);
  background:rgba(255,251,242,.72); transition:all .14s;
}
.iv4d-ch:hover{ border-color:#b8892a; background:#fdf4dc; }
.iv4d-ch.active{
  border:1.5px solid #b57e22; background:linear-gradient(135deg,#3b2914,#5c3e1b); color:#fdf1d2;
  box-shadow:0 3px 12px rgba(78,52,16,.35);
}
.iv4d-ch-lbl{ font-size:11px; font-weight:700; opacity:.82; display:flex; justify-content:space-between; }
.iv4d-ch-ttl{ font-size:12.5px; font-weight:700; margin-top:2px; }
.iv4d-ch-brief{ font-size:11px; margin-top:5px; line-height:1.5; opacity:.88; border-top:1px dashed currentColor; padding-top:4px; }
`;

  function mountDlcChapterCtrl() {
    const core = getCore();
    if (!core) return null;

    let dockOff = null;
    const mod = core.modules.register('dlc-chapter-ctrl', () => {
      if (dockOff) { try { dockOff(); } catch (_e) {} dockOff = null; }
    });

    async function getTargetWorldbookName() {
      const getCharWb = resolveGlobalFn('getCharWorldbookNames', core);
      if (getCharWb) {
        try {
          const wb = getCharWb('current');
          if (wb && wb.primary) return wb.primary;
        } catch (_e) {}
      }
      return '伊瑟利亚4.0';
    }

    async function readLiveState() {
      const getWb = resolveGlobalFn('getWorldbook', core);
      if (!getWb) return { unavailable: true, ...inspectEntriesState([], null, -1) };
      const wbName = await getTargetWorldbookName();
      const entries = await getWb(wbName);
      const mvuRead = core.mvu.read({ preferLatest: true, walkBack: true, allowChatFallback: true });
      const rawChatIdx = core.mvu.readChatVar('_v4MainChapterIdx', -1);
      const fallbackChatIdx = typeof rawChatIdx === 'number' ? rawChatIdx : -1;
      return { wbName, unavailable: false, ...inspectEntriesState(entries, mvuRead && mvuRead.statData, fallbackChatIdx) };
    }

    async function toggleDlc(dlcId, nextEnabled) {
      const updateWb = resolveGlobalFn('updateWorldbookWith', core);
      if (!updateWb) {
        core.env.toast('warning', '当前环境未提供世界书写入接口（updateWorldbookWith）');
        return { ok: false, reason: 'no_wb_api' };
      }
      const wbName = await getTargetWorldbookName();
      let res = null;
      await updateWb(wbName, (entries) => {
        res = applyDlcToggleToEntries(entries, dlcId, nextEnabled);
        return entries;
      });
      if (!res || !res.ok) return res || { ok: false };

      if (res.def.applyVars) {
        await core.mvu.mutate('dlc-toggle:' + dlcId, (sd) => {
          res.def.applyVars(sd, !!nextEnabled);
        }, { walkBack: true });
      }
      if (res.def.chatVars) {
        await core.mvu.writeChatVar(res.def.chatVars(!!nextEnabled));
      }
      core.bus.emit('dlc:changed', { dlcId, enabled: !!nextEnabled, conflictsOff: res.conflictsOff });
      core.env.toast(
        'success',
        `${res.def.name} 已${nextEnabled ? '开启' : '关闭'}` +
          (res.conflictsOff.length ? '（已自动关闭冲突时代剧本防止串戏）' : '')
      );
      return res;
    }

    async function setAllCrossovers(nextEnabled) {
      const updateWb = resolveGlobalFn('updateWorldbookWith', core);
      if (!updateWb) {
        core.env.toast('warning', '当前环境未提供世界书写入接口（updateWorldbookWith）');
        return { ok: false, reason: 'no_wb_api' };
      }
      const wbName = await getTargetWorldbookName();
      const crossDefs = DLC_DEFS.filter((d) => d.category === 'crossover');
      let touched = 0;
      await updateWb(wbName, (entries) => {
        for (const e of entries) {
          const name = entryNameOf(e);
          if (crossDefs.some((d) => d.matchEntry(name))) {
            setEntryEnabled(e, !!nextEnabled);
            touched++;
          }
        }
        return entries;
      });
      core.bus.emit('dlc:changed', { dlcId: 'crossover_all', enabled: !!nextEnabled, conflictsOff: [] });
      core.env.toast('success', `全部 ${crossDefs.length} 位同人客串角色已一键${nextEnabled ? '开启' : '关闭'}`);
      return { ok: true, touched };
    }

    async function setMainStory(enabled, chapterIdx) {
      const updateWb = resolveGlobalFn('updateWorldbookWith', core);
      if (!updateWb) {
        core.env.toast('warning', '当前环境未提供世界书写入接口（updateWorldbookWith）');
        return { ok: false, reason: 'no_wb_api' };
      }
      const wbName = await getTargetWorldbookName();
      let res = null;
      await updateWb(wbName, (entries) => {
        res = applyMainChapterToEntries(entries, !!enabled, chapterIdx);
        return entries;
      });
      if (!res || !res.ok) return res || { ok: false };

      await core.mvu.mutate('main-chapter:' + (enabled ? chapterIdx : 'sandbox'), (sd) => {
        applyMainChapterToStatData(sd, !!enabled, res.chapter);
      }, { walkBack: true });
      await core.mvu.writeChatVar({ _v4MainChapterIdx: enabled && res.chapter ? res.chapter.idx : -1 });
      core.bus.emit('mainstory:changed', { enabled: !!enabled, chapter: res.chapter });
      core.env.toast(
        'success',
        enabled && res.chapter
          ? `已切换至官方主线：${res.chapter.label} · ${res.chapter.title}（已交由主线任务管理器单章动态加载）`
          : '已切换为「自由沙盒模式」（官方主线管理器与全部 23 章已关闭）'
      );
      return res;
    }

    // ===== UI 挂载（宿主主文档） =====
    let modalEl = null;
    let activeTab = 'dlc';
    let showSpoilers = false;

    function ensureUi() {
      const pdoc = core.env.pdoc;
      if (!pdoc || typeof pdoc.createElement !== 'function' || !pdoc.body) return null;
      if (!pdoc.getElementById('iv4-dlc-css')) {
        const st = pdoc.createElement('style');
        st.id = 'iv4-dlc-css';
        st.textContent = CSS;
        (pdoc.head || pdoc.documentElement).appendChild(st);
        mod.trackEl(st);
      }
      if (!modalEl || !modalEl.parentNode) {
        const stale = pdoc.getElementById('iv4-dlc-modal');
        if (stale && stale.parentNode) stale.parentNode.removeChild(stale);
        modalEl = pdoc.createElement('div');
        modalEl.id = 'iv4-dlc-modal';
        modalEl.addEventListener('click', (e) => { if (e.target === modalEl) close(); });
        pdoc.body.appendChild(modalEl);
        mod.trackEl(modalEl);
      }
      return modalEl;
    }

    async function renderModal() {
      const el = ensureUi();
      if (!el) return;
      const st = await readLiveState();
      const approxTokens = Math.round((st.totalEnabledChars || 0) * 0.65);

      let bodyHtml = '';
      if (st.unavailable) {
        bodyHtml = '<div style="padding:24px;text-align:center;color:#7a5a2e;">未检测到酒馆世界书接口，请在 SillyTavern + 酒馆助手环境中使用本控制台。</div>';
      } else if (activeTab === 'dlc') {
        const groups = [
          { key: 'timeline', title: '⏳ 独立时代 / IF 剧本（开启任意一项将自动关闭另一项，防串戏）' },
          { key: 'region', title: '🗺 独立区域扩展 DLC（可自由组合叠加）' },
          { key: 'crossover', title: '✨ 异世界联动同人角色（11 位可选，纯西幻游玩可一键全关）', batchCrossover: true },
        ];
        bodyHtml = groups.map((g) => {
          const cards = DLC_DEFS.filter((d) => d.category === g.key).map((d) => {
            const ds = st.dlcStates[d.id] || { active: false, chars: 0, totalEntries: 0 };
            return `<div class="iv4d-card${ds.active ? ' on' : ''}">` +
              `<div class="iv4d-card-top"><span class="iv4d-card-name">${escHtml(d.name)}</span><span class="iv4d-pill">${escHtml(d.tag)}</span></div>` +
              `<div class="iv4d-card-desc">${escHtml(d.desc)}</div>` +
              `<div class="iv4d-card-foot"><span>${ds.totalEntries} 条设定 · 约 ${(ds.chars / 1000).toFixed(1)}K 字</span>` +
              `<button type="button" class="iv4d-switch${ds.active ? ' on' : ''}" data-dlc-id="${d.id}" data-next="${ds.active ? '0' : '1'}">${ds.active ? '● 已开启' : '○ 已关闭'}</button></div>` +
              '</div>';
          }).join('');
          const batchBtns = g.batchCrossover
            ? ' <span style="float:right;display:inline-flex;gap:6px;"><button type="button" class="iv4d-switch" id="iv4d-cross-all-on" style="padding:1px 9px;font-size:11px;">全部开启</button><button type="button" class="iv4d-switch" id="iv4d-cross-all-off" style="padding:1px 9px;font-size:11px;">全部关闭</button></span>'
            : '';
          return `<div class="iv4d-group-hd">${g.title}${batchBtns}</div><div class="iv4d-dlc-grid">${cards}</div>`;
        }).join('');
      } else {
        const curCh = st.activeChapterIdx >= 0 ? MAIN_CHAPTERS[st.activeChapterIdx] : null;
        bodyHtml =
          '<div class="iv4d-main-bar">' +
          `  <div><strong>当前模式：${st.mainEnabled ? `📜 官方主线（${curCh ? curCh.label + ' · ' + curCh.title : '等待选章'}）` : '🧭 自由沙盒模式（全 23 章已关闭）'}</strong><br>` +
          '  <span style="font-size:11.5px;color:#6e5635;">单章精准挂载：切换任意章节时自动关闭其余 22 章，保持上下文极致精简。</span></div>' +
          '  <div style="display:flex;gap:8px;align-items:center;">' +
          `    <button type="button" class="iv4d-switch" id="iv4d-spoiler-btn">${showSpoilers ? '👁 隐藏梗概' : '🙈 显示章节梗概'}</button>` +
          `    <button type="button" class="iv4d-switch${st.mainEnabled ? ' on' : ''}" id="iv4d-main-master">${st.mainEnabled ? '● 主线已开启（点此切沙盒）' : '○ 开启官方主线'}</button>` +
          '  </div>' +
          '</div>';

        const acts = Array.from(new Set(MAIN_CHAPTERS.map((c) => c.act)));
        bodyHtml += acts.map((act) => {
          const items = MAIN_CHAPTERS.filter((c) => c.act === act).map((ch) => {
            const cm = st.chapterMeta[ch.idx] || { enabled: false, chars: 0, brief: '' };
            const isActive = st.mainEnabled && st.activeChapterIdx === ch.idx;
            return `<div class="iv4d-ch${isActive ? ' active' : ''}" data-ch-idx="${ch.idx}">` +
              `<div class="iv4d-ch-lbl"><span>${escHtml(ch.label)}</span><span>${isActive ? '★ 当前激活' : cm.chars + '字'}</span></div>` +
              `<div class="iv4d-ch-ttl">${escHtml(ch.title)}</div>` +
              (showSpoilers && cm.brief ? `<div class="iv4d-ch-brief">${escHtml(cm.brief.slice(0, 72))}…</div>` : '') +
              '</div>';
          }).join('');
          return `<div class="iv4d-group-hd">${escHtml(act)}</div><div class="iv4d-ch-grid">${items}</div>`;
        }).join('');
      }

      el.innerHTML =
        '<div id="iv4-dlc-box">' +
        '  <div class="iv4d-hd">' +
        '    <div class="iv4d-hd-title">🎛 伊瑟利亚 4.0 · DLC 与主线控制台</div>' +
        `    <div class="iv4d-budget">已启扩展约 ${(st.totalEnabledChars / 1000).toFixed(1)}K 字 (~${approxTokens} tok)</div>` +
        '    <button type="button" class="iv4d-close" id="iv4d-close">✕</button>' +
        '  </div>' +
        '  <div class="iv4d-tabs">' +
        `    <button type="button" class="iv4d-tab${activeTab === 'dlc' ? ' active' : ''}" data-tab="dlc">📦 DLC 与客串开关 (${DLC_DEFS.length})</button>` +
        `    <button type="button" class="iv4d-tab${activeTab === 'main' ? ' active' : ''}" data-tab="main">📜 主线 23 章调度</button>` +
        '  </div>' +
        `  <div class="iv4d-body">${bodyHtml}</div>` +
        '</div>';

      el.querySelector('#iv4d-close').addEventListener('click', close);
      el.querySelectorAll('.iv4d-tab').forEach((btn) => {
        btn.addEventListener('click', () => { activeTab = btn.getAttribute('data-tab'); renderModal(); });
      });
      el.querySelectorAll('.iv4d-switch[data-dlc-id]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const id = btn.getAttribute('data-dlc-id');
          const next = btn.getAttribute('data-next') === '1';
          btn.disabled = true;
          await toggleDlc(id, next);
          await renderModal();
        });
      });
      const crossAllOn = el.querySelector('#iv4d-cross-all-on');
      if (crossAllOn) crossAllOn.addEventListener('click', async () => { crossAllOn.disabled = true; await setAllCrossovers(true); await renderModal(); });
      const crossAllOff = el.querySelector('#iv4d-cross-all-off');
      if (crossAllOff) crossAllOff.addEventListener('click', async () => { crossAllOff.disabled = true; await setAllCrossovers(false); await renderModal(); });
      const spoilerBtn = el.querySelector('#iv4d-spoiler-btn');
      if (spoilerBtn) spoilerBtn.addEventListener('click', () => { showSpoilers = !showSpoilers; renderModal(); });
      const masterBtn = el.querySelector('#iv4d-main-master');
      if (masterBtn) {
        masterBtn.addEventListener('click', async () => {
          masterBtn.disabled = true;
          const nextOn = !st.mainEnabled;
          const idx = st.activeChapterIdx >= 0
            ? st.activeChapterIdx
            : (st.resumedChapterIdx >= 0 ? st.resumedChapterIdx : 0);
          await setMainStory(nextOn, idx);
          await renderModal();
        });
      }
      el.querySelectorAll('.iv4d-ch[data-ch-idx]').forEach((card) => {
        card.addEventListener('click', async () => {
          const idx = Number(card.getAttribute('data-ch-idx'));
          await setMainStory(true, idx);
          await renderModal();
        });
      });
    }

    let isOpen = false;
    async function open(tab) {
      if (tab === 'dlc' || tab === 'main') activeTab = tab;
      const el = ensureUi();
      if (!el) return;
      isOpen = true;
      el.style.display = 'flex';
      if (core.dock) core.dock.setActive('dlc-ctrl', true);
      await renderModal();
    }
    function close() {
      isOpen = false;
      if (modalEl) modalEl.style.display = 'none';
      if (core.dock) core.dock.setActive('dlc-ctrl', false);
    }
    function toggle() { return isOpen ? close() : open(); }

    if (core.dock && typeof core.dock.registerButton === 'function') {
      dockOff = core.dock.registerButton({
        id: 'dlc-ctrl',
        icon: '🎛',
        label: 'DLC 与主线章节',
        order: 20,
        onClick: toggle,
      });
    }

    mod.onPdoc('keydown', (e) => { if (e.key === 'Escape' && isOpen) close(); });

    const api = {
      DLC_DEFS,
      PREQUEL_EXTRA_GODS,
      MAIN_CHAPTERS,
      inspectEntriesState,
      resolveActiveChapterIdxFromStatData,
      applyDlcToggleToEntries,
      applyMainChapterToEntries,
      applyMainChapterToStatData,
      readLiveState,
      toggleDlc,
      setAllCrossovers,
      setMainStory,
      open,
      close,
      toggle,
    };
    core.dlcCtrl = api;
    return api;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      mountDlcChapterCtrl,
      DLC_DEFS,
      PREQUEL_EXTRA_GODS,
      MAIN_CHAPTERS,
      inspectEntriesState,
      resolveActiveChapterIdxFromStatData,
      applyDlcToggleToEntries,
      applyMainChapterToEntries,
      applyMainChapterToStatData,
    };
  } else {
    mountDlcChapterCtrl();
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));
