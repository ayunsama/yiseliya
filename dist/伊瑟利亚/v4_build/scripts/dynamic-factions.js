/**
 * 动态势力控制器 — 根据当前位置，读取已关闭的世界书条目内容并注入到提示词中
 * （与 yiseliya/src/动态关键词控制器/index.ts 保持 1:1 同步）
 */
(function () {
  'use strict';
/* IseriaCore 4.0 Dynamic Bridge */
function __getV4Core() {
  try {
    const w = (typeof window !== 'undefined' && window) || globalThis;
    return (w && w.parent && w.parent.window && w.parent.window.__ISERIA_CORE__) || (w && w.__ISERIA_CORE__) || null;
  } catch (_e) { return null; }
}


  const WORLD_BOOK_NAME = null;

  const COUNTRIES = (__getV4Core() && __getV4Core().registry && __getV4Core().registry.countries) || [
    {
      name: '阿尔比恩王国',
      aliases: ['阿尔比恩', '坎特伯里', '格洛斯特', '林登', '哈沃德', '兰开斯特堡', '白崖', '艾文顿'],
      fallbackAliases: ['王都', '圣都', '东境', '西境', '南境', '北境'],
      entryNames: [
        '势力/阿尔比恩王国/历史脉络',
        '势力/阿尔比恩王国/秘库',
        '地点/阿尔比恩王国',
      ],
    },
    {
      name: '阿尔卡纳',
      aliases: ['时钟塔', '秘迹港'],
      entryNames: [
        '地点/阿尔卡纳',
      ],
    },
    {
      name: '莫尔加纳',
      aliases: ['铁锚营', '蚀骨域', '黯渊', '潮息带', '第七站', '魔王巢穴'],
      entryNames: [
        '地点/莫尔加纳',
        '世界/莫尔加纳',
      ],
    },
    {
      name: '乌尔坎',
      aliases: ['新大陆', '新梅萨利亚', '帝国堡', '蓝光谷', '希索拉坎', '泥心城', '赤岩城', '库库尔坎', '克洛索坎', '沉木城', '蜥蜴种帝国'],
      entryNames: [
        '地点/乌尔坎',
        '势力/乌尔坎',
        '世界/乌尔坎',
      ],
    },
    {
      name: '卡兰蒂亚合众城邦',
      aliases: ['卡兰蒂亚', '合众城邦', '梅萨利亚', '费里亚', '诺瓦港', '翡翠港'],
      entryNames: [
        '势力/卡兰蒂亚合众城邦/历史脉络',
        '地点/卡兰蒂亚合众城邦',
      ],
    },
    {
      name: '奥尔德南帝国',
      aliases: ['奥尔德南', '艾森格拉德', '瓦尔海姆', '格伦茨堡', '克洛恩港', '铁冠宫', '帝国'],
      entryNames: [
        '势力/奥尔德南帝国/历史脉络',
        '地点/奥尔德南帝国',
      ],
    },
    {
      name: '乌尔加特汗国',
      aliases: ['乌尔加特', '汗国', '牙帐', '风牙镇', '铁角城', '狼牙关'],
      entryNames: [
        '势力/乌尔加特/历史脉络',
        '势力/乌尔加特汗国/历史脉络',
        '地点/乌尔加特汗国',
      ],
    },
    {
      name: '艾瑟尔邦联',
      aliases: ['艾瑟尔', '邦联', '瑟拉艾洛', '采晶岛', '风港'],
      entryNames: [
        '势力/艾瑟尔邦联/历史脉络',
        '地点/艾瑟尔邦联',
        '势力/艾瑟尔邦联/扩展内容',
      ],
    },
    {
      name: '希尔凡蒂尔',
      aliases: ['希尔凡', '精灵', '艾尔希安', '星辉王廷', '渊蚀根冠'],
      entryNames: [
        '势力/希尔凡蒂尔/历史脉络',
        '地点/希尔凡蒂尔',
      ],
    },
    {
      name: '多尔海姆',
      aliases: ['多尔', '铁心城', '大锻炉', '霜脊关', '铁门镇'],
      entryNames: [
        '势力/多尔海姆/历史脉络',
        '地点/多尔海姆',
      ],
    },
    {
      name: '涅瑞廷',
      aliases: ['涅瑞', '海妖', '潮汐岛', '莫尔纳斯', '珊瑚市', '涅柔斯之眼'],
      entryNames: [
        '势力/涅瑞廷/历史脉络',
        '地点/涅瑞廷',
      ],
    },
    {
      name: '尼弗海姆',
      aliases: ['尼弗', '极北', '霜牙城', '祖灵冰原', '寒铁镇'],
      entryNames: [
        '势力/尼弗海姆/历史脉络',
        '地点/尼弗海姆',
      ],
    },
  ];

  const DEFAULT_INJECT_CONTENT = '【当前位置处于未识别区域，可能为荒野、中立地带或偏远地区。】';
  const INJECT_DEPTH = 0;
  const INJECT_ROLE = 'system';

  const SORTED_SPECIFIC_ALIASES = COUNTRIES.flatMap(country =>
    country.aliases.map(alias => ({ alias, country })),
  ).sort((a, b) => b.alias.length - a.alias.length);

  // 三级优先级匹配：1) 精确国名全称 → 2) 专有别名（长度降序）→ 3) 泛称兜底别名（如 东境/北境/王都）
  function matchCountry(locationText) {
    const _c = __getV4Core(); if (_c && _c.rules) return _c.rules.matchCountry(locationText);
    if (!locationText) return null;
    for (const country of COUNTRIES) {
      if (locationText.includes(country.name)) return country;
    }
    for (const item of SORTED_SPECIFIC_ALIASES) {
      if (locationText.includes(item.alias)) return item.country;
    }
    for (const country of COUNTRIES) {
      if (!country.fallbackAliases) continue;
      for (const alias of country.fallbackAliases) {
        if (locationText.includes(alias)) return country;
      }
    }
    return null;
  }

  function isEntryForCountry(entryName, country) {
    return country.entryNames.some(name => entryName.startsWith(name));
  }

  async function getWorldbookName() {
    if (WORLD_BOOK_NAME) return WORLD_BOOK_NAME;
    const charWorldbooks = getCharWorldbookNames('current');
    const name = charWorldbooks && charWorldbooks.primary;
    if (!name) {
      throw new Error('无法获取当前角色卡绑定的世界书，请在 WORLD_BOOK_NAME 中手动指定');
    }
    return name;
  }

  function getLocationTextSync(statDataOverride) {
    const _c = __getV4Core(); if (!statDataOverride && _c && _c.mvu) { const _mr = _c.mvu.read({ preferLatest: true, walkBack: true, allowChatFallback: true }); if (_mr && _mr.statData) statDataOverride = _mr.statData; }
    try {
      let sd = statDataOverride;
      if (!sd) {
        const data = Mvu.getMvuData({ type: 'message', message_id: 'latest' });
        sd = data && data.stat_data;
      }
      const loc1 = (sd && sd.世界 && sd.世界.当前位置) || '';
      const loc2 = (sd && sd.世界 && sd.世界.当前地点) || '';
      return [loc1, loc2].filter(Boolean).join(' ').trim();
    } catch (_e) {
      return '';
    }
  }

  let _lastInjectedCountry = null;
  let _hasInjectedState = false;
  let _uninjectCurrent = null;

  function clearCurrentInjection() {
    if (_uninjectCurrent) {
      try { _uninjectCurrent(); } catch (_e) {}
      _uninjectCurrent = null;
    }
    _lastInjectedCountry = null;
    _hasInjectedState = false;
  }

  async function injectCountryWorldbook(statDataOverride) {
    try {
      const worldbookName = await getWorldbookName();
      const locationText = getLocationTextSync(statDataOverride);

      if (!locationText) {
        console.log('⚠️ [动态关键词控制器] 未获取到位置信息');
        return;
      }

      const matched = matchCountry(locationText);
      const countryName = matched ? matched.name : null;

      if (_hasInjectedState && countryName === _lastInjectedCountry) {
        return;
      }

      const allEntries = await getWorldbook(worldbookName);
      // 仅注入「已关闭」的世界书条目，防止与酒馆原生启用的条目重复注入
      const matchedDisabledEntries = matched
        ? allEntries.filter(entry => entry && entry.enabled === false && isEntryForCountry(entry.name || '', matched))
        : [];

      if (_uninjectCurrent) {
        try { _uninjectCurrent(); } catch (_e) {}
        _uninjectCurrent = null;
      }

      // 国家已识别且其条目均已原生启用：取消旧国注入后直接返回，不误注「未识别荒野」
      if (matched && matchedDisabledEntries.length === 0) {
        _lastInjectedCountry = countryName;
        _hasInjectedState = true;
        console.log(`📌 [动态关键词控制器] ${countryName} | 条目均已原生启用，跳过重复注入`);
        return;
      }

      let injectContent;
      let logCountry;
      if (matchedDisabledEntries.length > 0) {
        injectContent = matchedDisabledEntries
          .map(entry => `【${entry.name}】\n${entry.content}`)
          .join('\n\n');
        logCountry = countryName;
      } else {
        injectContent = DEFAULT_INJECT_CONTENT;
        logCountry = '未识别区域';
      }

      const result = injectPrompts(
        [
          {
            id: 'dynamic-keyword-controller',
            position: 'in_chat',
            depth: INJECT_DEPTH,
            role: INJECT_ROLE,
            content: injectContent,
          },
        ],
        { once: false },
      );

      _uninjectCurrent = result && result.uninject ? result.uninject : null;
      _lastInjectedCountry = countryName;
      _hasInjectedState = true;

      console.log(`📌 [动态关键词控制器] ${logCountry} | 读取 ${matchedDisabledEntries.length} 条已关闭的条目 | 已注入提示词`);
    } catch (error) {
      console.error('❌ [动态关键词控制器] 注入失败:', error);
    }
  }

  $(() => {
    const _eventStops = [];
    let _disposed = false;

    waitGlobalInitialized('Mvu')
      .then(async () => {
        if (_disposed) return;
        console.log('✅ [动态关键词控制器] MVU 框架已就绪');

        await new Promise(resolve => {
          const check = () => {
            if (_disposed) return resolve();
            try {
              const data = Mvu.getMvuData({ type: 'message', message_id: 'latest' });
              if (data && data.stat_data != null) return resolve();
            } catch (_e) {}
            setTimeout(check, 500);
          };
          check();
        });

        if (_disposed) return;
        console.log('✅ [动态关键词控制器] 变量数据已就绪');

        await injectCountryWorldbook();

        _eventStops.push(
          eventOn(tavern_events.GENERATION_AFTER_COMMANDS, async () => {
            await injectCountryWorldbook();
          }),
        );

        _eventStops.push(
          eventOn(Mvu.events.VARIABLE_UPDATE_ENDED, async (variables) => {
            const oldCountry = _lastInjectedCountry;
            await injectCountryWorldbook(variables && variables.stat_data);
            if (oldCountry !== _lastInjectedCountry) {
              console.log(`🔄 [动态关键词控制器] 地点变更: "${oldCountry || '未知'}" → "${_lastInjectedCountry || '未知'}"`);
            }
          }),
        );

        if (tavern_events && tavern_events.CHAT_CHANGED) {
          _eventStops.push(
            eventOn(tavern_events.CHAT_CHANGED, () => {
              clearCurrentInjection();
              console.log('🧹 [动态关键词控制器] 切换聊天，已清理注入缓存');
            }),
          );
        }

        console.log('✅ [动态关键词控制器] 已启动');
      })
      .catch(error => {
        console.error('❌ [动态关键词控制器] 初始化失败:', error);
      });

    $(window).on('pagehide', () => {
      _disposed = true;
      for (const h of _eventStops.splice(0)) {
        try { if (h && typeof h.stop === 'function') h.stop(); } catch (_e) {}
      }
      clearCurrentInjection();
      console.log('👋 [动态关键词控制器] 已卸载');
    });
  });
})();
