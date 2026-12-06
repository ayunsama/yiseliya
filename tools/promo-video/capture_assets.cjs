const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright-core');

const EDGE_PATH = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const CARD_PATH = 'C:\\Users\\Administrator\\Downloads\\伊瑟利亚大陆3.9.json';
const START_HTML_PATH = 'C:\\Users\\Administrator\\.gemini\\antigravity\\scratch\\iseria-latest\\iseria-ui\\开局.html';
const OUT_DIR = path.join(__dirname, 'assets');
fs.mkdirSync(OUT_DIR, { recursive: true });

const card = JSON.parse(fs.readFileSync(CARD_PATH, 'utf8'));
const regexes = card.data.extensions.regex_scripts;

function parseRegex(str) {
  const m = str.match(/^\/([\s\S]*)\/([gimsuy]*)$/);
  if (m) return new RegExp(m[1], m[2]);
  return new RegExp(str, 'g');
}

function applyCardRegex(scriptName, input) {
  const r = regexes.find(x => x.scriptName === scriptName);
  if (!r) throw new Error('Regex not found: ' + scriptName);
  const re = parseRegex(r.findRegex);
  return input.replace(re, r.replaceString);
}

function wrapHtml(bodyHtml, bg = '#e5d8bf') {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<style>
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 24px; background: ${bg}; font-family: "Microsoft YaHei", "PingFang SC", "Noto Serif SC", serif; }
  #capture-root { max-width: 960px; margin: 0 auto; }
