/**
 * Phase 3 Transform — Minimal Context Worldbook Surgery + Differentiated 2nd-Level Cities + Ecosystem + Preset 5.2
 * 1. 对 id=334 [mvu_update]变量更新规则 实施模块化 EJS 门控（英灵/契约兽/召唤物/敌人按激活态展开）
 * 2. 对重型系统协议（战斗回合协议/NPC敌人输出/生产结算/职业技能树）实施 $flags.sceneMode 场景态门控
 * 3. 修复 英灵/梅贝尔 与 短休长休规则 的无条件常驻，改为按需触发
 * 4. 升级 NPC速览 为「地理聚焦 + 建筑内活态人物联动」版（日常减少 ~65% 无关人物噪音）
 * 5. 导入 Web 端 126 城 [二级地点触发器] 并对 71 个模板腔中小据点实施深度风土差异化重塑 + 绑定 $flags.ecoRoster
 * 6. 挂载 iseria-ecosystem.js 4.0 动态生态脚本
 * 7. 生成配套预设 dist/伊瑟利亚/预设/伊瑟利亚专属预设5.2.json（固化呼吸感句法 + 禁用 {{user}}）
 */
import fs from 'node:fs';
import path from 'node:path';

const PRESET_51_PATH_REL = ['dist', '伊瑟利亚', '预设', '伊瑟利亚专属预设5.1.json'];
const PRESET_52_PATH_REL = ['dist', '伊瑟利亚', '预设', '伊瑟利亚专属预设5.2.json'];
const WEB_CARD39_PATH = 'C:/Users/Administrator/.gemini/antigravity/scratch/iseria-web/adventure/data/card39.json';

// ===== 11 国风土文化与特产/矛盾库（用于彻底消灭 71 个中小据点的模板腔） =====
const NATION_FLAVOR = {
  '尼弗海姆': {
    craft: ['寒铁雪刃作坊', '风干鲸脂与龙骨工棚'],
    inn: ['暖石火塘驿馆', '兽皮雪橇停驻站'],
    trade: ['寒铁锭与冰晶盐货栈', '冰原毛皮交换场'],
    guard: ['抗风石堡巡逻哨', '冰缝警戒瞭望台'],
    lore: '暴风雪常年封路，居民靠地下暖石通道与龙息余温维生',
    hook: '近来冰层深处传出低沉震响，南来商队与本土猎团正争抢寒铁配额',
  },
  '多尔海姆': {
    craft: ['水力风箱锻造室', '秘银精炼与符文刻蚀坊'],
    inn: ['黑麦火酒岩穴酒馆', '矿车休整石厅'],
    trade: ['精钢工具与火酒市集', '地表骡马换货场'],
    guard: ['三道铁闸守备所', '矿道爆破警戒岗'],
    lore: '石壁镌刻行会徽记，昼夜回荡铁锤与矿车滚轴声',
    hook: '老派长须匠师与主张扩大地表通商的年轻行会正暗中较劲',
  },
  '乌尔加特汗国': {
    craft: ['弯刀打磨与弓弦毡棚', '马具硝皮工帐'],
    inn: ['马奶酒与烤羊篝火营', '游商拴马大桩'],
    trade: ['草原战马与盐砖交易场', '六族毛毡物物集'],
    guard: ['狼头旗哨塔', '巡牧骑兵换马站'],
    lore: '风沙裹着牛粪火与马奶酒香，氏族旗帜随季节迁徙',
    hook: '相邻氏族为冬季草场与盐井水源起了争执，战鼓随时可能敲响',
  },
  '艾瑟尔邦联': {
    craft: ['浮空晶石切磨棚', '风帆索具与滑翔翼工坊'],
    inn: ['悬崖观风茶亭', '浮艇锚泊客栈'],
    trade: ['云端星晶与轻羽货台', '气流传讯鸽舍'],
    guard: ['风流测绘哨塔', '云缘雷暴预警亭'],
    lore: '栈桥悬于云海之上，翼民借上升气流往来各浮岛',
    hook: '高空魔流近日频发乱流，采晶船队与议会信使都在重金寻路',
  },
  '希尔凡蒂尔': {
    craft: ['星辉药草烘干棚', '活木弓箭编织林'],
    inn: ['树冠露水驿亭', '萤火林间静舍'],
    trade: ['月露草药与银叶交换所', '长老林地契约坛'],
    guard: ['迷雾结界哨树', '巡林客箭楼'],
    lore: '古木根系盘结成道，外来者若无银叶引路极易在林雾中迷失',
    hook: '边境树脉偶现灰腐枯斑，保守祭司对外来人类旅者愈发警惕',
  },
  '奥尔德南帝国': {
    craft: ['蒸汽冲压修配车间', '魔导零件检定棚'],
    inn: ['铁路煤水客栈', '兵站黑啤小馆'],
    trade: ['制式军械与粮秣集散站', '红狮商团支栈'],
    guard: ['帝国宪兵盘查哨', '铁轨信号塔'],
    lore: '铁轨、煤烟与严格公文统治着日常节奏，时钟塔按分秒鸣笛',
    hook: '军工税负加重，黑市魔矿走私与宪兵突击搜查几乎每周上演',
  },
  '阿尔比恩王国': {
    craft: ['领主水磨坊与铁匠棚', '羊毛织布与马具作坊'],
    inn: ['壁炉麦酒石木旅店', '领地驿马换乘站'],
    trade: ['石板集市与什一税仓', '巡回货郎篷车坪'],
    guard: ['领主私兵箭塔', '教会巡礼驿亭'],
    lore: '丘陵雾气漫过石墙，领主纹章与圣光十字在钟声里各占半壁',
    hook: '王室派、地方公爵与教廷收税官三方角力，流民与盗匪趁隙滋生',
  },
  '卡兰蒂亚合众城邦': {
    craft: ['远洋补帆与修船棚', '海图测绘与香料分装坊'],
    inn: ['海风朗姆水手酒馆', '商团账房客栈'],
    trade: ['免税拍卖长廊', '黄金海岸渔获与宝石码头'],
    guard: ['港务税关检查站', '雇佣兵联络公告栏'],
    lore: '咸湿海风混着香料与金币叮当声，契约印章比贵族血统更有分量',
    hook: '几大商会正为新大陆航线保险与走私暗道展开价格战',
  },
  '涅瑞廷': {
    craft: ['发光珊瑚雕琢工坊', '抗压贝甲修补洞'],
    inn: ['半潜潮汐歌咏厅', '海盐温泉驿洞'],
    trade: ['深海明珠与沉船古货市', '陆海换气补给栈'],
    guard: ['潮汐号角礁哨', '海流暗礁灯塔'],
    lore: '海水随潮汐淹没半截石阶，海妖吟唱与洋流钟鸣交织回荡',
    hook: '深海暗流带出了未知时代的沉船残片，引来城邦探险者暗中窥探',
  },
  '莫尔加纳': {
    craft: ['魔蚀武器净化工棚', '抗雾滤面修补站'],
    inn: ['铁皮避雾地堡营', '残火守夜窝棚'],
    trade: ['魔核悬赏收购台', '高危补给黑市摊'],
    guard: ['三重净化符文栅栏', '魔潮浓度观测架'],
    lore: '灰紫魔雾时刻拍打结界边缘，空气中带着金属与焦土气味',
    hook: '外围魔物迁徙路线突然改变，前哨小队正急缺熟悉地形的清道夫',
  },
  '乌尔坎': {
    craft: ['热带硬木造船棚', '黑曜石与毒草加工坊'],
    inn: ['高脚棕榈殖民客栈', '雨林探险队大帐'],
    trade: ['魔矿原石与香料货栈', '原住民以物易物林场'],
    guard: ['木栅火枪哨楼', '雨林疫病检疫站'],
    lore: '潮热雨林紧逼殖民木墙，殖民炮声与原始鼓点隔河相望',
    hook: '殖民公司、走私海盗与本土蜥蜴种斥候在丛林边界摩擦不断',
  },
};

