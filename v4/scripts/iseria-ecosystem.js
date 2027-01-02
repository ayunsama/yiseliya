/**
 * Iseria 4.0 Dynamic Ecosystem Engine (NPC Spatial Schedule + Companion Coupling + Regional Rumors)
 * 依赖 IseriaCore：
 *   1. 全大陆核心预设 NPC 四时段昼夜建筑级日程（清晨/午后/黄昏/深夜）
 *   2. 实时融合 stat_data.同伴 与 stat_data.主要NPC 的存档精确位置（玩家剧情位置永远高于默认日程）
 *   3. 维护 stat_data.$flags.ecoRoster（供世界书四级 EJS 触发器与交互地图 4.0 双向共享）
 *   4. 随日期推进与紧张度按当前所在势力低频生成不重复的地域传闻（前传/终焉IF自动休眠）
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

  // 四时段标准化：morning(清晨) / noon(午后) / dusk(黄昏) / night(深夜)
  // 注意：dusk 先匹配含「入夜」的薄暮词，再匹配 night，避免「入夜」被「夜」抢先命中
  function resolveTimeSlot(timeText) {
    const t = String(timeText || '');
    if (/黄昏|傍晚|日落|薄暮|晚霞|入夜/.test(t)) return 'dusk';
    if (/深夜|午夜|凌晨|子夜|夜深|半夜|晚间|夜/.test(t)) return 'night';
    if (/午|正午|下午|晌午|白昼|白天/.test(t)) return 'noon';
    return 'morning';
  }

  function isAlternateTimeline(sd) {
    if (!sd || typeof sd !== 'object') return false;
    const w = sd.世界 || {};
    return !!(w.前传开启 || sd.前传DLC || w.终焉纪元IF线 || sd.终焉纪元IF线);
  }

  /**
   * 预设 NPC 昼夜建筑日程表
   * 格式: { name, role, city, schedules: { morning, noon, dusk, night } }
   */
  const NPC_SCHEDULES = [
    // ── 阿尔比恩王国 · 坎特伯里 / 格洛斯特 ──
    { name: '本尼迪克图斯十三世', role: '圣光教皇', city: '坎特伯里', schedules: { morning: '圣光大教堂（教皇领·圣都）', noon: '圣光大教堂（教皇领·圣都）', dusk: '圣光大教堂（教皇领·圣都）', night: '圣光大教堂（教皇领·圣都）' } },
    { name: '加雷斯·兰斯洛特', role: '圣殿骑士团长', city: '坎特伯里', schedules: { morning: '圣殿演武场', noon: '圣光大教堂（教皇领·圣都）', dusk: '圣光大教堂（教皇领·圣都）', night: '圣光大教堂（教皇领·圣都）' } },
    { name: '安塞姆', role: '枢机大主教', city: '坎特伯里', schedules: { morning: '枢机审判庭', noon: '圣光大教堂（教皇领·圣都）', dusk: '枢机审判庭', night: '圣光大教堂（教皇领·圣都）' } },
    { name: '亨利·阿尔比恩', role: '王储', city: '坎特伯里', schedules: { morning: '狮心王宫', noon: '狮心王宫', dusk: '狮心王宫', night: '狮心王宫' } },
    { name: '兰斯·加兰德', role: '皇家禁卫军团长', city: '坎特伯里', schedules: { morning: '圣殿演武场', noon: '狮心王宫', dusk: '狮心王宫', night: '狮心王宫' } },
    { name: '爱丽丝·阿尔比恩', role: '阿尔比恩幼女', city: '坎特伯里', schedules: { morning: '狮心王宫', noon: '白银十字医院', dusk: '黄金秤集市', night: '狮心王宫' } },
    { name: '伊丽莎白·阿尔比恩', role: '南境侯爵夫人', city: '坎特伯里', schedules: { morning: '黄金秤集市', noon: '狮心王宫', dusk: '旧钟旅店', night: '狮心王宫' } },
    { name: '理查德·阿尔比恩', role: '西境军团指挥官', city: '坎特伯里', schedules: { morning: '圣殿演武场', noon: '圣殿演武场', dusk: '狮心王宫', night: '狮心王宫' } },
    { name: '尤瑟', role: '王室老暗卫', city: '坎特伯里', schedules: { morning: '圣殿演武场', noon: '黄金秤集市', dusk: '旧钟旅店', night: '狮心王宫' } },
    { name: '老塞顿', role: '王都公会总管', city: '坎特伯里', schedules: { morning: '王都冒险者公会', noon: '王都冒险者公会', dusk: '旧钟旅店', night: '旧钟旅店' } },
    { name: '艾琳', role: '旧钟旅店掌柜', city: '坎特伯里', schedules: { morning: '黄金秤集市', noon: '旧钟旅店', dusk: '旧钟旅店', night: '旧钟旅店' } },
    { name: '亚瑟·格洛斯特', role: '西境大公爵', city: '格洛斯特', schedules: { morning: '格洛斯特公爵堡', noon: '西境军团校场', dusk: '格洛斯特公爵堡', night: '格洛斯特公爵堡' } },

    // ── 奥尔德南帝国 · 艾森格拉德 / 瓦尔海姆 / 格伦茨堡 ──
    { name: '弗里德里希三世', role: '奥尔德南皇帝', city: '艾森格拉德', schedules: { morning: '铁冠宫', noon: '铁冠宫', dusk: '铁冠宫', night: '铁冠宫' } },
    { name: '艾莉卡·冯·艾森', role: '第一师团长·勇者候选', city: '艾森格拉德', schedules: { morning: '铁冠宫', noon: '冒险者公会总部', dusk: '钢铁钟楼广场', night: '上城季风结界区' } },
    { name: '维克托·冯·施泰因贝克', role: '帝国枢密大臣', city: '艾森格拉德', schedules: { morning: '铁冠宫', noon: '上城季风结界区', dusk: '红狮商会总栈', night: '上城季风结界区' } },
    { name: '尤里乌斯·范·施泰因', role: '断剑卫首领', city: '艾森格拉德', schedules: { morning: '中央魔动列车总站', noon: '下城排烟工坊区', dusk: '红狮商会总栈', night: '铁冠宫' } },
    { name: '克劳斯·里希特', role: '军神殿主祭', city: '艾森格拉德', schedules: { morning: '钢铁钟楼广场', noon: '下城排烟工坊区', dusk: '旧战场遗门', night: '铁冠宫' } },
    { name: '伊尔莎', role: '魔导研究院主任', city: '瓦尔海姆', schedules: { morning: '研究院核心区', noon: '晶化铸造流水线', dusk: '净化法阵塔', night: '研究院核心区' } },
    { name: '海因茨·冯·格伦茨', role: '东线要塞司令', city: '格伦茨堡', schedules: { morning: '三重魔导炮城墙', noon: '前线指挥总堡', dusk: '伤兵收容营', night: '前线指挥总堡' } },

    // ── 卡兰蒂亚合众城邦 · 梅萨利亚 / 阿尔卡纳 ──
    { name: '马可·奥里安尼', role: '商业议会议长', city: '梅萨利亚', schedules: { morning: '上城商会宅邸区', noon: '上城商会宅邸区', dusk: '主港大灯塔', night: '上城商会宅邸区' } },
    { name: '黛芙妮', role: '自由港线人', city: '梅萨利亚', schedules: { morning: '下城港区市场', noon: '冒险者公会总部', dusk: '下城港区市场', night: '下城港区市场' } },
    { name: '赫克托·巴尔德', role: '公会资深教官', city: '梅萨利亚', schedules: { morning: '冒险者公会总部', noon: '冒险者公会总部', dusk: '下城港区市场', night: '冒险者公会总部' } },
    { name: '洛伦兹', role: '时钟塔学者', city: '阿尔卡纳', schedules: { morning: '时钟塔', noon: '魔导鉴定阁', dusk: '学派联络馆', night: '星象观测塔' } },
    { name: '奥古斯都·塞拉斯', role: '时钟塔首席导师', city: '阿尔卡纳', schedules: { morning: '时钟塔', noon: '时钟塔', dusk: '时钟塔', night: '星象观测塔' } },
    { name: '白烬·第柒序列', role: '自律星象构装体', city: '阿尔卡纳', schedules: { morning: '星象观测塔', noon: '魔导鉴定阁', dusk: '时钟塔', night: '星象观测塔' } },
    { name: '维森特·卡兰德', role: '魔导器鉴定师', city: '阿尔卡纳', schedules: { morning: '魔导鉴定阁', noon: '魔导鉴定阁', dusk: '学派联络馆', night: '魔导鉴定阁' } },

    // ── 其他主要势力核心城市 ──
    { name: '托林·巴拉库兹', role: '矮人大议会议长', city: '铁心城', schedules: { morning: '大议会厅（炉火之上）', noon: '大议会厅（炉火之上）', dusk: '大锻炉', night: '大议会厅（炉火之上）' } },
    { name: '巴尔丁·格朗姆', role: '大锻炉炉主', city: '大锻炉', schedules: { morning: '永燃主熔炉', noon: '公共锻造环台', dusk: '黑麦烈酒饮廊', night: '永燃主熔炉' } },
    { name: '阿图尔·戈尔卡', role: '乌尔加特大汗', city: '乌尔加特牙帐', schedules: { morning: '大汗牙帐（三十六骨柱）', noon: '六大氏族首领牙帐', dusk: '大汗牙帐（三十六骨柱）', night: '大汗牙帐（三十六骨柱）' } },
    { name: '塞西莉亚·法恩迪尔', role: '精灵女王', city: '艾尔希安', schedules: { morning: '星冠殿', noon: '五司办公区', dusk: '星冠殿', night: '星冠殿' } },
    { name: '泽菲洛斯·瑟拉艾洛', role: '邦联首席议长', city: '瑟拉艾洛', schedules: { morning: '天空议事厅', noon: '天空议事厅', dusk: '风核殿（承天之座）', night: '天空议事厅' } },
    { name: '涅瑞雅·穆尔纳', role: '海妖王庭特使', city: '莫尔纳斯', schedules: { morning: '城邦使节驿站', noon: '城邦使节驿站', dusk: '珊瑚石运河街', night: '城邦使节驿站' } },
    { name: '阿奎娅·穆尔纳', role: '珊瑚市领航歌姬', city: '珊瑚市', schedules: { morning: '发光珊瑚街', noon: '发光珊瑚街', dusk: '发光珊瑚街', night: '发光珊瑚街' } },
    { name: '瓦尔特·弗拉克拉', role: '尼弗海姆龙王', city: '霜牙城', schedules: { morning: '七霜座议事厅', noon: '龙息炉', dusk: '龙王石殿', night: '龙王石殿' } },
    { name: '瓦伦·弗拉克拉', role: '寒铁镇守炉长', city: '寒铁镇', schedules: { morning: '寒铁镇·中心广场与地标', noon: '风干鲸脂与龙骨工棚', dusk: '兽皮雪橇停驻站', night: '寒铁镇·中心广场与地标' } },
  ];

  // 各势力动态地域传闻池（随时间/紧张度低频推送，防重）
  const REGIONAL_RUMORS = {
    '阿尔比恩王国': [
      '黄金秤集市近日流传：西境公爵的铁矿商队在切尔滕纳姆多缴了三成过路税，军粮车队夜行次数明显增多。',
      '白崖修道院的钟声昨夜连敲七响，据说枢机审判庭正暗中核查一批流入王都的异端星象手抄本。',
      '旧钟旅店的佣兵议论：坎特河上游水位异常下降，艾文顿的磨坊主正高价雇人护送粮船。',
    ],
    '奥尔德南帝国': [
      '中央魔动列车总站清晨晚点半个钟头，东线运往格伦茨堡的重炮车厢被临时加挂了三节。',
      '瓦尔海姆下城传出风声：一批未经检印的灰蓝晶核在黑市流出，工务监察所正在全城盘查。',
      '克洛恩港昨晚靠岸一艘满载乌尔坎原矿的装甲船，水手酒馆里都在传新大陆海岸线出现了蜥蜴种斥候。',
    ],
    '卡兰蒂亚合众城邦': [
      '梅萨利亚主港今晨挂起双蓝旗：来自奥里安与诺瓦港的香料快船同时入港，下城拍卖行通宵亮灯。',
      '阿尔卡纳时钟塔的七号齿轮昨夜停摆了十三秒，学派联络馆的学徒们正四处搜罗高纯星尘。',
      '拉庞沉钟回廊外围又有探险队听见了无声钟鸣，冒险者公会已将深层护送悬赏上调了两成。',
    ],
    '阿尔卡纳': [
      '阿尔卡纳时钟塔的七号齿轮昨夜停摆了十三秒，学派联络馆的学徒们正四处搜罗高纯星尘。',
      '秘迹港清晨运抵一箱来自新大陆的未知魔导残片，魔导鉴定阁门外排起了学者长队。',
    ],
    '多尔海姆': [
      '大锻炉今晨炉火泛起罕见的青白色，铁心城行会匠师们断言今年会有秘银新脉贯通。',
      '铁门镇的骡马商队回报，北坡雪崩封住了半条旧道，矮人护路队正连夜爆破清雪。',
    ],
    '尼弗海姆': [
      '霜牙城龙息炉的外环冰层出现细微裂纹，七霜座已派出猎团沿祖灵冰原巡查魔潮渗漏。',
      '寒铁镇的雪橇驿馆刚迎来一批矮人火酒商队，两族工匠正就寒铁锭换购价吵得不可开交。',
    ],
    '希尔凡蒂尔': [
      '艾尔希安星冠殿外的林雾今早比往常浓重，五司巡林客在渊蚀根冠外围发现了枯萎银叶。',
    ],
    '艾瑟尔邦联': [
      '瑟拉艾洛的高空季风提早转向，风港台地的浮艇班次临时改道绕开雷暴云带。',
    ],
    '乌尔加特汗国': [
      '西北草原的狼群提早南迁，狼牙关的斥候回报戈壁深处出现了不明火光。',
    ],
    '涅瑞廷': [
      '莫尔纳斯潮汐岛迎来大潮，珊瑚市的发光珍珠产量暴涨，卡兰蒂亚商船在港外排起长队。',
    ],
    '莫尔加纳': [
      '铁锚营的警戒钟连响三声，外缘潮息带的魔雾浓度正在缓慢爬升，前哨斥候已全面召回。',
    ],
    '乌尔坎': [
      '新梅萨利亚港口的殖民公司张贴了新告示：高薪招募熟悉蓝光谷雨林水路的向导与护卫。',
    ],
  };

  function isDeadActor(actor) {
    if (!actor || typeof actor !== 'object') return false;
    if (actor.alive === false) return true;
    const statusText = [actor.存亡, actor.状态, actor.基础状态 && actor.基础状态.自身状态]
      .filter((x) => typeof x === 'string')
      .join(' ');
    return /已故|死亡|去世|阵亡|殒命/.test(statusText);
  }

  function extractExplicitLocation(actor) {
    if (!actor || typeof actor !== 'object') return { city: '', building: '', following: false };
    const rawCity = String(actor.所在城市 || actor.当前城市 || actor.当前位置 || actor.位置 || '').trim();
    const rawBld = String(actor.所在地点 || actor.当前地点 || actor.所在建筑 || actor.建筑 || '').trim();
    const state = String(actor.状态 || actor.同行状态 || '').trim();
    const following = /同行|随行|在队|跟随|身边/.test(state) || (!rawCity && !rawBld);
    return { city: rawCity, building: rawBld, following };
  }

  /**
   * 聚合某座城市的完整建筑级人物分布（优先读取存档中同伴/主要NPC实时位置，再叠加昼夜日程）
   */
  function getCityRoster(statData, cityName, timeTextOverride) {
    const sd = statData || {};
    const w = sd.世界 || {};
    const city = String(cityName || '').trim();
    if (!city) return { city: '', timeSlot: 'morning', buildings: {} };
    const timeSlot = resolveTimeSlot(timeTextOverride || w.时间);
    const buildings = {};
    const claimedNames = new Set();

    function pushPerson(bld, person) {
      const key = String(bld || '城内流动').trim();
      if (!buildings[key]) buildings[key] = [];
      if (buildings[key].some((p) => p.name === person.name)) return;
      buildings[key].push(person);
    }

    const playerCity = String(w.当前位置 || '');
    const playerBld = String(w.当前地点 || '');

    function getKnownCityBuildings(cityKey) {
      try {
        const localWin = (typeof window !== 'undefined' && window) || root;
        const hostWin = (localWin && localWin.parent && localWin.parent.window) || localWin;
        const sub = (hostWin && hostWin.__ISERIA_SUBMAPS__) || (localWin && localWin.__ISERIA_SUBMAPS__) || (root && root.__ISERIA_SUBMAPS__);
        const tuple = sub && sub.cities && sub.cities[cityKey];
        if (tuple && Array.isArray(tuple[3])) return tuple[3].map((b) => String(b[0] || ''));
      } catch (_e) {}
      return [];
    }

    const knownBlds = getKnownCityBuildings(city);
    const matchKnownBld = (txt) => {
      if (!txt) return '';
      for (const b of knownBlds) {
        if (b && (txt === b || txt.includes(b) || b.includes(txt))) return b;
      }
      return '';
    };

    // 1. 优先融合存档中的「同伴」（含分头行动的独立位置，以及仅在 当前位置 写建筑名的兼容情况）
    if (sd.同伴 && typeof sd.同伴 === 'object') {
      for (const [k, comp] of Object.entries(sd.同伴)) {
        if (!comp || typeof comp !== 'object' || isDeadActor(comp)) continue;
        const name = String(comp.姓名 || (comp.基础信息 && comp.基础信息.姓名) || k).trim();
        claimedNames.add(name);
        const loc = extractExplicitLocation(comp);
        const cityOnlyBld = (!loc.building && loc.city && !loc.city.includes(city)) ? matchKnownBld(loc.city) : '';
        if (loc.city && loc.city.includes(city)) {
          pushPerson(loc.building || '城内流动', { name, role: String(comp.身份 || '同伴'), kind: 'companion', split: true });
        } else if (cityOnlyBld) {
          pushPerson(cityOnlyBld, { name, role: String(comp.身份 || '同伴'), kind: 'companion', split: cityOnlyBld !== playerBld });
        } else if (!loc.city && loc.building && playerCity.includes(city)) {
          pushPerson(loc.building, { name, role: String(comp.身份 || '同伴'), kind: 'companion', split: loc.building !== playerBld });
        } else if (loc.following && playerCity.includes(city)) {
          pushPerson(playerBld || '城内流动', { name, role: String(comp.身份 || '同行同伴'), kind: 'companion', split: false });
        }
      }
    }

    // 2. 融合存档中「主要NPC」的实时位置
    if (sd.主要NPC && typeof sd.主要NPC === 'object') {
      for (const [k, npc] of Object.entries(sd.主要NPC)) {
        if (!npc || typeof npc !== 'object' || isDeadActor(npc)) continue;
        const name = String(npc.姓名 || k).trim();
        const loc = extractExplicitLocation(npc);
        if (loc.city || loc.building) {
          claimedNames.add(name);
          if (loc.city.includes(city) || (!loc.city && playerCity.includes(city))) {
            pushPerson(loc.building || '城内流动', {
              name,
              role: String(npc.身份 || npc.关系 || '主要人物'),
              kind: 'saved_npc',
            });
          }
        }
      }
    }

    // 3. 若非前传/非终焉IF，叠加预设 NPC 的四时段昼夜日程（不覆盖已被存档明确移动或已入队的角色）
    if (!isAlternateTimeline(sd)) {
      for (const row of NPC_SCHEDULES) {
        if (row.city !== city) continue;
        const shortName = row.name.split(/[·・\s]/)[0];
        if (claimedNames.has(row.name) || claimedNames.has(shortName)) continue;
        // 检查主要NPC中是否已记录其阵亡
        const saved = sd.主要NPC && (sd.主要NPC[row.name] || sd.主要NPC[shortName]);
        if (saved && isDeadActor(saved)) continue;
        const bld = (row.schedules && row.schedules[timeSlot]) || row.schedules.morning;
        pushPerson(bld, { name: row.name, role: row.role, kind: 'canon_npc' });
      }
    }

    return { city, timeSlot, buildings };
  }

  function getBuildingPeople(statData, cityName, buildingName, timeTextOverride) {
    const roster = getCityRoster(statData, cityName, timeTextOverride);
    if (!buildingName) return [];
    const target = String(buildingName).trim();
    if (roster.buildings[target]) return roster.buildings[target];
    // 宽松前缀/包含匹配（如 圣光大教堂 匹配 圣光大教堂（教皇领·圣都））
    for (const [k, list] of Object.entries(roster.buildings)) {
      if (k.includes(target) || target.includes(k)) return list;
    }
    return [];
  }

  function detectCurrentCityName(statData) {
    const w = (statData && statData.世界) || {};
    const text = [w.当前位置, w.当前地点].filter(Boolean).join(' ');
    if (!text) return '';
    // 优先匹配全大陆 126 城列表（若已加载 __ISERIA_SUBMAPS__）
    let allCities = [];
    try {
      const localWin = (typeof window !== 'undefined' && window) || root;
      const hostWin = (localWin && localWin.parent && localWin.parent.window) || localWin;
      const sub = (hostWin && hostWin.__ISERIA_SUBMAPS__) || (localWin && localWin.__ISERIA_SUBMAPS__) || (root && root.__ISERIA_SUBMAPS__);
      if (sub && sub.cities) allCities = Object.keys(sub.cities);
    } catch (_e) {}
    if (!allCities.length) {
      allCities = Array.from(new Set(NPC_SCHEDULES.map((x) => x.city)));
    }
    allCities.sort((a, b) => b.length - a.length);
    for (const c of allCities) {
      if (text.includes(c)) return c;
    }
    // 兼容通用别名
    if (/王都|圣都|大圣堂|狮心王宫/.test(text)) return '坎特伯里';
    if (/帝都|铁冠宫/.test(text)) return '艾森格拉德';
    if (/时钟塔/.test(text)) return '阿尔卡纳';
    return String(w.当前位置 || '').split(/[·・/\s\-—]/).pop() || '';
  }

  /**
   * 执行一次生态时钟推进（纯原地更新 statData，返回 { changed, roster, rumorAdded }）
   */
  function tickEcosystem(statData, core) {
    if (!statData || typeof statData !== 'object') return { changed: false };
    const w = statData.世界 || (statData.世界 = {});
    const flags = statData.$flags || (statData.$flags = {});
    const city = detectCurrentCityName(statData);
    const timeSlot = resolveTimeSlot(w.时间);
    const dateStr = String(w.日期 || '').trim();

    const roster = getCityRoster(statData, city, w.时间);
    const nextSnapshot = {
      city: roster.city,
      timeSlot: roster.timeSlot,
      buildings: roster.buildings,
      date: dateStr,
    };
    const prevJson = JSON.stringify(flags.ecoRoster || null);
    const nextJson = JSON.stringify(nextSnapshot);
    let changed = prevJson !== nextJson;
    if (changed) {
      flags.ecoRoster = nextSnapshot;
    }

    // 跨日地域传闻（非前传/非终焉IF，且仅在日期真正推进时低频触发 1 条，防刷屏）
    let rumorAdded = null;
    if (!isAlternateTimeline(statData) && dateStr && flags.ecoLastRumorDate && flags.ecoLastRumorDate !== dateStr) {
      const country = core && core.rules ? core.rules.matchCountry([w.当前位置, w.当前地点].join(' ')) : null;
      const pool = country && REGIONAL_RUMORS[country.name];
      if (pool && pool.length) {
        if (!w.世界见闻 || typeof w.世界见闻 !== 'object') w.世界见闻 = { 世界概况: '', 动态新闻: {} };
        if (!w.世界见闻.动态新闻 || typeof w.世界见闻.动态新闻 !== 'object') w.世界见闻.动态新闻 = {};
        const newsBox = w.世界见闻.动态新闻;
        const existingValues = new Set(Object.values(newsBox).map((v) => String(v && (v.内容 || v) || '')));
        const pick = pool.find((line) => !existingValues.has(line));
        if (pick) {
          const newsKey = `地域见闻·${country.name}（${dateStr}）`;
          newsBox[newsKey] = pick;
          // 限容：动态新闻最多保留最近 12 条，避免上下文膨胀
          const keys = Object.keys(newsBox);
          if (keys.length > 12) {
            for (const oldKey of keys.slice(0, keys.length - 12)) {
              delete newsBox[oldKey];
            }
          }
          rumorAdded = { key: newsKey, text: pick };
          changed = true;
        }
      }
    }
    if (dateStr && flags.ecoLastRumorDate !== dateStr) {
      flags.ecoLastRumorDate = dateStr;
      changed = true;
    }

    return { changed, roster: nextSnapshot, rumorAdded };
  }

  function mountEcosystem() {
    const core = getCore();
    if (!core) return null;

    const unbinders = [];
    core.modules.register('ecosystem', () => {
      for (const off of unbinders.splice(0)) {
        try { off(); } catch (_e) {}
      }
    });

    let ticking = false;

    // 在 VARIABLE_UPDATE_ENDED 事件链内直接原地修改传入的 variables.stat_data，零二次异步写竞态
    function handleMvuUpdateEnded(variables) {
      if (ticking || core.env.isNonRp()) return;
      const sd = variables && variables.stat_data;
      if (!sd || typeof sd !== 'object') return;
      ticking = true;
      try {
        const res = tickEcosystem(sd, core);
        if (res.changed) {
          core.bus.emit('eco:updated', res.roster);
        }
      } catch (err) {
        console.warn('[IseriaEcosystem] inline tick error:', err);
      } finally {
        ticking = false;
      }
    }

    async function runTick(reason) {
      if (ticking || core.env.isNonRp()) return;
      ticking = true;
      try {
        await core.mvu.mutate('ecosystem:' + reason, (sd) => {
          const res = tickEcosystem(sd, core);
          if (!res.changed) return false;
          core.bus.emit('eco:updated', res.roster);
          return res;
        });
      } catch (err) {
        console.warn('[IseriaEcosystem] tick error:', err);
      } finally {
        ticking = false;
      }
    }

    const eventOnFn =
      (typeof eventOn === 'function' && eventOn) ||
      (core.env.win && typeof core.env.win.eventOn === 'function' && core.env.win.eventOn) ||
      null;
    const eventOffFn =
      (typeof eventRemoveListener === 'function' && eventRemoveListener) ||
      (core.env.win && typeof core.env.win.eventRemoveListener === 'function' && core.env.win.eventRemoveListener) ||
      null;

    function bindEv(ev, fn) {
      if (!eventOnFn) return;
      try {
        const ret = eventOnFn(ev, fn);
        if (ret && typeof ret.stop === 'function') unbinders.push(() => ret.stop());
        else if (typeof ret === 'function') unbinders.push(ret);
        else if (eventOffFn) unbinders.push(() => eventOffFn(ev, fn));
      } catch (_e) {}
    }

    const mvuEv = (typeof Mvu !== 'undefined' && Mvu.events && Mvu.events.VARIABLE_UPDATE_ENDED) || 'mag_variable_update_ended';
    bindEv(mvuEv, handleMvuUpdateEnded);
    bindEv('chat_id_changed', () => {
      // 切换聊天仅广播刷新视图，不盲目写楼层
      const r = core.mvu.read({ preferLatest: true, walkBack: true, allowChatFallback: false });
      if (r && r.statData) {
        const city = detectCurrentCityName(r.statData);
        if (city) core.bus.emit('eco:updated', getCityRoster(r.statData, city));
      }
    });

    const api = {
      NPC_SCHEDULES,
      REGIONAL_RUMORS,
      resolveTimeSlot,
      getCityRoster,
      getBuildingPeople,
      detectCurrentCityName,
      tickEcosystem,
      handleMvuUpdateEnded,
      runTick,
    };
    core.ecosystem = api;
    return api;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      mountEcosystem,
      NPC_SCHEDULES,
      REGIONAL_RUMORS,
      resolveTimeSlot,
      getCityRoster,
      getBuildingPeople,
      detectCurrentCityName,
      tickEcosystem,
    };
  } else {
    mountEcosystem();
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));
