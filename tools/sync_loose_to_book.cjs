/* 把散装文件同步进 核心/伊瑟利亚.json 对应条目（散装为准），并做指定条目的追加编辑
 * 用法: node tools/sync_loose_to_book.cjs
 */
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const bookPath = path.join(root, 'dist/伊瑟利亚/核心/伊瑟利亚.json');
const book = JSON.parse(fs.readFileSync(bookPath, 'utf8'));
const entries = book.entries;

// comment → 散装文件
const looseMap = {
  '[mvu_update]变量更新规则': 'dist/伊瑟利亚/核心/变量更新规则',
  '纪元触发器': 'dist/伊瑟利亚/核心/纪元触发器',
  '变量列表': 'dist/伊瑟利亚/状态变量输出',
  '[经验值获取规则]': 'dist/伊瑟利亚/经验获取规则'
};
let synced = 0;
for (const [comment, rel] of Object.entries(looseMap)) {
  const content = fs.readFileSync(path.join(root, rel), 'utf8').replace(/\r/g, '');
  let hit = 0;
  for (const k of Object.keys(entries)) {
    if (entries[k].comment === comment) { entries[k].content = content; hit++; }
  }
  console.log((hit ? '✓' : '✗ 未找到') + ' ' + comment + ' ← ' + rel + ' (' + content.length + '字)');
  synced += hit;
}

// 追加/更新：骰值表条款（检定输出规则 + 战斗回合协议）
const DICE_RULE = '\n- 【回合骰值表·先算后写（最高优先级）】若本轮上下文中出现系统注入的「【回合骰值表·后台真随机骰池】」，本回合所有随机骰值必须按顺位从该表取用（`@init`/`@roll` 依次消耗 `d20`，`@dmg`/`@heal`/`@war` 依次消耗对应面数骰），严禁自行编造骰值：\n  1. **先算结果再写正文**：在写每一段战斗/检定叙事与 `<战斗结算>`/`<检定结算>` 前，先按顺位取用下一颗 `d20` 并心算 `d20 + 属性修正 + 位阶加成 + 加值` 与 `DC` 的对比，确定命中/暴击(`d20=20` 填 `暴击=true`)/失败、伤害与目标剩余 HP 后，再动笔写该段正文！\n  2. **失败/未命中对齐**：若心算结果为失败/未命中，正文必须描写失手、偏斜或被格挡，且不得输出 `@dmg`（也不消耗伤害骰）。\n  3. **已击破禁止再动**：若前文累计伤害已使某单位 HP ≤ 0（已击破/倒下），本轮后续段落与结算块**严禁**再描写该单位出手、挥兵器、说台词或输出其 `@roll`/`@dmg`，必须直接跳过它进入下一存活单位的回合。';
const OLD_DICE_RE = /\n-\s*【回合骰值表[^\n]*(?:\n\s+\d+\.[^\n]*)*/;
for (const [comment, marker] of [['[检定输出规则]', 'type:'], ['[战斗回合协议]', null]]) {
  for (const k of Object.keys(entries)) {
    if (entries[k].comment === comment) {
      let cleaned = entries[k].content.replace(/\r/g, '');
      if (comment === '[战斗回合协议]') {
        cleaned = cleaned.replace(
          '严禁 AI 自编骰值或手算位阶倍率、抗性折算与血量加减！',
          '禁止 AI 在面板中手写假数字（所有倍率/抗性/最终扣血由脚本通过 `@init/@roll/@cost/@dmg` 结算）；但动笔写每段正文前，AI 必须预读「【回合骰值表·后台真随机骰池】」先心算命中、暴击与目标是否被击破，防止正文与面板割裂！'
        );
      }
      if (OLD_DICE_RE.test(cleaned)) {
        entries[k].content = cleaned.replace(OLD_DICE_RE, DICE_RULE);
        console.log('✓ 更新骰值条款 → ' + comment);
      } else {
        entries[k].content = cleaned + DICE_RULE;
        console.log('✓ 追加骰值条款 → ' + comment);
      }
    }
  }
}

fs.writeFileSync(bookPath, JSON.stringify(book));
console.log('已写回 ' + bookPath + '（共 ' + Object.keys(entries).length + ' 条，同步 ' + synced + ' 条散装）');