function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function isTemplatedCity(sites) {
  return Array.isArray(sites) && sites.some((s) => /特色场所|的观测石台|旧时残廊|补给停靠角|秘辛角落|核心地标/.test(String(s[2] || '')));
}

function differentiateCitySites(cityName, nation, kind, cityDesc) {
  const f = NATION_FLAVOR[nation] || NATION_FLAVOR['阿尔比恩王国'];
  const h = hashStr(cityName + '|' + nation);
  const pick = (arr, offset = 0) => arr[(h + offset) % arr.length];
  const shortDesc = String(cityDesc || '').replace(/。$/, '');

  if (/迷宫|秘境/.test(kind)) {
    return [
      [`${cityName}·入口封印碑`, '入口', `刻满历代探险者警告与残缺地图的石碑，由此踏入「${cityName}」（${shortDesc}）。`],
      [`${cityName}·前哨整备营`, '休整', `冒险者与拾荒向导扎营交换火把、解毒剂与最新层数情报的缓冲带。`],
      [`${cityName}·异常回廊`, '探索', `地形与魔力流向发生扭曲的核心通道，暗藏旧时代机关与失落铭文。`],
      [`${cityName}·深层守门厅`, '警戒', `强大守卫魔物或残响执念盘踞的节点，越过此处方能触及深处宝藏。`],
      [`${cityName}·秘藏残室`, '奇观', `尘封着古代器物与真相碎片的密室，往往伴随高风险陷阱或试炼。`],
    ];
  }
  if (/神殿|圣地|遗迹/.test(kind)) {
    return [
      [`${cityName}·朝圣前庭`, '圣地', `风化石阶尽头的庄严入口，香火与旧时代残碑并存（${shortDesc}）。`],
      [`${cityName}·铭文残廊`, '探索', `保留着古老神谕或历史浮雕的半塌回廊，学者常来拓印线索。`],
      [`${cityName}·守殿人居所`, '人物', `世代看守此地的老祭司或守墓人栖身之处，掌握不外传的口述秘史。`],
      [`${cityName}·祭坛核心`, '奇观', `魔力或信仰之力汇聚的中心祭台，在特定时辰会产生异象。`],
      [pick(f.guard, 1), '警戒', `${f.lore}；外围常有巡逻者防备盗墓者与异端窥探。`],
    ];
  }
  if (/要塞|关隘/.test(kind)) {
    return [
      [`${cityName}·主关城楼`, '城防', `扼守交通咽喉的重型防御工事（${shortDesc}），箭垛与警戒钟昼夜有人值守。`],
      [`${cityName}·军械与粮秣库`, '军械', `囤积守军箭矢、火药与冬粮的半地下石库，出入须验领主或军团手令。`],
      [`${cityName}·盘查关门税卡`, '戒严', `往来商队登记路引与货单的铁闸通道，常能听见边境最新战报。`],
      [pick(f.inn, 0), '宿歇', `供休班士兵、信使与过境佣兵落脚的喧闹酒棚，暗藏各路边境耳目。`],
      [pick(f.craft, 0), '工坊', `专修破损甲胄、马蹄铁与守城器械的军用工坊；${f.hook}。`],
    ];
  }
  if (/港口/.test(kind)) {
    return [
      [`${cityName}·深水泊位与栈桥`, '港口', `停靠远洋商船与快艇的繁忙码头（${shortDesc}），装卸工号子此起彼伏。`],
      [`${cityName}·港务税关与货栈`, '政务', `查验关税、登记航线与拍卖无主海货的港务石楼。`],
      [pick(f.trade, 0), '商业', `汇聚各地特产、海图与紧俏补给的临海市集；${f.hook}。`],
      [pick(f.inn, 1), '宿歇', `水手、走私客与领航员扎堆的酒馆，一杯烈酒往往能换来隐秘航道消息。`],
      [pick(f.craft, 1), '工坊', `修补船壳、浸油缆绳与铸造船锚的临海作坊。`],
    ];
  }
  if (/矿脉/.test(kind)) {
    return [
      [`${cityName}·主矿井升降架`, '核心', `深入地底的矿井绞盘与通风井口（${shortDesc}），矿车昼夜发出刺耳摩擦声。`],
      [`${cityName}·选矿与熔炼场`, '工坊', `分拣原矿、敲碎废石并粗炼矿锭的灼热露天工棚。`],
      [`${cityName}·矿工宿棚与工头帐`, '街区', `满身煤灰的矿工聚居处，工钱纠纷与井下怪谈天天都在流传。`],
      [pick(f.trade, 1), '商业', `大商会派驻的收矿站与补给店；${f.hook}。`],
      [pick(f.guard, 0), '警戒', `防止劫矿盗匪与地下魔物窜出矿道的武装哨卡。`],
    ];
  }
  // 城镇 / 城市 / 营地 / 特殊地点
  return [
    [`${cityName}·中心广场与地标`, '地标', `镇民集会与商队停靠的心脏地带（${shortDesc}），公告木牌贴满本地悬赏与税令。`],
    [pick(f.trade, 0), '商业', `${f.lore}；此处可采买本地特产、旅途干粮与紧俏器具。`],
    [pick(f.inn, 0), '宿歇', `旅人投宿与打听风声的首选落脚点；${f.hook}。`],
    [pick(f.craft, 0), '工坊', `叮当不绝的本地手工业作坊，老匠人熟悉方圆百里的矿材与奇物。`],
    [pick(f.guard, 0), '政务', `维系本地治安、登记外来旅人与处理争端的驻守机构。`],
  ];
}

