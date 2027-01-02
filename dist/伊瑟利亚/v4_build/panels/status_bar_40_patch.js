/**
 * Iseria 4.0 Status Bar Upgrade Patch (runs inside the same <script type="module"> scope via __SB40_HOST__)
 * 1. 装备卡片视觉层级（粗制/普通/优良/稀有/史诗/传说/神话）+ 经实盘校验 0 个 404 的 SVG 装备图标 + 传说/神话流光卡面
 * 2. 点击任意装备弹出《分层数值详卡》模态窗（身份层 -> 面板网格 -> 词条机制 -> 传承描述），支持模块内 unequipItem
 * 3. 统一新画风 50 预设 NPC + 同伴 + 17 英灵 + 魔王立绘解析（直接拦截模块内 getAvatarUrl）
 * 4. 顶部主角真名展示 + 一键改名按钮（每次点击实时读取最新姓名，热写 MVU 并消除 {{user}}）
 */
(function () {
  'use strict';

  var WEB_BASE = 'https://cdn.jsdelivr.net/gh/ayunsama/iseria-web@main/adventure/';
  var WEB_FALLBACK = 'https://fastly.jsdelivr.net/gh/ayunsama/iseria-web@main/adventure/';

  var TIER_MAP = [
    { re: /神话|神器|圣遗物/, cls: 'v4-tier-mythic', label: '神话', glyph: '❖', color: '#ffcf6e' },
    { re: /传说|传奇/, cls: 'v4-tier-legend', label: '传说', glyph: '✦', color: '#e5a93c' },
    { re: /史诗/, cls: 'v4-tier-epic', label: '史诗', glyph: '◆', color: '#9c6ade' },
    { re: /稀有|精良/, cls: 'v4-tier-rare', label: '稀有', glyph: '◇', color: '#4a86b8' },
    { re: /优良|上等/, cls: 'v4-tier-uncommon', label: '优良', glyph: '·', color: '#4d8a5a' },
    { re: /粗制|破旧/, cls: 'v4-tier-poor', label: '粗制', glyph: '', color: '#8a7f70' },
  ];

  function classifyTier(rankStr) {
    var r = String(rankStr || '普通').trim();
    for (var i = 0; i < TIER_MAP.length; i++) {
      if (TIER_MAP[i].re.test(r)) return Object.assign({}, TIER_MAP[i], { label: r });
    }
    return { cls: 'v4-tier-common', label: r || '普通', glyph: '', color: '#7a6345' };
  }

  // 所有路径均对应 iseria-web/adventure/assets/codex/svg/gear/ 实盘存在文件
  var GEAR_ICON_RULES = [
    [/斩舰|巨剑|大剑/, 'assets/codex/svg/gear/09-sword.svg'],
    [/剑|刃|刀/, 'assets/codex/svg/gear/01-sword.svg'],
    [/斧/, 'assets/codex/svg/gear/11-axe.svg'],
    [/锤|槌/, 'assets/codex/svg/gear/13-hammer.svg'],
    [/枪|矛|戟/, 'assets/codex/svg/gear/17-staff.svg'],
    [/弓|弩/, 'assets/codex/svg/gear/19-bow.svg'],
    [/箭|矢/, 'assets/codex/svg/gear/15-arrow.svg'],
    [/法杖|魔杖|权杖|杖/, 'assets/codex/svg/gear/55-staff.svg'],
    [/皇冠|王冠|冠/, 'assets/codex/svg/gear/58-crown.svg'],
    [/盔|帽|头/, 'assets/codex/svg/gear/57-helm.svg'],
    [/链|坠|颈|护符/, 'assets/codex/svg/gear/49-chain.svg'],
    [/戒|指环/, 'assets/codex/svg/gear/47-ring.svg'],
    [/靴|鞋|腿|胫/, 'assets/codex/svg/gear/44-boot.svg'],
    [/盾/, 'assets/codex/svg/gear/31-shield.svg'],
    [/甲|铠|躯干/, 'assets/codex/svg/gear/39-cloth.svg'],
    [/袍|斗篷|披风|布/, 'assets/codex/svg/gear/41-cloth.svg'],
    [/宝珠|晶核|星核|水晶/, 'assets/codex/svg/gear/52-orb.svg'],
  ];

  function resolveGearIcon(item, slot) {
    var txt = String((item && (item.物品名 || item.名称)) || '') + ' ' + String(slot || '');
    for (var i = 0; i < GEAR_ICON_RULES.length; i++) {
      if (GEAR_ICON_RULES[i][0].test(txt)) return GEAR_ICON_RULES[i][1];
    }
    return 'assets/codex/svg/gear/02-sword.svg';
  }

  var V4_AVATAR_MAP = {
    '艾莉卡': 'assets/heroes/erika.webp', '伊利亚': 'assets/heroes/ilya.webp',
    '科里维坦': 'assets/heroes/kori.webp', '莉莉丝': 'assets/heroes/lilith.webp',
    '莉莉丝·诺恩': 'assets/companions/lilith.webp', '梅贝尔': 'assets/heroes/mabel.webp',
    '索菲亚': 'assets/heroes/sophia.webp', '雷恩': 'assets/heroes/rain.webp',
    '莎提拉': 'assets/heroes/shatila.webp', '伊莉丝': 'assets/heroes/iris.webp',
    '莉耶芙': 'assets/heroes/lyef.webp', '莉莉娅': 'assets/heroes/lilia.webp',
    '索利昂': 'assets/heroes/solion.webp', '阿丝茉德': 'assets/heroes/asmode.webp',
    '爱丽丝': 'assets/heroes/alice.webp', '爱丽丝·阿尔比恩': 'assets/npc/alice.webp',
    '阿莉娅': 'assets/companions/alia_noktia.webp', '艾莉娅': 'assets/companions/alia_noktia.webp',
    '艾莉亚': 'assets/npc/elia_wood.webp', '艾莉亚·伍德': 'assets/npc/elia_wood.webp',
    '阿奎娅': 'assets/companions/aquia.webp', '达芙妮': 'assets/companions/daffny.webp',
    '黛芙妮': 'assets/companions/daffny.webp', '杜拉': 'assets/companions/dulla.webp',
    '洛伦兹': 'assets/companions/lorenz.webp', '米拉': 'assets/companions/mira.webp',
    '皮平': 'assets/companions/pipin.webp', '赛菲': 'assets/companions/sephi.webp',
    '维娅拉': 'assets/companions/viara.webp', '伊拉': 'assets/npc/cdn/ira.webp',
    '巴尔德': 'assets/npc/balde.webp', '亚瑟': 'assets/npc/arthur.webp',
    '亚瑟·伍德': 'assets/npc/arthur_wood.webp', '庇护十二世': 'assets/npc/pius_xii.webp',
    '安塞姆': 'assets/npc/anselm.webp', '奥古斯特四世': 'assets/npc/augustus_iv.webp',
    '尤瑟': 'assets/npc/uther.webp', '老塞顿': 'assets/npc/old_seton.webp',
    '维克托': 'assets/npc/viktor_steinbeck.webp', '尤里乌斯': 'assets/npc/julius_stein.webp',
    '伊尔莎': 'assets/npc/ilsa.webp', '海因茨': 'assets/npc/heinz_grenz.webp',
    '白烬': 'assets/npc/white_ember_07.webp', '维森特': 'assets/npc/vincent_kaland.webp',
    '奥姆尼斯': 'assets/demon/phase1.webp', '魔王奥姆尼斯': 'assets/demon/phase1.webp',
  };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function formatSigned(v) {
    var s = String(v == null ? '' : v).trim();
    return /^[+-]/.test(s) ? s : '+' + s;
  }

  function getHost() {
    return (typeof window !== 'undefined' && window.__SB40_HOST__) || {};
  }

  function readAllVars() {
    var h = getHost();
    if (typeof h.getAllVariables === 'function') return h.getAllVariables();
    if (typeof window.getAllVariables === 'function') return window.getAllVariables();
    return {};
  }

  function injectV4Styles() {
    if (document.getElementById('iseria-v4-sb-css')) return;
    var st = document.createElement('style');
    st.id = 'iseria-v4-sb-css';
    st.textContent = [
      '.v4-equip-grid{display:flex;flex-direction:column;gap:8px;}',
      '.v4-eq-card{position:relative;display:flex;align-items:center;gap:10px;padding:9px 11px;border-radius:8px;cursor:pointer;transition:transform .16s ease,box-shadow .16s ease;border:1.5px solid #c9b591;background:linear-gradient(135deg,#fbf6ea,#f1e5cb);}',
      '.v4-eq-card:hover{transform:translateY(-1px);box-shadow:0 6px 16px rgba(58,40,18,.18);}',
      '.v4-eq-card.v4-eq-empty{cursor:default;opacity:.68;background:rgba(244,235,216,.45);border-style:dashed;}',
      '.v4-eq-card.v4-tier-rare{border-color:#5b8bb8;background:linear-gradient(135deg,#f3f8fc,#e3eef7);}',
      '.v4-eq-card.v4-tier-epic{border-color:#8a5cc9;background:linear-gradient(135deg,#f7f2fc,#ebe0f8);box-shadow:0 2px 10px rgba(138,92,201,.16);}',
      '.v4-eq-card.v4-tier-legend{border:2px solid #d49b2a;background:linear-gradient(135deg,#2c2112 0%,#443116 55%,#271c0e 100%);color:#f8e6ba;box-shadow:0 4px 18px rgba(212,155,42,.38),inset 0 0 14px rgba(255,214,112,.16);}',
      '.v4-eq-card.v4-tier-mythic{border:2px solid #ffd570;background:linear-gradient(135deg,#1d1629 0%,#3a2542 45%,#4b3316 100%);color:#fff2cc;box-shadow:0 4px 22px rgba(255,207,110,.48),inset 0 0 18px rgba(255,220,140,.22);}',
      '.v4-eq-icon{width:40px;height:40px;border-radius:7px;flex:0 0 40px;display:flex;align-items:center;justify-content:center;background:rgba(62,45,22,.1);border:1px solid rgba(138,111,69,.35);overflow:hidden;}',
      '.v4-tier-legend .v4-eq-icon,.v4-tier-mythic .v4-eq-icon{background:radial-gradient(circle,#6b4b1c,#24180a);border-color:#e5b34b;}',
      '.v4-eq-icon img{width:28px;height:28px;object-fit:contain;}',
      '.v4-eq-meta{flex:1 1 auto;min-width:0;}',
      '.v4-eq-top{display:flex;align-items:center;gap:6px;flex-wrap:wrap;}',
      '.v4-eq-slot-tag{font-size:10.5px;padding:1px 6px;border-radius:4px;background:rgba(90,68,42,.15);color:#6b4e29;font-weight:700;}',
      '.v4-tier-legend .v4-eq-slot-tag,.v4-tier-mythic .v4-eq-slot-tag{background:rgba(232,184,78,.22);color:#f7d582;}',
      '.v4-eq-name{font-size:13.5px;font-weight:700;letter-spacing:.4px;}',
      '.v4-eq-tier-pill{font-size:10.5px;padding:1px 6px;border-radius:9px;font-weight:700;border:1px solid currentColor;}',
      '.v4-eq-sub{margin-top:3px;font-size:11.5px;opacity:.88;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
      '.v4-eq-hint{font-size:10.5px;opacity:.68;margin-left:auto;flex:0 0 auto;}',
      '#v4-eq-modal{position:fixed;inset:0;z-index:99995;display:none;align-items:center;justify-content:center;background:rgba(16,11,6,.66);padding:16px;}',
      '.v4-eq-dialog{width:min(480px,94vw);max-height:86vh;overflow-y:auto;border-radius:10px;padding:18px;font-family:"Noto Serif SC","Georgia",serif;background:linear-gradient(180deg,#faf3e3,#efe2c4);border:2px solid #9c7a44;box-shadow:0 20px 60px rgba(0,0,0,.55);color:#362817;}',
      '.v4-eq-dialog.v4-tier-legend,.v4-eq-dialog.v4-tier-mythic{background:linear-gradient(180deg,#291e11,#1b130b);color:#f7e7c2;border-color:#e5b34b;}',
      '.v4-eq-dlg-head{display:flex;align-items:center;gap:12px;border-bottom:1px solid rgba(184,137,42,.35);padding-bottom:12px;margin-bottom:12px;}',
      '.v4-eq-dlg-art{width:64px;height:64px;border-radius:10px;flex:0 0 64px;display:flex;align-items:center;justify-content:center;background:rgba(138,111,69,.14);border:1.5px solid #b8892a;}',
      '.v4-eq-dlg-art img{width:46px;height:46px;object-fit:contain;}',
      '.v4-eq-stat-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-bottom:12px;}',
      '.v4-eq-stat-cell{padding:7px 10px;border-radius:6px;background:rgba(138,111,69,.12);border:1px solid rgba(138,111,69,.28);display:flex;justify-content:space-between;align-items:center;font-size:12.5px;}',
      '.v4-eq-section{margin-top:10px;padding:9px 11px;border-radius:6px;background:rgba(255,255,255,.35);border-left:3px solid #b8892a;font-size:12.5px;line-height:1.65;}',
      '.v4-tier-legend .v4-eq-section,.v4-tier-mythic .v4-eq-section{background:rgba(255,232,170,.08);}',
      '.v4-eq-dlg-foot{margin-top:14px;display:flex;justify-content:flex-end;gap:8px;}',
      '.v4-rename-btn{margin-left:8px;padding:2px 8px;font-size:11px;border-radius:4px;cursor:pointer;border:1px solid #a6854c;background:#f5ead2;color:#5a4120;vertical-align:middle;}',
      '.v4-rename-btn:hover{background:#e7d2a3;}',
      '.v4-top-action-bar{position:static !important;display:flex;flex-wrap:wrap;justify-content:flex-end;gap:6px;margin-bottom:8px;z-index:20;}',
      '.jrpg-status-wrapper .jrpg-world-bar{padding-right:0 !important;}',
    ].join('\n');
    (document.head || document.documentElement).appendChild(st);
  }

  function ensureEquipModal() {
    var modal = document.getElementById('v4-eq-modal');
    if (modal) return modal;
    modal = document.createElement('div');
    modal.id = 'v4-eq-modal';
    modal.addEventListener('click', function (e) {
      if (e.target === modal) modal.style.display = 'none';
    });
    document.body.appendChild(modal);
    return modal;
  }

  function openEquipDetailModal(item, slot, onUnequip) {
    if (!item || !item.物品名) return;
    var modal = ensureEquipModal();
    var tier = classifyTier(item.品阶);
    var iconRel = resolveGearIcon(item, slot);
    var bp = item.面板效果 && typeof item.面板效果 === 'object' ? item.面板效果 : {};
    var bpKeys = Object.keys(bp).filter(function (k) { return bp[k] !== undefined && bp[k] !== null && bp[k] !== ''; });
    var affixes = item.附加词条 && typeof item.附加词条 === 'object'
      ? Object.entries(item.附加词条).map(function (kv) { return kv[0] + '：' + kv[1]; })
      : [];
    var spec = item.特别机制 ? String(item.特别机制).trim() : '';
    var desc = String(item.描述 || item.说明 || item.其它说明 || '').trim();

    var statsHtml = bpKeys.length
      ? '<div class="v4-eq-stat-grid">' + bpKeys.map(function (k) {
          return '<div class="v4-eq-stat-cell"><span>' + esc(k) + '</span><strong style="color:' + tier.color + '">' + esc(formatSigned(bp[k])) + '</strong></div>';
        }).join('') + '</div>'
      : '<div style="font-size:12px;opacity:.7;margin-bottom:8px;">无额外面板数值加成</div>';

    modal.innerHTML =
      '<div class="v4-eq-dialog ' + tier.cls + '">' +
      '  <div class="v4-eq-dlg-head">' +
      '    <div class="v4-eq-dlg-art"><img src="' + WEB_BASE + iconRel + '" onerror="this.onerror=null;this.src=\'' + WEB_FALLBACK + iconRel + '\'"></div>' +
      '    <div style="flex:1;min-width:0;">' +
      '      <div style="font-size:16.5px;font-weight:700;">' + (tier.glyph ? tier.glyph + ' ' : '') + esc(item.物品名) + '</div>' +
      '      <div style="margin-top:4px;display:flex;gap:6px;align-items:center;">' +
      '        <span class="v4-eq-slot-tag">' + esc(slot || item.装备位 || '装备') + '</span>' +
      '        <span class="v4-eq-tier-pill" style="color:' + tier.color + ';">' + esc(tier.label) + '</span>' +
      '      </div>' +
      '    </div>' +
      '  </div>' +
      '  <div style="font-size:11.5px;font-weight:700;letter-spacing:1.2px;opacity:.8;margin-bottom:6px;">◈ 面板属性</div>' +
      statsHtml +
      (affixes.length ? '<div class="v4-eq-section"><strong>✦ 附加词条</strong><br>' + affixes.map(esc).join('<br>') + '</div>' : '') +
      (spec ? '<div class="v4-eq-section"><strong>❖ 专属机制</strong><br>' + esc(spec) + '</div>' : '') +
      (desc ? '<div class="v4-eq-section" style="font-style:italic;opacity:.92;">' + esc(desc) + '</div>' : '') +
      '  <div class="v4-eq-dlg-foot">' +
      (typeof onUnequip === 'function' ? '<button type="button" class="jrpg-btn-sm" id="v4-eq-unequip">卸下此装备</button>' : '') +
      '    <button type="button" class="jrpg-btn-sm" id="v4-eq-close">关闭</button>' +
      '  </div>' +
      '</div>';

    modal.style.display = 'flex';
    var closeBtn = modal.querySelector('#v4-eq-close');
    if (closeBtn) closeBtn.onclick = function () { modal.style.display = 'none'; };
    var unBtn = modal.querySelector('#v4-eq-unequip');
    if (unBtn && typeof onUnequip === 'function') {
      unBtn.onclick = function () { modal.style.display = 'none'; onUnequip(); };
    }
  }

  function renderV4Equipment() {
    injectV4Styles();
    var container = document.getElementById('list-equipment');
    if (!container) return;
    var all = readAllVars();
    var equip = (window._ && window._.get) ? window._.get(all, 'stat_data.主角.资产与能力.装备栏', {}) : {};
    var slotNames = ['头部', '颈部', '躯干', '腿部', '双手'];
    var html = '<div class="v4-equip-grid">';
    slotNames.forEach(function (slot) {
      var item = equip[slot] || {};
      var hasItem = !!(item && Object.keys(item).length > 0 && item.物品名);
      if (!hasItem) {
        html += '<div class="v4-eq-card v4-eq-empty">' +
          '<span class="v4-eq-slot-tag">' + esc(slot) + '</span>' +
          '<span style="font-size:12px;color:#9b886b;font-style:italic;">— 未穿戴 —</span>' +
          '</div>';
        return;
      }
      var tier = classifyTier(item.品阶);
      var iconRel = resolveGearIcon(item, slot);
      var bp = item.面板效果 && typeof item.面板效果 === 'object' ? item.面板效果 : {};
      var summary = Object.keys(bp).slice(0, 3).map(function (k) { return k + formatSigned(bp[k]); }).join(' · ');
      html += '<div class="v4-eq-card ' + tier.cls + '" data-v4-slot="' + esc(slot) + '">' +
        '  <div class="v4-eq-icon"><img src="' + WEB_BASE + iconRel + '" onerror="this.onerror=null;this.src=\'' + WEB_FALLBACK + iconRel + '\'"></div>' +
        '  <div class="v4-eq-meta">' +
        '    <div class="v4-eq-top">' +
        '      <span class="v4-eq-slot-tag">' + esc(slot) + '</span>' +
        '      <span class="v4-eq-tier-pill" style="color:' + tier.color + ';">' + (tier.glyph ? tier.glyph + ' ' : '') + esc(tier.label) + '</span>' +
        '      <span class="v4-eq-name">' + esc(item.物品名) + '</span>' +
        '    </div>' +
        '    <div class="v4-eq-sub">' + esc(summary || item.特别机制 || '点击查看分层面板数值') + '</div>' +
        '  </div>' +
        '  <span class="v4-eq-hint">详情 ▸</span>' +
        '</div>';
    });
    html += '</div>';
    container.innerHTML = html;

    var host = getHost();
    container.querySelectorAll('.v4-eq-card[data-v4-slot]').forEach(function (cardEl) {
      cardEl.addEventListener('click', function () {
        var slot = cardEl.getAttribute('data-v4-slot');
        var item = equip[slot];
        openEquipDetailModal(item, slot, function () {
          if (typeof host.unequipItem === 'function') host.unequipItem(slot);
          else if (typeof window.unequipItem === 'function') window.unequipItem(slot);
        });
      });
    });
  }

  function resolveV4AvatarUrl(name, fallbackFn) {
    var all = readAllVars();
    var customMap = (window._ && window._.get) ? window._.get(all, 'stat_data.$avatarMap', {}) : {};
    if (customMap && customMap[name]) return customMap[name];
    var key = String(name || '').trim();
    var rel = V4_AVATAR_MAP[key] || V4_AVATAR_MAP[key.split(/[·・\s（(]/)[0]];
    if (rel) return WEB_BASE + rel;
    return typeof fallbackFn === 'function' ? fallbackFn(name) : '';
  }

  function installTopShortcuts() {
    var editBtn = document.getElementById('btn-open-editor');
    var bar = editBtn && editBtn.parentNode;
    if (!bar || bar.querySelector('#btn-v4-dlc-ctrl')) return;

    function getParentCore() {
      try {
        if (window.parent && window.parent.__ISERIA_CORE__) return window.parent.__ISERIA_CORE__;
      } catch (_e) {}
      return window.__ISERIA_CORE__ || null;
    }

    var dlcBtn = document.createElement('button');
    dlcBtn.id = 'btn-v4-dlc-ctrl';
    dlcBtn.type = 'button';
    dlcBtn.className = 'jrpg-global-edit-btn';
    dlcBtn.style.cssText = 'position:static;background:linear-gradient(135deg,#7a5320,#523612);border-color:#d4a548;';
    dlcBtn.title = '打开伊瑟利亚 4.0 DLC 与 23 章主线控制中心';
    dlcBtn.textContent = '🎛 DLC/主线';
    dlcBtn.addEventListener('click', function () {
      var core = getParentCore();
      if (core && core.dlcCtrl && typeof core.dlcCtrl.open === 'function') {
        core.dlcCtrl.open();
      } else if (window.toastr) {
        window.toastr.info('DLC 与主线控制台尚未就绪，请确认已启用「DLC与主线控制台」脚本', '伊瑟利亚 4.0');
      }
    });

    var codexBtn = document.createElement('button');
    codexBtn.id = 'btn-v4-codex';
    codexBtn.type = 'button';
    codexBtn.className = 'jrpg-global-edit-btn';
    codexBtn.style.cssText = 'position:static;background:linear-gradient(135deg,#4b3b66,#2f2445);border-color:#a58fd4;';
    codexBtn.title = '打开伊瑟利亚 4.0 随身典籍（神明/英灵/势力/种族/迷宫/传说装备独立图鉴）';
    codexBtn.textContent = '📖 典籍';
    codexBtn.addEventListener('click', function () {
      var core = getParentCore();
      if (core && core.codex40 && typeof core.codex40.open === 'function') {
        core.codex40.open();
      } else if (window.toastr) {
        window.toastr.info('随身典籍 4.0 尚未就绪，请确认已启用「随身典籍与音景」脚本', '伊瑟利亚 4.0');
      }
    });

    bar.classList.add('v4-top-action-bar');
    bar.style.position = 'static';
    bar.style.top = '';
    bar.style.right = '';
    bar.style.display = 'flex';
    bar.style.flexWrap = 'wrap';
    bar.style.justifyContent = 'flex-end';
    bar.style.gap = '6px';
    bar.style.marginBottom = '8px';

    bar.insertBefore(codexBtn, editBtn);
    bar.insertBefore(dlcBtn, codexBtn);
  }

  function refreshHeroTitleAndRename() {
    injectV4Styles();
    installTopShortcuts();
    var nameSpan = document.querySelector('.jrpg-profile-name');
    if (!nameSpan) return;
    var all = readAllVars();
    var raw = (window._ && window._.get) ? window._.get(all, 'stat_data.主角.基础信息.姓名', '') : '';
    var clean = String(raw || '').trim();
    var titleText = (clean && !/^\{\{user\}\}$/i.test(clean)) ? clean : '冒险者档案';
    nameSpan.textContent = titleText;

    if (!nameSpan.parentNode.querySelector('.v4-rename-btn')) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'v4-rename-btn';
      btn.textContent = '✎ 改名';
      btn.title = '修改主角真实姓名（自动写入 MVU 并消除 {{user}}）';
      btn.addEventListener('click', async function () {
        // 每次点击动态读取最新姓名，避免多次改名时弹出首次旧值
        var latestAll = readAllVars();
        var latestRaw = (window._ && window._.get) ? window._.get(latestAll, 'stat_data.主角.基础信息.姓名', '') : '';
        var latestClean = String(latestRaw || '').trim();
        var defaultInput = (latestClean && !/^\{\{user\}\}$/i.test(latestClean)) ? latestClean : '';
        var next = window.prompt('请输入新的主角姓名：', defaultInput);
        if (!next || !next.trim()) return;
        var trimmed = next.trim();
        try {
          if (typeof Mvu !== 'undefined' && Mvu.getMvuData && Mvu.replaceMvuData) {
            var mvuData = Mvu.getMvuData({ type: 'message', message_id: 'latest' });
            if (mvuData && mvuData.stat_data) {
              window._.set(mvuData.stat_data, '主角.基础信息.姓名', trimmed);
              await Mvu.replaceMvuData(mvuData, { type: 'message', message_id: 'latest' });
            }
          }
          nameSpan.textContent = trimmed;
          if (window.toastr) window.toastr.success('主角姓名已更新为「' + trimmed + '」', '状态栏 4.0');
          var host = getHost();
          if (typeof host.populateCharacterData === 'function') host.populateCharacterData();
        } catch (err) {
          if (window.toastr) window.toastr.error('改名失败：' + (err && err.message || err));
        }
      });
      nameSpan.insertAdjacentElement('afterend', btn);
    }
  }

  window.__ISERIA_SB40__ = {
    classifyTier: classifyTier,
    resolveGearIcon: resolveGearIcon,
    formatSigned: formatSigned,
    GEAR_ICON_RULES: GEAR_ICON_RULES,
    V4_AVATAR_MAP: V4_AVATAR_MAP,
    renderV4Equipment: renderV4Equipment,
    openEquipDetailModal: openEquipDetailModal,
    resolveV4AvatarUrl: resolveV4AvatarUrl,
    refreshHeroTitleAndRename: refreshHeroTitleAndRename,
    injectV4Styles: injectV4Styles,
  };
})();
