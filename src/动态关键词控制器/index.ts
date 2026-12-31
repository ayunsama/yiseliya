/**
 * 动态关键词控制器 — 根据当前位置，直接读取已关闭的世界书条目内容并注入到提示词中
 *
 * 【工作原理】
 *   世界书条目完全保持关闭状态（不修改任何启用开关）。
 *   脚本监听每次 AI 生成事件（GENERATION_AFTER_COMMANDS），
 *   读取 stat_data 中的「当前位置」→ 模糊匹配国家 → 遍历世界书条目名称 →
 *   将名称匹配国家的条目内容通过 injectPrompts 注入到本次生成中。
 *
 * 【世界书条目命名约定 — 硬编码格式】
 *   条目名称必须完全匹配配置中 `entryNames` 指定的硬编码字符串，例如：
 *     - 「势力/卡兰蒂亚合众城邦/历史脉络」    ← 完全匹配 entryNames 中的字面值
 *     - 「地点/卡兰蒂亚合众城邦」             ← 完全匹配 entryNames 中的字面值
 *
 *   每个国家在 COUNTRIES 配置中都有 entryNames 数组，
 *   硬编码了该国家所有世界书条目的精确标题。
 *   脚本检查条目名称是否「以其中任一硬编码字符串开头」，以实现精确匹配。
 *
 *   所有条目在酒馆中保持关闭（不打勾），脚本直接读取内容注入。
 *
 * 【配置】
 *   修改下方 WORLD_BOOK_NAME 为你实际的世界书名称。
 *   修改下方 COUNTRIES 匹配你实际的国家列表。
 */

// ═══════════════════════════════════════════════
// 配置区 — 根据你的实际情况修改
// ═══════════════════════════════════════════════

/** 要读取的世界书名称。设为 null 则自动获取当前角色卡绑定的主世界书 */
const WORLD_BOOK_NAME: string | null = null;

/**
 * 国家列表（用于模糊匹配当前位置）
 * name: 国家完整名称
 * aliases: 别名（当前位置文本中可能出现的其他称呼）
 * entryNames: 该国家世界书条目的硬编码完整标题（必须完全以此格式命名的条目才会被匹配）
 */