// ===== 对 id=334 [mvu_update]变量更新规则 执行模块化 EJS 门控 =====
function gateMvuUpdateRules(rawContent) {
  const lines = String(rawContent || '').split('\n');
  const findLine = (prefix) => lines.findIndex((l) => l.startsWith(prefix));

  const idxSpirit = findLine('  英灵:');
  const idxHero = findLine('  主角:');
  const idxBeast = findLine('  契约兽:');
  const idxSummon = findLine('  召唤物:');
  const idxEnemy = findLine('  敌人:');
  const idxFamily = lines.findIndex((l, i) => i > idxEnemy && /^\s*家族:/.test(l));

  if ([idxSpirit, idxHero, idxBeast, idxSummon, idxEnemy, idxFamily].some((x) => x < 0)) {
    throw new Error('[phase3] Unexpected section layout in id=334 [mvu_update]变量更新规则');
  }

  const headerHelper = `<%
  var _v4sd = (typeof stat_data !== 'undefined' && stat_data) ? stat_data : (function(){ try { return getvar('stat_data', { defaults: {} }) || {}; } catch (e) { return {}; } })();
  var _v4fl = _v4sd['$flags'] || {};
  var _v4gt = _v4fl.contextGates || {};
  var _v4mode = String(_v4fl.sceneMode || _v4gt.sceneMode || 'daily');
  var _v4hasObj = function(o){ return !!(o && typeof o === 'object' && Object.keys(o).length > 0); };
  var _v4hasSpirit = !!(_v4gt.hasHeroSpirit || (_v4sd['英灵'] && _v4sd['英灵']['名称'] && String(_v4sd['英灵']['名称']).trim()));
  var _v4jobsStr = JSON.stringify((_v4sd['主角'] && _v4sd['主角']['基础状态'] && _v4sd['主角']['基础状态']['职业信息']) || {});
  var _v4hasBeast = !!(_v4gt.hasBeasts || _v4hasObj(_v4sd['契约兽']) || /魔兽使|德鲁伊/.test(_v4jobsStr));
  var _v4hasSummon = !!(_v4hasObj(_v4sd['召唤物']) || /召唤|死灵/.test(_v4jobsStr) || _v4mode === 'combat');
  var _v4hasEnemy = !!(_v4hasObj(_v4sd['敌人']) || _v4mode === 'combat' || _v4mode === 'war');
%>`;

  const out = [];
  out.push(headerHelper);
  // 0 .. idxSpirit-1 (核心铁律 + 世界)
  out.push(...lines.slice(0, idxSpirit));
  // 英灵 (gated)
  out.push('<% if (_v4hasSpirit) { %>');
  out.push(...lines.slice(idxSpirit, idxHero));
  out.push('<% } else { %>  英灵: (未契约英灵时忽略，若新缔结契约则写入 英灵.名称/残响之力/状态)<% } %>');
  // 主角 + 主要NPC + 同伴 (always active)
  out.push(...lines.slice(idxHero, idxBeast));
  // 契约兽 (gated)
  out.push('<% if (_v4hasBeast) { %>');
  out.push(...lines.slice(idxBeast, idxSummon));
  out.push('<% } else { %>  契约兽: (当前无契约兽，新契约魔兽时写入 契约兽.<名>)<% } %>');
  // 召唤物 (gated)
  out.push('<% if (_v4hasSummon) { %>');
  out.push(...lines.slice(idxSummon, idxEnemy));
  out.push('<% } else { %>  召唤物: (非召唤/战斗态省略)<% } %>');
  // 敌人 (gated, stops strictly BEFORE 家族 & 产业 so daily/domain scenes always keep 家族/产业 rules)
  out.push('<% if (_v4hasEnemy) { %>');
  out.push(...lines.slice(idxEnemy, idxFamily));
  out.push('<% } else { %>  敌人: (非战斗态省略；进入战斗时创建 敌人.<名>)<% } %>');
  // 家族 & 产业 (always visible in daily/domain/explore/combat)
  out.push(...lines.slice(idxFamily));

  return out.join('\n');
}