</style>
</head>
<body><div id="capture-root">${bodyHtml}</div></body>
</html>`;
}

async function main() {
  const browser = await chromium.launch({
    executablePath: EDGE_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-web-security']
  });

  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();

  // 1. Capture real 开局.html (Mainline 1497)
  console.log('Capturing 开局.html (mainline)...');
  await page.goto('file:///' + START_HTML_PATH.replace(/\\/g, '/'), { waitUntil: 'networkidle', timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(1800);
  await page.screenshot({ path: path.join(OUT_DIR, 'ui_creator_main.png'), clip: { x: 0, y: 0, width: 1280, height: 760 } });

  // 2. Switch to Prequel DLC inside 开局.html and capture
  console.log('Capturing 开局.html (Prequel 880-900)...');
  await page.evaluate(() => {
    const cards = [...document.querySelectorAll('*')];
    const target = cards.find(el => el.children.length <= 4 && /前传.*880|圣光西征/.test(el.textContent || ''));
    if (target) target.click();
  });
  await page.waitForTimeout(1200);
  await page.evaluate(() => window.scrollTo(0, 260));
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(OUT_DIR, 'ui_creator_prequel.png'), clip: { x: 0, y: 0, width: 1280, height: 760 } });

  // 3. Real Dialogue Bubbles + 正文美化（暗色）
  console.log('Capturing real dialogue bubbles...');
  const rawBubbles = `<content>
{艾莉卡·冯·艾森}<艾莉卡|冷峻>圣光历 1497 年的风暴已经越过格洛斯特山脊——握紧你的剑，别指望教廷会替我们兜底。</艾莉卡>
{伊拉}<伊拉|狡黠一笑>听说你把 3.9 的图仓头像全补齐了？那这次可别再把我画成黑影了哦！</伊拉>
{莉娜}<莉娜|轻声提醒>前方检测到高烈度魔力波动，我已经把属性修正与位阶倍率同步进状态栏了。</莉娜>
{克拉拉·索菲亚}<克拉拉|坚定>即便在圣光历 880 年的战火里，圣光也该照耀怜悯，而非火刑架。</克拉拉>
{梅萨利亚老盐商}<未知路人|搓手憨笑>外乡人，就算没有专属立绘，我也自动套上古铜剪影啦，绝不裂图！</未知路人>
</content>`;
  let htmlBubbles = applyCardRegex('对话气泡渲染（统一格式）', rawBubbles);
  htmlBubbles = applyCardRegex('正文美化（暗色）', htmlBubbles);
  await page.setViewportSize({ width: 1000, height: 900 });
  await page.setContent(wrapHtml(htmlBubbles, '#1b1713'), { waitUntil: 'networkidle', timeout: 25000 }).catch(() => {});
  await page.waitForTimeout(2200);
  const root3 = await page.$('#capture-root');
  await root3.screenshot({ path: path.join(OUT_DIR, 'ui_bubbles_real.png') });

  // 4. Real Battle Settlement Panel (with 3.9 @roll/@dmg/@cost backfilled output)
  console.log('Capturing real battle settlement panel...');
  const rawBattle = `<战斗结算>
{回合 1 · 叙事减负引擎 v2.1 自动回填}
| 行动者: 埃德蒙·瓦尔顿 (史诗 Lv.19) | 动作: 凡人极限剑势 · 阵前铁壁 |
| 命中检定: d20(17) + 力量修正(+4) + 史诗位阶(+3) = 24 vs AC20 → 【命中】 |
| 伤害结算: 4d10[8,9,7,10]+7 × 史诗倍率(1.8) = 74 挥砍伤害（目标HP 180→106） |
| 资源消耗: SP -12（198→186/210） |
| 附带效果: 现代统帅光环生效——120尺内友军免疫恐慌、重弩轮射命中+2 |
</战斗结算>`;
  const htmlBattle = applyCardRegex('战斗结算面板', rawBattle);
  await page.setContent(wrapHtml(htmlBattle, '#e5d8bf'), { waitUntil: 'load' });
  await page.waitForTimeout(800);
  const root4 = await page.$('#capture-root');
  await root4.screenshot({ path: path.join(OUT_DIR, 'ui_battle_real.png') });

  // 5. Real War Settlement Panel (with @war v2.1 backfilled output)
  console.log('Capturing real war settlement panel...');
  const rawWar = `<战争结算>
{红泥湾总决战 · 千人尺度围点打援}
| 战役阶段: 第 3 回合 · 海陆合围 | 战场环境: 红泥湾潮汐湿地 |
| 己方兵力: 南境自由港联军 8,400人（士气 92/100 · 粮草充足） |
| 敌方兵力: 阿尔比恩王国主力 9,600人（克林顿伯爵 · 士气 41/100） |
| 策略检定: 围点打援 + 扭力床弩交叉火力｜d20(19) + 智力修正(+7) + 史诗位阶(+3) = 29 vs DC20 → 【大成功】 |
| 战损结算: @war(3d6+4, 大成功, 千人) → 敌军伤亡 3,200人（触发士气重创 -25，敌军防线崩溃！） |
| 战局后果: 克林顿伯爵战殁，塔尔顿被生擒，阿尔比恩野战主力彻底覆灭 |
</战争结算>`;
  const htmlWar = applyCardRegex('国战渲染', rawWar);
  await page.setContent(wrapHtml(htmlWar, '#e5d8bf'), { waitUntil: 'load' });
  await page.waitForTimeout(800);
  const root5 = await page.$('#capture-root');
  await root5.screenshot({ path: path.join(OUT_DIR, 'ui_war_real.png') });

  // 6. Real Ultimate Cut-in (<奥义演出> with 混沌 school & 梅贝尔)
  console.log('Capturing real ultimate cut-in...');
  const rawUlt = `<奥义演出>
| 施放者: 梅贝尔 |
| 称号: 混沌指引英灵 |
| 奥义名: 混沌箱庭 · 命运改写 |
| 流派: 混沌 |
| 咏唱: 「凡尘棋局既已注定，便由我亲手掀翻这方箱庭——」 |
| 效果: 全场展开星穹深渊领域，重置敌方防御结界并造成 6d12 混沌法则伤害 |
</奥义演出>`;
  const htmlUlt = applyCardRegex('大招演出', rawUlt);
  await page.setContent(wrapHtml(htmlUlt, '#141118'), { waitUntil: 'networkidle', timeout: 25000 }).catch(() => {});
  await page.waitForTimeout(1500);
  const root6 = await page.$('#capture-root');
  await root6.screenshot({ path: path.join(OUT_DIR, 'ui_ultimate_real.png') });

  await browser.close();
  console.log('All 6 real 3.9 UI assets captured successfully!');
}

main().catch(err => { console.error(err); process.exit(1); });