const COUNTRIES: {
  name: string;
  aliases: string[];
  /** 仅在前两轮精确国名与专有别名均未命中时使用的泛称兜底别名 */
  fallbackAliases?: string[];
  /** 世界书条目名称的硬编码列表，脚本会检查条目名称是否「以此数组中任一值开头」 */
  entryNames: string[];
}[] = [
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

/** 未匹配到任何国家时，注入的默认内容 */
const DEFAULT_INJECT_CONTENT = '【当前位置处于未识别区域，可能为荒野、中立地带或偏远地区。】';

/** 注入内容的插入深度（0 = 最新深度，越大越靠前） */
const INJECT_DEPTH = 0;

/** 注入内容的角色 */
const INJECT_ROLE: 'system' | 'user' | 'assistant' = 'system';

// ═══════════════════════════════════════════════
// 核心逻辑
// ═══════════════════════════════════════════════

/** 预排序专有别名表（按长度降序，确保「帝国堡」「蜥蜴种帝国」优先于「帝国」） */
const SORTED_SPECIFIC_ALIASES = COUNTRIES.flatMap(country =>
  country.aliases.map(alias => ({ alias, country })),
).sort((a, b) => b.alias.length - a.alias.length);

/** 三级优先级匹配：1) 精确国名全称 → 2) 专有别名（长度降序）→ 3) 泛称兜底别名（如 东境/北境/王都） */
function matchCountry(locationText: string): (typeof COUNTRIES)[number] | null {
  if (!locationText) return null;
  // Pass 1: 精确国名全称（避免首国别名劫持后续国家全名）
  for (const country of COUNTRIES) {
    if (locationText.includes(country.name)) return country;
  }
  // Pass 2: 专有别名按长度降序匹配
  for (const item of SORTED_SPECIFIC_ALIASES) {
    if (locationText.includes(item.alias)) return item.country;
  }
  // Pass 3: 泛称兜底别名
  for (const country of COUNTRIES) {
    if (!country.fallbackAliases) continue;
    for (const alias of country.fallbackAliases) {
      if (locationText.includes(alias)) return country;
    }
  }
  return null;
}

/** 判断条目名称是否属于某个国家（硬编码完整标题匹配） */
function isEntryForCountry(entryName: string, country: (typeof COUNTRIES)[number]): boolean {
  return country.entryNames.some(name => entryName.startsWith(name));
}

/** 获取要读取的世界书名称 */
async function getWorldbookName(): Promise<string> {
  if (WORLD_BOOK_NAME) return WORLD_BOOK_NAME;
  const charWorldbooks = getCharWorldbookNames('current');
  const name = charWorldbooks.primary;
  if (!name) {
    throw new Error('无法获取当前角色卡绑定的世界书，请在 WORLD_BOOK_NAME 中手动指定');
  }
  return name;
}

/** 从 MVU 变量（优先回调传入的 stat_data）中提取当前位置文本 */
function getLocationTextSync(statDataOverride?: any): string {
  try {
    let sd = statDataOverride;
    if (!sd) {
      const data = Mvu.getMvuData({ type: 'message', message_id: 'latest' });
      sd = data?.stat_data;
    }
    const loc1: string = sd?.世界?.当前位置 ?? '';
    const loc2: string = sd?.世界?.当前地点 ?? '';
    return [loc1, loc2].filter(Boolean).join(' ').trim();
  } catch {
    return '';
  }
}

// ── 缓存上一次注入的国家和内容，避免重复读取世界书 ──
let _lastInjectedCountry: string | null = null;
let _hasInjectedState = false;
let _uninjectCurrent: (() => void) | null = null;

function clearCurrentInjection(): void {
  if (_uninjectCurrent) {
    try {
      _uninjectCurrent();
    } catch {
      // ignore
    }
    _uninjectCurrent = null;
  }
  _lastInjectedCountry = null;
  _hasInjectedState = false;
}

/** 核心注入函数：读取匹配国家已关闭的世界书条目内容，注入到提示词中 */
async function injectCountryWorldbook(statDataOverride?: any): Promise<void> {
  try {
    const worldbookName = await getWorldbookName();
    const locationText = getLocationTextSync(statDataOverride);

    if (!locationText) {
      console.log('⚠️ [动态关键词控制器] 未获取到位置信息');
      return;
    }

    const matched = matchCountry(locationText);
    const countryName = matched?.name || null;

    // ── 如果国家没变且已处理过，跳过重复读取 ──
    if (_hasInjectedState && countryName === _lastInjectedCountry) {
      return;
    }

    // ── 读取世界书所有条目，仅筛选「已关闭」且名称匹配当前国家的条目，避免与已启用条目重复注入 ──
    const allEntries = await getWorldbook(worldbookName);
    const matchedDisabledEntries = matched
      ? allEntries.filter(entry => entry.enabled === false && isEntryForCountry(entry.name || '', matched))
      : [];

    // ── 取消旧注入 ──
    if (_uninjectCurrent) {
      _uninjectCurrent();
      _uninjectCurrent = null;
    }

    // ── 国家已识别但其世界书条目均由酒馆原生启用时：仅清除旧国家注入，不再误注「未识别荒野」提示 ──
    if (matched && matchedDisabledEntries.length === 0) {
      _lastInjectedCountry = countryName;
      _hasInjectedState = true;
      console.log(`📌 [动态关键词控制器] ${countryName} | 条目均已原生启用，跳过重复注入`);
      return;
    }

    // ── 拼接注入内容 ──
    let injectContent: string;
    let logCountry: string;

    if (matchedDisabledEntries.length > 0) {
      injectContent = matchedDisabledEntries
        .map(entry => {
          const header = `【${entry.name}】`;
          return `${header}\n${entry.content}`;
        })
        .join('\n\n');
      logCountry = countryName!;
    } else {
      injectContent = DEFAULT_INJECT_CONTENT;
      logCountry = '未识别区域';
    }

    // ── 执行新注入 ──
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

    _uninjectCurrent = result.uninject;
    _lastInjectedCountry = countryName;
    _hasInjectedState = true;

    const matchedCount = matchedDisabledEntries.length;
    console.log(
      `📌 [动态关键词控制器] ${logCountry} | 读取 ${matchedCount} 条已关闭的条目 | 已注入提示词`,
    );
  } catch (error) {
    console.error('❌ [动态关键词控制器] 注入失败:', error);
  }
}

// ═══════════════════════════════════════════════
// 生命周期与事件绑定
// ═══════════════════════════════════════════════

$(() => {
  const _eventStops: Array<{ stop?: () => void }> = [];
  let _disposed = false;

  waitGlobalInitialized('Mvu')
    .then(async () => {
      if (_disposed) return;
      console.log('✅ [动态关键词控制器] MVU 框架已就绪');

      // ── 等待变量数据就绪 ──
      await new Promise<void>(resolve => {
        const check = () => {
          if (_disposed) return resolve();
          try {
            const data = Mvu.getMvuData({ type: 'message', message_id: 'latest' });
            if (data?.stat_data != null) return resolve();
          } catch {
            // ignore
          }
          setTimeout(check, 500);
        };
        check();
      });

      if (_disposed) return;
      console.log('✅ [动态关键词控制器] 变量数据已就绪');

      // ── 首次注入 ──
      await injectCountryWorldbook();

      // ── 在每次 AI 生成前注入（保证提示词始终包含当前地点的世界书信息） ──
      _eventStops.push(
        eventOn(tavern_events.GENERATION_AFTER_COMMANDS, async () => {
          await injectCountryWorldbook();
        }),
      );

      // ── 监听 MVU 变量更新，优先读取回调 variables 中的最新 stat_data ──
      _eventStops.push(
        eventOn(Mvu.events.VARIABLE_UPDATE_ENDED, async (variables?: any) => {
          const oldCountry = _lastInjectedCountry;
          await injectCountryWorldbook(variables?.stat_data);
          if (oldCountry !== _lastInjectedCountry) {
            console.log(
              `🔄 [动态关键词控制器] 地点变更: "${oldCountry || '未知'}" → "${_lastInjectedCountry || '未知'}"`,
            );
          }
        }),
      );

      // ── 切换聊天时清空缓存与旧注入，防止跨聊天串台 ──
      if (tavern_events.CHAT_CHANGED) {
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

  // ── 卸载时清理注入与全部监听 ──
  $(window).on('pagehide', () => {
    _disposed = true;
    for (const h of _eventStops.splice(0)) {
      try {
        h?.stop?.();
      } catch {
        // ignore
      }
    }
    clearCurrentInjection();
    console.log('👋 [动态关键词控制器] 已卸载');
  });
});