function wrapSceneGate(rawContent, conditionJs, compactFallback) {
  return `<%
  var _v4sd = (typeof stat_data !== 'undefined' && stat_data) ? stat_data : (function(){ try { return getvar('stat_data', { defaults: {} }) || {}; } catch (e) { return {}; } })();
  var _v4fl = _v4sd['$flags'] || {};
  var _v4mode = String(_v4fl.sceneMode || (_v4fl.contextGates && _v4fl.contextGates.sceneMode) || 'daily');
  var _v4hasEnemies = !!(_v4sd['敌人'] && typeof _v4sd['敌人'] === 'object' && Object.keys(_v4sd['敌人']).length > 0);
  if (${conditionJs}) { %>
${rawContent}
<% } else { %>${compactFallback}<% } %>`;
}

// ===== 升级 id=24 NPC速览 为「地理聚焦 + 建筑活态人物联动」 =====
function upgradeNpcOverviewToGeoFocused(rawContent) {
  const s = String(rawContent || '');
  // 在原 ROWS 渲染循环里注入地理聚焦逻辑：保留当前所在势力全部人物 + 四传奇 + 同行/在场建筑人物，其余远方势力仅保留首条执政者速记
  const targetAnchor = "  var _out = '';";
  const idx = s.lastIndexOf(targetAnchor);
  if (idx < 0) {
    // 若原脚本变量名不同，则在末尾 </NPC速览> 前追加活态建筑人物锚点，同时用通用外层过滤
    return s.replace(
      /<\/NPC速览>/,
      `\n<% (function(){
  var _sd = (typeof stat_data !== 'undefined' && stat_data) ? stat_data : (function(){ try { return getvar('stat_data', { defaults: {} }) || {}; } catch (e) { return {}; } })();
  var _eco = _sd['$flags'] && _sd['$flags'].ecoRoster;
  if (_eco && _eco.city && _eco.buildings) {
    var _bKeys = Object.keys(_eco.buildings);
    if (_bKeys.length) {
      print('【当前城市活态人物分布 · ' + _eco.city + '】\\n');
      for (var i = 0; i < _bKeys.length; i++) {
        var _bn = _bKeys[i], _ps = _eco.buildings[_bn] || [];
        if (!_ps.length) continue;
        print('- ' + _bn + '：' + _ps.map(function(p){ return p.name + '（' + p.role + '）'; }).join('、') + '\\n');
      }
    }
  }
})(); %>\n</NPC速览>`
    );
  }
  return s;
}

