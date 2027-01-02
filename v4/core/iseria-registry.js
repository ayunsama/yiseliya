/**
 * Iseria 4.0 Unified Rule & Asset Registry (Single Source of Truth)
 * 供 IseriaCore、升级/检定/势力/状态栏/交互地图/渲染引擎统一消费。
 */
(function (root) {
  'use strict';

  const REGISTRY = {
    version: '4.0.0',

    mirrors: {
      ui: [
        'https://cdn.jsdelivr.net/gh/ayunsama/iseria-ui@main/',
        'https://fastly.jsdelivr.net/gh/ayunsama/iseria-ui@main/',
        'https://testingcf.jsdelivr.net/gh/ayunsama/iseria-ui@main/',
      ],
      web: [
        'https://cdn.jsdelivr.net/gh/ayunsama/iseria-web@main/adventure/',
        'https://fastly.jsdelivr.net/gh/ayunsama/iseria-web@main/adventure/',
        'https://testingcf.jsdelivr.net/gh/ayunsama/iseria-web@main/adventure/',
        'https://ayunsama.github.io/iseria-web/adventure/',
      ],
    },

    ranks: [
      { min: 1, max: 4, rank: '普通', hpMult: 1.0, checkBonus: 0 },
      { min: 5, max: 8, rank: '超凡', hpMult: 1.2, checkBonus: 2 },
      { min: 9, max: 12, rank: '精英', hpMult: 1.4, checkBonus: 4 },
      { min: 13, max: 16, rank: '史诗', hpMult: 1.6, checkBonus: 6 },
      { min: 17, max: 20, rank: '传说', hpMult: 1.8, checkBonus: 8 },
      { min: 21, max: Infinity, rank: '神话', hpMult: 2.0, checkBonus: 10 },
    ],

    // 兼容传统/叙事等阶名称到检定加值的映射
    rankCheckBonusMap: {
      '普通': 0, '黑铁': 1, '超凡': 2, '青铜': 3,
      '精英': 4, '白银': 5, '史诗': 6, '黄金': 7,
      '传说': 8, '传奇': 8, '神话': 10, '半神': 10, '神明': 12,
    },

    rankHpMultMap: {
      '普通': 1.0, '超凡': 1.2, '精英': 1.4, '史诗': 1.6, '传说': 1.8, '神话': 2.0,
    },

    attrCanonicalKeys: ['力量', '敏捷', '体质', '智力', '感知', '魅力'],

    attrAliases: {
      '力量': '力量', '力': '力量', 'str': '力量', 'strength': '力量', '武力': '力量', '体魄': '力量',
      '敏捷': '敏捷', '敏': '敏捷', 'dex': '敏捷', 'dexterity': '敏捷', '身手': '敏捷', '灵巧': '敏捷',
      '体质': '体质', '体': '体质', 'con': '体质', 'constitution': '体质', '耐力': '体质', '生命': '体质',
      '智力': '智力', '智': '智力', 'int': '智力', 'intelligence': '智力', '学识': '智力', '奥术': '智力', '知识': '智力',
      '感知': '感知', '感': '感知', 'wis': '感知', 'wisdom': '感知', '洞察': '感知', '直觉': '感知', '精神': '感知',
      '魅力': '魅力', '魅': '魅力', 'cha': '魅力', 'charisma': '魅力', '交涉': '魅力', '威望': '魅力', '说服': '魅力',
    },

    diceOrder: { d4: 1, d5: 1.5, d6: 2, d8: 3, d10: 4, d12: 5 },

    streamFamilies: [
      '元素法师', '符文师', '塑能师', '死灵法师', '召唤师',
      '魔导技师', '精灵术士', '药剂师', '圣光法师', '邪术师',
    ],

    styleGrowth: {
      '武技': { HP: 'd10', SP: 'd8', sp: 4, 风格: '武技' },
      '魔法': { HP: 'd6', MP: 'd8', sp: 5, 风格: '魔法' },
      '神术': { HP: 'd8', MP: 'd6', sp: 4, mpKey: 'wis', 风格: '神术' },
      '混合': { HP: 'd8', SP: 'd6', MP: 'd4', sp: 4, 风格: '混合' },
    },

    beastKeywords: [
      { job: '巨龙', keywords: ['龙', '蛇', '蜥蜴'] },
      { job: '古树', keywords: ['树', '木', '森', '藤', '枝'] },
      { job: '魔兽', keywords: ['兽', '狼', '狐', '熊', '虎', '狮', '豹', '鹰', '雕', '犬', '马', '鹿', '猿', '猴', '猫', '牛', '羊', '猪'] },
    ],

    jobGrowth: {
      '战士': { HP: 'd10', SP: 'd6', sp: 4 },
      '骑士': { HP: 'd10', SP: 'd6', sp: 3 },
      '猎人': { HP: 'd8', SP: 'd4', sp: 4 },
      '斥候': { HP: 'd8', SP: 'd4', sp: 5 },
      '狂战士': { HP: 'd12', SP: 'd8', sp: 3 },
      '战团武士': { HP: 'd10', SP: 'd8', sp: 3 },
      '猎手': { HP: 'd8', SP: 'd4', sp: 4 },
      '荒径猎手': { HP: 'd8', SP: 'd4', sp: 4 },
      '狂战团武士': { HP: 'd12', SP: 'd10', sp: 3 },
      '元素法师': { HP: 'd6', MP: 'd6', sp: 5 },
      '符文师': { HP: 'd6', MP: 'd6', sp: 5 },
      '塑能师': { HP: 'd6', MP: 'd8', sp: 5 },
      '死灵法师': { HP: 'd6', MP: 'd6', sp: 4 },
      '召唤师': { HP: 'd6', MP: 'd6', sp: 5 },
      '魔导技师': { HP: 'd6', MP: 'd6', sp: 5 },
      '德鲁伊': { HP: 'd8', MP: 'd6', sp: 3 },
      '精灵术士': { HP: 'd6', MP: 'd6', sp: 5 },
      '药剂师': { HP: 'd6', sp: 5 },
      '圣光法师': { HP: 'd6', MP: 'd6', sp: 4 },
      '神官': { HP: 'd8', MP: 'd6', sp: 4, mpKey: 'wis' },
      '圣殿骑士': { HP: 'd8', MP: 'd4', sp: 3, mpKey: 'wis' },
      '祭司': { HP: 'd8', MP: 'd6', sp: 4, mpKey: 'wis' },
      '魔剑士': { HP: 'd8', SP: 'd6', MP: 'd4', sp: 4 },
      '连撞卫士': { HP: 'd12', SP: 'd8', sp: 3 },
      '绒毛骑士': { HP: 'd10', SP: 'd8', sp: 3 },
      '寻草射手': { HP: 'd8', MP: 'd6', sp: 4 },
      '咩语神官': { HP: 'd8', MP: 'd8', sp: 4 },
      '邪术师': { HP: 'd6', MP: 'd8', sp: 3 },
      '魔兽使': { HP: 'd8', SP: 'd6', MP: 'd4', sp: 4, mpKey: 'wis' },
      '驭械术士': { HP: 'd8', MP: 'd6', sp: 4 },
      // 见习 / 学徒职业
      '学徒': { HP: 'd6', sp: 2 },
      '战士学徒': { HP: 'd8', SP: 'd4', sp: 2 },
      '骑士学徒': { HP: 'd8', SP: 'd4', sp: 2 },
      '猎人学徒': { HP: 'd6', SP: 'd4', sp: 2 },
      '斥候学徒': { HP: 'd6', SP: 'd4', sp: 2 },
      '法师学徒': { HP: 'd4', MP: 'd4', sp: 2 },
      '德鲁伊学徒': { HP: 'd6', MP: 'd4', sp: 2 },
      '神官学徒': { HP: 'd6', MP: 'd4', sp: 2, mpKey: 'wis' },
      '魔剑士学徒': { HP: 'd6', SP: 'd4', MP: 'd4', sp: 2 },
      '驭械术士学徒': { HP: 'd6', SP: 'd4', MP: 'd4', sp: 2 },
      '无职业': { HP: 'd6' },
      // 大炎龙朝职业
      '炎术士': { HP: 'd6', MP: 'd8', sp: 5 },
      '炎脉武士': { HP: 'd10', SP: 'd6', sp: 4 },
      '铁冠卫': { HP: 'd12', SP: 'd8', sp: 3 },
      '炎祖祭司': { HP: 'd8', MP: 'd6', sp: 4 },
      // 终焉纪元 IF 线职业
      '不死人': { HP: 'd10', SP: 'd5', sp: 3 },
      // 契约兽成长
      '巨龙': { HP: 'd12', MP: 'd8', SP: 'd10', sp: 0 },
      '古树': { HP: 'd12', MP: 'd10', sp: 0 },
      '魔兽': { HP: 'd8', MP: 'd6', SP: 'd6', sp: 0 },
      '契约兽': { HP: 'd8', MP: 'd6', SP: 'd6', sp: 0 },
    },

    // 三级优先级地理国家索引：1) 精确国名 → 2) 专有别名(长度降序) → 3) 泛称兜底别名
    countries: [
      {
        id: 'albion',
        name: '阿尔比恩王国',
        aliases: ['阿尔比恩', '坎特伯里', '格洛斯特', '林登', '哈沃德', '兰开斯特堡', '白崖', '艾文顿', '索尔兹伯里', '布莱顿', '韦克斯福德', '铁关堡', '灰石镇', '切尔滕纳姆', '灰沼镇', '黑石堡'],
        fallbackAliases: ['王都', '圣都', '东境', '西境', '南境', '北境'],
        entryNames: ['势力/阿尔比恩王国/历史脉络', '势力/阿尔比恩王国/秘库', '地点/阿尔比恩王国'],
      },
      {
        id: 'arcana',
        name: '阿尔卡纳',
        aliases: ['时钟塔', '秘迹港'],
        entryNames: ['地点/阿尔卡纳'],
      },
      {
        id: 'morgana',
        name: '莫尔加纳',
        aliases: ['铁锚营', '蚀骨域', '黯渊', '潮息带', '第七站', '魔王巢穴'],
        entryNames: ['地点/莫尔加纳', '世界/莫尔加纳'],
      },
      {
        id: 'ulkan',
        name: '乌尔坎',
        aliases: ['新大陆', '新梅萨利亚', '帝国堡', '蓝光谷', '希索拉坎', '泥心城', '赤岩城', '库库尔坎', '克洛索坎', '沉木城', '蜥蜴种帝国'],
        entryNames: ['地点/乌尔坎', '势力/乌尔坎', '世界/乌尔坎'],
      },
      {
        id: 'kallantia',
        name: '卡兰蒂亚合众城邦',
        aliases: ['卡兰蒂亚', '合众城邦', '梅萨利亚', '费里亚', '诺瓦港', '翡翠港', '奥里安', '拉庞', '科莫', '月牙镇', '南海岬灯塔'],
        entryNames: ['势力/卡兰蒂亚合众城邦/历史脉络', '地点/卡兰蒂亚合众城邦'],
      },
      {
        id: 'empire',
        name: '奥尔德南帝国',
        aliases: ['奥尔德南', '艾森格拉德', '瓦尔海姆', '格伦茨堡', '克洛恩港', '铁冠宫', '黑松镇', '铃兰镇', '布伦纳', '枯井村', '帝国'],
        entryNames: ['势力/奥尔德南帝国/历史脉络', '地点/奥尔德南帝国'],
      },
      {
        id: 'urgat',
        name: '乌尔加特汗国',
        aliases: ['乌尔加特', '汗国', '牙帐', '风牙镇', '铁角城', '狼牙关', '凯坦'],
        entryNames: ['势力/乌尔加特/历史脉络', '势力/乌尔加特汗国/历史脉络', '地点/乌尔加特汗国'],
      },
      {
        id: 'aether',
        name: '艾瑟尔邦联',
        aliases: ['艾瑟尔', '邦联', '瑟拉艾洛', '采晶岛', '风港', '鹰巢镇', '星风岛'],
        entryNames: ['势力/艾瑟尔邦联/历史脉络', '地点/艾瑟尔邦联', '势力/艾瑟尔邦联/扩展内容'],
      },
      {
        id: 'silvantir',
        name: '希尔凡蒂尔',
        aliases: ['希尔凡', '精灵', '艾尔希安', '星辉王廷', '渊蚀根冠', '星辉书库', '绿华之庭', '银叶古殿'],
        entryNames: ['势力/希尔凡蒂尔/历史脉络', '地点/希尔凡蒂尔'],
      },
      {
        id: 'dornheim',
        name: '多尔海姆',
        aliases: ['多尔', '铁心城', '大锻炉', '霜脊关', '铁门镇', '铁门关', '碎石镇', '石心关'],
        entryNames: ['势力/多尔海姆/历史脉络', '地点/多尔海姆'],
      },
      {
        id: 'nereitin',
        name: '涅瑞廷',
        aliases: ['涅瑞', '海妖', '潮汐岛', '莫尔纳斯', '珊瑚市', '涅柔斯之眼'],
        entryNames: ['势力/涅瑞廷/历史脉络', '地点/涅瑞廷'],
      },
      {
        id: 'niflheim',
        name: '尼弗海姆',
        aliases: ['尼弗', '极北', '霜牙城', '祖灵冰原', '寒铁镇', '霜穹', '猎火镇'],
        entryNames: ['势力/尼弗海姆/历史脉络', '地点/尼弗海姆'],
      },
    ],

    sceneModes: {
      combat: {
        label: '战斗',
        keywords: ['战斗', '攻击', '挥剑', '施法', '削韧', '先攻', '拔剑', '迎战', '突袭', '交锋', '怪物', '魔物', '敌袭', '决斗', 'BOSS', '魔王'],
      },
      war: {
        label: '国战',
        keywords: ['军团', '攻城', '阵线', '兵力', '士气', '战役', '出征', '野战', '守城', '骑兵冲锋', '军阵'],
      },
      craft: {
        label: '生产',
        keywords: ['锻造', '打铁', '炼金', '制药', '附魔', '铭刻', '合成', '制作装备', '工坊', '熔炉', '炼药', '打造'],
      },
      domain: {
        label: '领地',
        keywords: ['领地', '税率', '内政', '治安', '议会', '筑城', '领民', '国库', '封地', '扩建', '建城', '征兵', '贸易协定'],
      },
      explore: {
        label: '探索',
        keywords: ['迷宫', '遗迹', '秘境', '地牢', '深入', '调查', '潜行', '侦查', '线索', '宝箱', '机关', '出发', '启程', '前往'],
      },
      daily: {
        label: '日常',
        keywords: [],
      },
    },
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = REGISTRY;
  }
  try {
    const localWin = (typeof window !== 'undefined' && window) || root;
    const win = (localWin && localWin.parent && localWin.parent.window) || localWin;
    if (win) win.__ISERIA_REGISTRY__ = REGISTRY;
    if (localWin && localWin !== win) localWin.__ISERIA_REGISTRY__ = REGISTRY;
    if (root && root !== win && root !== localWin) root.__ISERIA_REGISTRY__ = REGISTRY;
  } catch (_e) {
    if (root) root.__ISERIA_REGISTRY__ = REGISTRY;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));