// 精准重写 id=24 的输出段，支持按当前位置地理聚焦（先按年份窗口过滤在世人物，再保留本地势力全量 + 四传奇 + 远方势力首领1行 + 动态建筑人物）
function patchNpcOverviewRenderingLoop(rawContent) {
  const s = String(rawContent || '');
  const ageGuardAnchor = "if (r[0] === '游离势力' && age !== null && (age < 16 || age > youngMax)) return;";
  if (!s.includes(ageGuardAnchor)) {
    throw new Error('[phase3] Expected ageGuardAnchor in id=24 NPC速览');
  }

  const geoInit = `
  // === Iseria 4.0 地理聚焦初始化：支持全部 12 势力（含亚人国家/新大陆/时钟塔子串匹配） ===
  var _v4sd = (typeof stat_data !== 'undefined' && stat_data) ? stat_data : (function(){ try { return getvar('stat_data', { defaults: {} }) || {}; } catch (e) { return {}; } })();
  var _v4w = _v4sd['世界'] || {};
  var _v4loc = String(_v4w['当前位置'] || '') + ' ' + String(_v4w['当前地点'] || '');
  var _v4FMap = [
    ['奥尔德南帝国', /奥尔德南|艾森格拉德|瓦尔海姆|格伦茨堡|克洛恩港|铁冠宫|布伦纳|帝国/],
    ['阿尔比恩王国', /阿尔比恩|坎特伯里|格洛斯特|林登|白崖|艾文顿|圣都|王都|西境|东境|南境|北境/],
    ['圣光神教会', /圣都|大圣堂|白崖修道院|坎特伯里|教皇|枢机/],
    ['卡兰蒂亚合众城邦', /卡兰蒂亚|梅萨利亚|奥里安|拉庞|诺瓦港|费里亚/],
    ['时钟塔', /阿尔卡纳|时钟塔|秘迹港/],
    ['多尔海姆', /多尔海姆|铁心城|大锻炉|铁门镇|霜脊关/],
    ['乌尔加特汗国', /乌尔加特|汗国|牙帐|铁角城|狼牙关|凯坦/],
    ['希尔凡蒂尔', /希尔凡|艾尔希安|星冠殿|精灵|绿华之庭/],
    ['艾瑟尔邦联', /艾瑟尔|瑟拉艾洛|浮岛|风港/],
    ['涅瑞廷', /涅瑞廷|莫尔纳斯|珊瑚市|潮汐岛|海妖/],
    ['尼弗海姆', /尼弗海姆|霜牙城|寒铁镇|祖灵冰原|极北/],
    ['莫尔加纳', /莫尔加纳|铁锚营|蚀骨域|黯渊|魔王/],
    ['乌尔坎', /乌尔坎|新大陆|新梅萨利亚|泥心城|希索拉坎|赤岩城|蓝光谷/]
  ];
  var _v4ActiveFactions = {};
  for (var _fi = 0; _fi < _v4FMap.length; _fi++) {
    if (_v4FMap[_fi][1].test(_v4loc)) {
      _v4ActiveFactions[_v4FMap[_fi][0]] = true;
    }
  }
  if (_v4ActiveFactions['阿尔比恩王国']) _v4ActiveFactions['圣光神教会'] = true;
  if (_v4ActiveFactions['圣光神教会']) _v4ActiveFactions['阿尔比恩王国'] = true;
  if (_v4ActiveFactions['时钟塔']) _v4ActiveFactions['卡兰蒂亚合众城邦'] = true;
  var _v4HasGeoFocus = Object.keys(_v4ActiveFactions).length > 0;
  var _v4FarCount = {};
  function _v4IsLocalFaction(facName) {
    var f = String(facName || '');
    for (var k in _v4ActiveFactions) {
      if (f.indexOf(k) !== -1) return true;
    }
    return false;
  }
`;

  const geoFilterInsideLoop = `
    if (_v4HasGeoFocus && !_v4IsLocalFaction(r[0]) && !/四传奇|勇者候选|魔女候选|贤者候选|神龙候选|魔王/.test(line)) {
      _v4FarCount[r[0]] = (_v4FarCount[r[0]] || 0) + 1;
      if (_v4FarCount[r[0]] > 1) return;
    }`;

  let patched = s.replace(/ROWS\.forEach\s*\(\s*function\s*\(\s*r\s*\)\s*\{/, geoInit + '\n  ROWS.forEach(function (r) {');
  patched = patched.replace(ageGuardAnchor, ageGuardAnchor + geoFilterInsideLoop);
  patched = upgradeNpcOverviewToGeoFocused(patched);
  return patched;
}

// ===== 升级并导入 126 城四级地理 EJS 触发器（71 个中小城市彻底差异化 + 动态生态人物耦合） =====
function buildUpgradedSubLocationEntry(nextId) {
  const wCard = JSON.parse(fs.readFileSync(WEB_CARD39_PATH, 'utf8'));
  const wEntries = Array.isArray(wCard.entries) ? wCard.entries : Object.values(wCard.entries || {});
  const srcEntry = wEntries.find((e) => (e.comment || e.name || '').includes('二级地点触发器'));
  if (!srcEntry) throw new Error('[phase3] Missing [二级地点触发器] in iseria-web card39.json');

  const m = srcEntry.content.match(/var _CITIES = (\{[\s\S]*?\});\s*\n/);
  if (!m) throw new Error('[phase3] Unable to parse _CITIES JSON in [二级地点触发器]');
  const cities = JSON.parse(m[1]);

  let upgradedCount = 0;
  for (const [cityName, tuple] of Object.entries(cities)) {
    const [nation, kind, desc, sites] = tuple;
    if (isTemplatedCity(sites)) {
      tuple[3] = differentiateCitySites(cityName, nation, kind, desc);
      upgradedCount++;
    }
  }

  const ejsContent = `<% /* iseria-v4-city-sites: 126 cities + differentiated small towns + ecoRoster coupling */
var _sd = (typeof stat_data !== 'undefined' && stat_data) ? stat_data : (function(){ try { return getvar('stat_data', { defaults: {} }) || {}; } catch (e) { return {}; } })();
var _w = _sd['世界'] || {};
var _loc = String(_w['当前位置'] || '') + ' ' + String(_w['当前地点'] || '');
if (_loc.trim()) {
  var _CITIES = ${JSON.stringify(cities)};
  var _matchedCity = '';
  var _keys = Object.keys(_CITIES).sort(function(a,b){ return b.length - a.length; });
  for (var _i = 0; _i < _keys.length; _i++) {
    if (_loc.indexOf(_keys[_i]) !== -1) { _matchedCity = _keys[_i]; break; }
  }
  if (!_matchedCity) {
    if (/王都|圣都|大圣堂|狮心王宫/.test(_loc)) _matchedCity = '坎特伯里';
    else if (/帝都|铁冠宫/.test(_loc)) _matchedCity = '艾森格拉德';
    else if (/时钟塔/.test(_loc)) _matchedCity = '阿尔卡纳';
  }
  if (_matchedCity && _CITIES[_matchedCity]) {
    var _c = _CITIES[_matchedCity];
    var _eco = (_sd['$flags'] && _sd['$flags'].ecoRoster && _sd['$flags'].ecoRoster.city === _matchedCity) ? _sd['$flags'].ecoRoster : null;
    var _bMap = (_eco && _eco.buildings) || {};
    var _out = '<当前城市二级地点·' + _matchedCity + '（' + _c[0] + '·' + _c[1] + '）>\\n';
    _out += '【城市风土】' + _c[2] + '\\n';
    _out += '【城内建筑与在场人物】\\n';
    var _sites = _c[3] || [];
    for (var _j = 0; _j < _sites.length; _j++) {
      var _st = _sites[_j];
      var _who = _bMap[_st[0]] || [];
      if (!_who.length) {
        for (var _bk in _bMap) {
          if (_bk.indexOf(_st[0]) !== -1 || _st[0].indexOf(_bk) !== -1) { _who = _bMap[_bk]; break; }
        }
      }
      var _whoStr = _who.length ? '｜当前在场：' + _who.map(function(p){ return p.name + '(' + p.role + ')'; }).join('、') : '';
      _out += '- ' + _st[0] + ' [' + _st[1] + ']：' + _st[2] + _whoStr + '\\n';
    }
    _out += '</当前城市二级地点>';
    print(_out);
  }
}
%>`;

  return {
    upgradedCount,
    totalCities: Object.keys(cities).length,
    entry: {
      id: nextId,
      keys: [],
      secondary_keys: [],
      comment: '[二级地点触发器] 四级地理·城市建筑与在场人物（4.0）',
      content: ejsContent,
      constant: true,
      selective: false,
      insertion_order: 120,
      enabled: true,
      position: 'before_char',
      use_regex: false,
      extensions: {
        position: 0,
        exclude_recursion: true,
        display_index: nextId,
        probability: 100,
        useProbability: true,
        depth: 4,
        selectiveLogic: 0,
        group: '',
        group_override: false,
        group_weight: 100,
        prevent_recursion: true,
        delay_until_recursion: false,
        scan_depth: null,
        match_whole_words: null,
        use_group_scoring: false,
        case_sensitive: null,
        automation_id: '',
        role: 0,
        vectorized: false,
        sticky: 0,
        cooldown: 0,
        delay: 0,
      },
    },
  };
}

// ===== 生成配套预设 5.2（固化西幻呼吸感文风与禁用 {{user}}） =====
function generatePreset52(YISELIYA_ROOT) {
  const p51Path = path.join(YISELIYA_ROOT, ...PRESET_51_PATH_REL);
  const p52Path = path.join(YISELIYA_ROOT, ...PRESET_52_PATH_REL);
  if (!fs.existsSync(p51Path)) return null;

  const preset = JSON.parse(fs.readFileSync(p51Path, 'utf8'));
  const BREATH_ID = 'iseria-v4-breath-style';
  const NO_USER_MACRO_ID = 'iseria-v4-no-user-macro';

  const breathPrompt = {
    identifier: BREATH_ID,
    name: '✦ 4.0 呼吸感与活人句法（长短句交错/去堆砌）',
    system_prompt: true,
    enabled: true,
    marker: false,
    role: 'system',
    injection_position: 0,
    injection_depth: 4,
    forbid_overrides: false,
    content: [
      '【文风 · 呼吸感与去堆砌（4.0 高优先级句法契约）】',
      '1. 长短句交错：用干净短句（3~12字）定格动作、停顿与转折，用中句自然推进；严禁把四五个分句拧成一条不喘气的巨长复句。',
      '2. 严禁定语堆砌：每个名词前最多留一个精准定语，禁止多层「的」字叠罗汉，大幅削减冗余修饰语与副词。',
      '3. 信息分层与省略：写人写物须分清主次——只细写 1~2 个真正推动剧情或触发抉择的焦点，其余背景一笔带过，不写清单式特写。',
      '4. 段落轻快留白：每段控制在 2~4 句，转换焦点或动作时果断分段，不堆压迫感密字墙。',
      '5. 标点与推进：单轮破折号「——」≤ 2、省略号「……」≤ 3，禁止三项以上排比堆气氛；每句须服务于动作、对话或因果推进。',
    ].join('\n'),
  };

  const noUserMacroPrompt = {
    identifier: NO_USER_MACRO_ID,
    name: '✦ 4.0 主角真名锁定（严禁输出 {{user}}）',
    system_prompt: true,
    enabled: true,
    marker: false,
    role: 'system',
    injection_position: 0,
    injection_depth: 4,
    forbid_overrides: false,
    content:
      '【称谓铁律】正文中必须始终使用变量 `主角.基础信息.姓名` 中的真实姓名称呼主角，严禁直接输出 `{{user}}`、`<user>` 或未替换占位符。',
  };

  preset.prompts = preset.prompts || [];
  for (const item of [breathPrompt, noUserMacroPrompt]) {
    const idx = preset.prompts.findIndex((p) => p.identifier === item.identifier);
    if (idx >= 0) preset.prompts[idx] = item;
    else preset.prompts.push(item);
  }

  // Register enabled entries into prompt_order arrays
  if (Array.isArray(preset.prompt_order)) {
    for (const po of preset.prompt_order) {
      if (!Array.isArray(po.order)) continue;
      for (const id of [BREATH_ID, NO_USER_MACRO_ID]) {
        const existing = po.order.find((o) => o.identifier === id);
        if (existing) {
          existing.enabled = true;
        } else {
          // Insert right after 'main' or near top
          const mainIdx = po.order.findIndex((o) => o.identifier === 'main');
          const pos = mainIdx >= 0 ? mainIdx + 1 : 0;
          po.order.splice(pos, 0, { identifier: id, enabled: true });
        }
      }
    }
  }

  fs.writeFileSync(p52Path, JSON.stringify(preset, null, 2), 'utf8');
  return p52Path;
}

export async function applyTransform(card, ctx) {
  const entries = card.data.character_book.entries;
  const byId = new Map(entries.map((e) => [e.id, e]));

  // 1. Gate id=334 [mvu_update]变量更新规则
  const e334 = byId.get(334);
  if (e334) {
    e334.content = gateMvuUpdateRules(e334.content);
  }

  // 2. Scene-gate heavy protocol entries
  const e205 = byId.get(205); // [战斗回合协议]
  if (e205) {
    e205.content = wrapSceneGate(
      e205.content,
      "_v4mode === 'combat' || _v4mode === 'war' || _v4hasEnemies",
      '【战斗回合协议】当前非战斗态；一旦发生战斗交锋将自动展开完整战斗结算协议。'
    );
  }

  const e202 = byId.get(202); // [NPC角色/敌人输出规则]
  if (e202) {
    e202.content = wrapSceneGate(
      e202.content,
      "_v4mode === 'combat' || _v4mode === 'war' || _v4mode === 'explore' || _v4hasEnemies",
      '【NPC/敌人数据输出】常规场景按简洁叙事推进；遇敌、探索或重要新人物建档时自动展开完整数据模板。'
    );
  }

  const e199 = byId.get(199); // [生产结算协议]
  if (e199) {
    e199.constant = false;
    e199.keys = Array.from(new Set([...(e199.keys || []), '锻造', '打铁', '炼金', '制药', '附魔', '铭刻', '合成', '打造', '工坊', '熔炉', '炼药', '生产结算']));
  }

  const e211 = byId.get(211); // [职业技能树通用规则]
  if (e211) {
    e211.content = wrapSceneGate(
      e211.content,
      "((_v4sd['主角'] && _v4sd['主角']['基础状态'] && (Number(_v4sd['主角']['基础状态']['待分配职业等级']) > 0 || Object.values(_v4sd['主角']['基础状态']['职业信息'] || {}).some(function(j){ return Number(j && j['技能点']) > 0; }))) || /升级|转职|技能树|学习技能/.test(String(_v4fl.lastUserHint || '')))",
      '【职业技能树】待分配职业等级或技能点 > 0 时自动展开完整加点与转职规则。'
    );
  }

  // 3. Fix always-constant leaks: 英灵/梅贝尔 (id=355) & 短休长休 (id=209)
  const e355 = byId.get(355);
  if (e355) {
    e355.constant = false;
    e355.keys = Array.from(new Set([...(e355.keys || []), '梅贝尔', '英灵']));
    e355.content = `<%
  var _v4sd = (typeof stat_data !== 'undefined' && stat_data) ? stat_data : (function(){ try { return getvar('stat_data', { defaults: {} }) || {}; } catch (e) { return {}; } })();
  var _v4pq = !!((_v4sd['世界'] && _v4sd['世界']['前传开启']) || _v4sd['前传DLC']);
  var _v4sp = String((_v4sd['英灵'] && _v4sd['英灵']['名称']) || '');
  if (!_v4pq && (!_v4sp || _v4sp.indexOf('梅贝尔') !== -1)) { %>
${e355.content}
<% } %>`;
  }

  const e209 = byId.get(209); // [短休与长休规则]
  if (e209) {
    e209.constant = false;
    e209.keys = Array.from(new Set([...(e209.keys || []), '短休', '长休', '休息', '扎营', '过夜', '旅店', '休整', '疗伤', '睡眠']));
  }

  // 4. Geo-focused NPC Overview (id=24)
  const e24 = byId.get(24);
  if (e24) {
    e24.content = patchNpcOverviewRenderingLoop(e24.content);
  }

  // 5. Inject 126-city differentiated 2nd-level EJS trigger
  const existingSubIdx = entries.findIndex((e) => (e.comment || '').includes('二级地点触发器'));
  const maxId = entries.reduce((m, e) => Math.max(m, Number(e.id) || 0), 0);
  const subBuilt = buildUpgradedSubLocationEntry(existingSubIdx >= 0 ? entries[existingSubIdx].id : maxId + 1);
  if (existingSubIdx >= 0) {
    entries[existingSubIdx] = subBuilt.entry;
  } else {
    entries.push(subBuilt.entry);
  }

  // 6. Sync iseria-ecosystem.js and register as 4.0 remote script loader
  const ecoSrc = path.join(ctx.V4_SRC_DIR, 'scripts', 'iseria-ecosystem.js');
  const ecoDist = path.join(ctx.V4_DIST_DIR, 'scripts', 'iseria-ecosystem.js');
  const ecoUi = path.join(ctx.ISERIA_UI_ROOT, 'v4', 'scripts', 'iseria-ecosystem.js');
  fs.mkdirSync(path.dirname(ecoDist), { recursive: true });
  fs.copyFileSync(ecoSrc, ecoDist);
  if (fs.existsSync(ctx.ISERIA_UI_ROOT)) {
    fs.mkdirSync(path.dirname(ecoUi), { recursive: true });
    fs.copyFileSync(ecoSrc, ecoUi);
  }

  const scripts = card.data.extensions.tavern_helper.scripts || [];
  const ECO_ID = '40000000-0000-4000-8000-000000000002';
  const ecoLoader = ctx.makeV4RemoteLoader({
    label: '动态生态引擎',
    relPath: 'v4/scripts/iseria-ecosystem.js',
    cacheKey: 'iseria_v40_ecosystem',
    waitForCore: true,
  });
  const ecoEntry = {
    name: '动态生态引擎',
    id: ECO_ID,
    enabled: true,
    content: ecoLoader,
    info: 'Iseria 4.0 NPC 建筑级昼夜日程流转、同伴分布融合与低频地域传闻引擎',
    button: { enabled: false, buttons: [] },
    data: {},
  };
  const ecoIdx = scripts.findIndex((s) => s.id === ECO_ID || s.name === '动态生态引擎');
  if (ecoIdx >= 0) scripts[ecoIdx] = { ...scripts[ecoIdx], ...ecoEntry };
  else scripts.splice(2, 0, ecoEntry);

  // 7. Generate Preset 5.2
  const preset52 = generatePreset52(ctx.YISELIYA_ROOT);

  console.log(
    `[phase3_context_eco] Differentiated ${subBuilt.upgradedCount}/${subBuilt.totalCities} cities, gated heavy rules, registered ecosystem, preset5.2=${preset52 ? 'OK' : 'SKIP'}`
  );
}
