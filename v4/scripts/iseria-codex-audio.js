/**
 * Iseria 4.0 Independent Portable Codex (7 Categories) + Adaptive Ambient Soundscape
 * 特性：
 *   1. 随身独立典籍（7 大独立列表页签：神明 / 英灵 / 势力组织 / 种族 / 迷宫秘境与BOSS / 世界体系 / 人物志）
 *      - 直接动态索引当前绑定世界书，零冗余复制、永不脱节；支持实时关键词搜索与高清配图
 *   2. 可选场景自适应氛围音景（默认静音，绝不擅自出声）
 *      - WebAudio 零外链纯合成 6 景轻氛围（酒馆暖炉 / 圣殿圣咏 / 极北寒风 / 海岸潮汐 / 战斗战鼓 / 荒野微风）
 *      - 自动随世界位置/天气/场景态柔和过渡，支持调节音量、锁定场景与自定义音频 URL
 *   3. 统一接入 Core.dock 右下角工具匣，同时暴露 Core.codex40 / Core.audio40 供状态栏顶部快捷呼出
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

  const KNOWN_PREFIX_RE = /^(?:神明|英灵|势力|组织|种族|附属种族|迷宫|秘境|魔物BOSS|世界|体系|角色)\//;

  function isEntryEnabled(e) {
    if (!e) return false;
    if (typeof e.enabled === 'boolean') return e.enabled;
    if (typeof e.disable === 'boolean') return !e.disable;
    return true;
  }

  function isDlcOrPrequelEntry(name) {
    return /^\[DLC\]|^角色\/前传·|^【同人角色】/.test(name) || PREQUEL_EXTRA_GODS.has(name) || name === '种族/鼠人';
  }

  // ===== 7 大独立图鉴分类定义 =====
  const CODEX_CATEGORIES = [
    { id: 'gods', label: '神明', icon: '✦', match: (n) => /^神明\//.test(n) && !/控制器/.test(n) },
    { id: 'spirits', label: '英灵', icon: '✧', match: (n) => /^英灵\//.test(n) },
    { id: 'factions', label: '势力与组织', icon: '🏰', match: (n) => /^(势力|组织)\//.test(n) },
    { id: 'races', label: '种族', icon: '🧬', match: (n) => /^(种族|附属种族)\//.test(n) },
    { id: 'dungeons', label: '迷宫与强敌', icon: '⚔', match: (n) => /^(迷宫|秘境|魔物BOSS)\//.test(n) },
    { id: 'lore', label: '世界体系', icon: '📜', match: (n) => /^(世界|体系)\//.test(n) || n === '世界总纲' || n === '区域速览' },
    {
      id: 'people',
      label: '人物志',
      icon: '👤',
      match: (n) => /^角色\//.test(n) || /^【同人角色】/.test(n) || /(?:\/|（)(?:勇者|魔女|贤者|神龙)候选/.test(n) || /^魔王·奥姆尼斯$/.test(n),
    },
  ];

  function evalLoreEjsSafe(raw, statData) {
    const src = String(raw || '');
    if (!src.includes('<%') || /\bawait\b|@@preprocessing/.test(src)) return '';
    try {
      let code = 'var __buf = ""; function print(s){ if (s != null) __buf += String(s); }\n';
      const re = /<%(=|-)?([\s\S]*?)%>/g;
      let last = 0;
      let m;
      while ((m = re.exec(src))) {
        if (m.index > last) code += '__buf += ' + JSON.stringify(src.slice(last, m.index)) + ';\n';
        if (m[1]) code += 'print(' + m[2] + ');\n';
        else code += m[2] + '\n';
        last = re.lastIndex;
      }
      if (last < src.length) code += '__buf += ' + JSON.stringify(src.slice(last)) + ';\n';
      code += 'return __buf;';
      const sd = statData && typeof statData === 'object' ? statData : {};
      function getvar(pathStr, opts) {
        const def = opts && Object.prototype.hasOwnProperty.call(opts, 'defaults') ? opts.defaults : undefined;
        if (pathStr === 'stat_data') return sd;
        const p = String(pathStr || '').replace(/^stat_data\./, '');
        let cur = sd;
        for (const k of p.split('.')) {
          if (cur == null || typeof cur !== 'object') return def;
          cur = cur[k];
        }
        return cur === undefined ? def : cur;
      }
      const fn = new Function('stat_data', 'getvar', 'isFloorZero', code);
      return String(fn(sd, getvar, false) || '');
    } catch (_e) {
      return '';
    }
  }

  function cleanLoreText(raw, statData, entryName) {
    const src = String(raw || '');
    if (src.includes('<%') && !/\bawait\b|@@preprocessing/.test(src)) {
      const baseSd = statData && typeof statData === 'object' ? statData : {};
      // 浅克隆并清空 同伴 映射，避免已入队同伴因世界书顶层 `if (!stat_data.同伴[name])` 门控在典籍里变空
      const codexSd = Object.assign({}, baseSd, { 同伴: {} });
      let rendered = evalLoreEjsSafe(src, codexSd).trim();
      // 查看未启用的 880 前传条目时若因 1497 年门控返回空串，自动以前传 880 上下文重试一次
      if (!rendered && !(codexSd.世界 && codexSd.世界.前传开启)) {
        const prequelSd = Object.assign({}, codexSd, {
          世界: Object.assign({}, codexSd.世界 || {}, { 前传开启: true, 日期: '圣光历880年5月1日' }),
        });
        rendered = evalLoreEjsSafe(src, prequelSd).trim();
      }
      if (rendered) {
        return rendered
          .replace(/^<[^\s>]+>\s*/g, '')
          .replace(/\s*<\/[^\s>]+>\s*$/g, '')
          .replace(/\{\{[\s\S]*?\}\}/g, '')
          .replace(/\n{3,}/g, '\n\n')
          .trim();
      }
    }
    return src
      .replace(/<%[\s\S]*?%>/g, '')
      .replace(/\{\{[\s\S]*?\}\}/g, '')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  function formatCodexTitle(name) {
    if (/^【同人角色】/.test(name)) {
      return name.replace(/^【同人角色】/, '') + ' · 异界客串';
    }
    if (KNOWN_PREFIX_RE.test(name)) {
      return name.replace(KNOWN_PREFIX_RE, '').replace(/\//g, ' · ');
    }
    return name.replace(/\//g, ' · ');
  }

  /**
   * 分类索引世界书条目。默认 hideDisabledDlc=true 自动隐藏未启用的 DLC/前传/客串条目以防剧透；
   * 可选 onlyEnabled=true 进一步仅展示所有当前已启用条目；可选 statData 用于实时渲染 EJS 角色卡（四传奇/魔王等）。
   */
  function classifyWorldbookEntries(entries, opts = {}) {
    const hideDisabledDlc = opts.hideDisabledDlc !== false;
    const onlyEnabled = !!opts.onlyEnabled;
    const statData = opts.statData || null;
    const buckets = {};
    for (const cat of CODEX_CATEGORIES) buckets[cat.id] = [];
    for (const e of (Array.isArray(entries) ? entries : [])) {
      const name = String((e && (e.name || e.comment)) || '').trim();
      if (!name) continue;
      const enabled = isEntryEnabled(e);
      if (onlyEnabled && !enabled) continue;
      if (hideDisabledDlc && !enabled && isDlcOrPrequelEntry(name)) continue;
      const body = cleanLoreText(e.content, statData, name);
      if (body.length < 12) continue;
      for (const cat of CODEX_CATEGORIES) {
        if (cat.match(name)) {
          buckets[cat.id].push({
            id: e.id ?? e.uid ?? name,
            fullName: name,
            title: formatCodexTitle(name),
            body,
            enabled,
            category: cat.id,
          });
          break;
        }
      }
    }
    for (const cat of CODEX_CATEGORIES) {
      buckets[cat.id].sort((a, b) => a.title.localeCompare(b.title, 'zh-Hans-CN'));
    }
    return buckets;
  }

  // ===== 6 景自适应氛围音景定义 =====
  const AMBIENT_PRESETS = {
    tavern: { name: '炉火旅馆', icon: '🔥', freqs: [146.83, 220.0, 293.66], noiseGain: 0.018, filterHz: 420, pulseHz: 0 },
    cathedral: { name: '圣殿圣咏', icon: '⛪', freqs: [130.81, 196.0, 261.63, 392.0], noiseGain: 0.008, filterHz: 320, pulseHz: 0 },
    frost: { name: '极北寒风', icon: '❄', freqs: [110.0, 164.81, 246.94], noiseGain: 0.045, filterHz: 680, pulseHz: 0 },
    sea: { name: '海岸潮汐', icon: '🌊', freqs: [123.47, 185.0, 246.94], noiseGain: 0.036, filterHz: 520, pulseHz: 0.14 },
    combat: { name: '战鼓临阵', icon: '⚔', freqs: [82.41, 123.47, 164.81], noiseGain: 0.024, filterHz: 260, pulseHz: 1.8 },
    wilds: { name: '林野微风', icon: '🌿', freqs: [164.81, 246.94, 329.63], noiseGain: 0.022, filterHz: 560, pulseHz: 0.2 },
  };

  function detectAmbientScene(statData) {
    const sd = statData || {};
    const flags = sd.$flags || {};
    if (flags.sceneMode === 'combat' || flags.sceneMode === 'war' || (sd.敌人 && Object.keys(sd.敌人).length > 0)) {
      return 'combat';
    }
    const w = sd.世界 || {};
    const txt = [w.当前位置, w.当前地点, w.天气].filter(Boolean).join(' ');
    if (/圣光大教堂|圣都|修道院|神殿|祭坛|教堂|钟塔|时钟塔/.test(txt)) return 'cathedral';
    if (/尼弗海姆|霜牙|冰原|雪山|多尔海姆|暴雪|寒铁/.test(txt)) return 'frost';
    if (/港|海|莫尔纳斯|珊瑚|潮汐|涅瑞廷|梅萨利亚|林登|灯塔/.test(txt)) return 'sea';
    if (/旅店|酒馆|集市|王宫|城|镇|工坊|商会|公会/.test(txt)) return 'tavern';
    return 'wilds';
  }

  const CSS = `
#iv4-codex-modal, #iv4-audio-pop{
  font-family:"Noto Serif SC","Songti SC",serif; color:#362817;
}
#iv4-codex-modal{
  position:fixed; inset:0; z-index:99991; display:none; align-items:center; justify-content:center;
  background:rgba(16,11,5,.7); padding:14px;
}
#iv4-codex-box{
  width:min(980px,96vw); height:min(820px,90vh); display:flex; flex-direction:column; overflow:hidden;
  border-radius:10px; border:2px solid #8a6d3f;
  background:radial-gradient(circle at 20% 10%, #faf3e0 0%, #ede0be 70%, #decb9b 100%);
  box-shadow:0 24px 80px rgba(10,6,2,.65);
}
#iv4-codex-box, #iv4-codex-box *{ box-sizing:border-box; }
.iv4c-hd{
  display:flex; align-items:center; gap:10px; padding:10px 15px; flex-wrap:wrap;
  background:linear-gradient(180deg,#f8f0dc,#eadab6); border-bottom:1.5px solid #9b7d4c;
}
.iv4c-title{ font-size:17px; font-weight:700; letter-spacing:1.8px; }
.iv4c-search{
  margin-left:auto; width:min(260px,55vw); padding:5px 10px; border-radius:6px;
  border:1px solid #9b7d4c; background:#fffaf0; color:#362817; font-size:12.5px;
}
.iv4c-close{ cursor:pointer; border:1px solid #4e3619; background:#5a3f1e; color:#f8eed6; border-radius:5px; padding:4px 10px; font-size:12px; }
.iv4c-tabs{ display:flex; gap:5px; padding:8px 14px; flex-wrap:wrap; background:rgba(218,198,154,.45); border-bottom:1px solid rgba(138,109,63,.35); }
.iv4c-tab{
  cursor:pointer; padding:4px 11px; border-radius:14px; font-family:inherit; font-size:12px; font-weight:700;
  border:1px solid rgba(138,109,63,.42); background:rgba(255,250,240,.68); color:#5a4324;
}
.iv4c-tab.active{ background:linear-gradient(180deg,#9c702d,#73501a); color:#fff7e4; border-color:#4e3410; }
.iv4c-main{ flex:1 1 auto; display:flex; min-height:0; }
.iv4c-list{
  width:270px; flex:0 0 270px; overflow-y:auto; padding:10px;
  border-right:1px solid rgba(138,109,63,.35); background:rgba(246,236,210,.55);
  display:flex; flex-direction:column; gap:5px;
}
.iv4c-item{
  padding:7px 10px; border-radius:6px; cursor:pointer; font-size:12.5px; font-weight:600;
  border:1px solid transparent; background:rgba(255,251,242,.6); color:#3d2c17;
}
.iv4c-item:hover{ border-color:#b8892a; background:#fdf4dc; }
.iv4c-item.active{ border-color:#9c6e22; background:linear-gradient(135deg,#3e2b15,#5f401c); color:#fdf0d0; }
.iv4c-detail{ flex:1 1 auto; overflow-y:auto; padding:16px 20px; }
.iv4c-detail-hd{ display:flex; align-items:center; gap:12px; margin-bottom:12px; padding-bottom:10px; border-bottom:1.5px solid rgba(138,109,63,.35); }
.iv4c-detail-hd img{ width:56px; height:56px; border-radius:8px; object-fit:cover; border:1.5px solid #9c7a44; background:#2a1f12; }
.iv4c-detail-body{ font-size:13.5px; line-height:1.78; white-space:pre-wrap; color:#362817; }
@media (max-width:740px){
  .iv4c-main{ flex-direction:column; }
  .iv4c-list{ width:100%; flex:0 0 36%; border-right:none; border-bottom:1px solid rgba(138,109,63,.35); }
}
#iv4-audio-pop{
  position:fixed; right:66px; bottom:74px; z-index:99985; width:285px; display:none;
  border-radius:10px; padding:12px; border:1.5px solid #9b7d4c;
  background:linear-gradient(180deg,#faf2df,#eadab6); box-shadow:0 14px 40px rgba(14,8,2,.52);
}
#iv4-audio-pop .iv4a-row{ display:flex; align-items:center; justify-content:space-between; gap:8px; margin-top:8px; font-size:12px; }
#iv4-audio-pop .iv4a-grid{ display:grid; grid-template-columns:repeat(2,1fr); gap:5px; margin-top:8px; }
#iv4-audio-pop .iv4a-btn{
  cursor:pointer; padding:5px 7px; border-radius:6px; font-family:inherit; font-size:11.5px; font-weight:700;
  border:1px solid rgba(138,109,63,.45); background:rgba(255,250,240,.75); color:#4a3519;
}
#iv4-audio-pop .iv4a-btn.active{ background:#6b4b1e; color:#fff7e4; border-color:#3a270d; }
`;

  function mountCodexAndAudio() {
    const core = getCore();
    if (!core) return null;

    let dockCodexOff = null;
    let dockAudioOff = null;
    let audioCtx = null;
    let audioNodes = [];
    let masterGainNode = null;
    let customAudioEl = null;
    let sceneBusOff = null;
    let ecoBusOff = null;

    function stopSynth() {
      for (const n of audioNodes.splice(0)) {
        try { if (typeof n.stop === 'function') n.stop(); } catch (_e) {}
        try { if (typeof n.disconnect === 'function') n.disconnect(); } catch (_e) {}
      }
      masterGainNode = null;
      if (customAudioEl) {
        try { customAudioEl.pause(); } catch (_e) {}
      }
    }

    const mod = core.modules.register('codex-audio-40', () => {
      stopSynth();
      if (audioCtx) { try { audioCtx.close(); } catch (_e) {} audioCtx = null; }
      if (dockCodexOff) { try { dockCodexOff(); } catch (_e) {} dockCodexOff = null; }
      if (dockAudioOff) { try { dockAudioOff(); } catch (_e) {} dockAudioOff = null; }
      if (sceneBusOff) { try { sceneBusOff(); } catch (_e) {} sceneBusOff = null; }
      if (ecoBusOff) { try { ecoBusOff(); } catch (_e) {} ecoBusOff = null; }
    });

    function ensureStyle() {
      const pdoc = core.env.pdoc;
      if (!pdoc || typeof pdoc.createElement !== 'function') return null;
      if (!pdoc.getElementById('iv4-codex-audio-css')) {
        const st = pdoc.createElement('style');
        st.id = 'iv4-codex-audio-css';
        st.textContent = CSS;
        (pdoc.head || pdoc.documentElement).appendChild(st);
        mod.trackEl(st);
      }
      return pdoc;
    }

    // ==================== 1. 随身独立典籍 4.0 ====================
    let codexModal = null;
    let codexOpen = false;
    let codexTab = 'gods';
    let codexQuery = '';
    let codexSelected = '';
    let codexHideDisabledDlc = true;
    let codexComposing = false;
    let cachedEntries = null;
    let cachedBuckets = null;

    async function loadCodexBuckets(forceReload) {
      if (forceReload || !cachedEntries) {
        const getWb = resolveGlobalFn('getWorldbook', core);
        const getCharWb = resolveGlobalFn('getCharWorldbookNames', core);
        if (!getWb) {
          cachedEntries = [];
        } else {
          let wbName = '伊瑟利亚4.0';
          if (getCharWb) {
            try {
              const wb = getCharWb('current');
              if (wb && wb.primary) wbName = wb.primary;
            } catch (_e) {}
          }
          cachedEntries = await getWb(wbName);
        }
      }
      const mvuRead = core.mvu.read({ preferLatest: true, walkBack: true, allowChatFallback: true });
      cachedBuckets = classifyWorldbookEntries(cachedEntries, {
        hideDisabledDlc: codexHideDisabledDlc,
        statData: mvuRead && mvuRead.statData,
      });
      return cachedBuckets;
    }

    function resolveCodexArt(item) {
      if (!item) return '';
      const baseName = String(item.title || '').split(' · ')[0].trim();
      if (item.category === 'spirits' || item.category === 'people') {
        if (core.proseRuntime && typeof core.proseRuntime.resolveUnifiedAvatar === 'function') {
          return core.proseRuntime.resolveUnifiedAvatar(baseName, item.fullName);
        }
      }
      if (item.category === 'dungeons' && core.proseRuntime && typeof core.proseRuntime.resolveSceneName === 'function') {
        const sc = core.proseRuntime.resolveSceneName(baseName);
        if (sc) return 'assets/scenes/' + encodeURIComponent(sc) + '.webp';
      }
      return '';
    }

    /**
     * 仅构建一次模态外框与顶部搜索栏，绝不在输入检索时重绘 <input>（保障焦点与中文 IME 组合输入不断裂）
     */
    function ensureCodexShell() {
      const pdoc = ensureStyle();
      if (!pdoc || !pdoc.body) return null;
      if (codexModal && codexModal.parentNode) return codexModal;

      const stale = pdoc.getElementById('iv4-codex-modal');
      if (stale && stale.parentNode) stale.parentNode.removeChild(stale);
      codexModal = pdoc.createElement('div');
      codexModal.id = 'iv4-codex-modal';
      codexModal.addEventListener('click', (e) => { if (e.target === codexModal) closeCodex(); });
      codexModal.innerHTML =
        '<div id="iv4-codex-box">' +
        '  <div class="iv4c-hd">' +
        '    <div class="iv4c-title">📖 伊瑟利亚 4.0 · 随身独立典籍</div>' +
        '    <label style="font-size:11.5px;display:inline-flex;align-items:center;gap:4px;cursor:pointer;color:#5a4324;user-select:none;" title="默认隐藏未启用的 DLC/前传条目以防剧透"><input type="checkbox" id="iv4c-hide-dlc" checked> 仅显示已启DLC</label>' +
        '    <input type="text" class="iv4c-search" id="iv4c-search" placeholder="🔍 搜索当前图鉴词条…">' +
        '    <button type="button" class="iv4c-close" id="iv4c-refresh" title="重新读取世界书">↻</button>' +
        '    <button type="button" class="iv4c-close" id="iv4c-close">✕</button>' +
        '  </div>' +
        '  <div class="iv4c-tabs" id="iv4c-tabs"></div>' +
        '  <div class="iv4c-main"><div class="iv4c-list" id="iv4c-list"></div><div class="iv4c-detail" id="iv4c-detail"></div></div>' +
        '</div>';

      pdoc.body.appendChild(codexModal);
      mod.trackEl(codexModal);

      codexModal.querySelector('#iv4c-close').addEventListener('click', closeCodex);
      codexModal.querySelector('#iv4c-refresh').addEventListener('click', async () => {
        await loadCodexBuckets(true);
        await renderCodexBody();
      });
      const hideDlcChk = codexModal.querySelector('#iv4c-hide-dlc');
      hideDlcChk.addEventListener('change', async () => {
        codexHideDisabledDlc = !!hideDlcChk.checked;
        await loadCodexBuckets(false);
        await renderCodexBody();
      });
      const searchInput = codexModal.querySelector('#iv4c-search');
      searchInput.addEventListener('compositionstart', () => { codexComposing = true; });
      searchInput.addEventListener('compositionend', () => {
        codexComposing = false;
        codexQuery = searchInput.value;
        renderCodexBody();
      });
      searchInput.addEventListener('input', () => {
        if (codexComposing) return;
        codexQuery = searchInput.value;
        renderCodexBody();
      });
      return codexModal;
    }

    async function renderCodexBody() {
      const modal = ensureCodexShell();
      if (!modal) return;
      const buckets = cachedBuckets || (await loadCodexBuckets(false));
      const q = codexQuery.trim().toLowerCase();
      const rawItems = buckets[codexTab] || [];
      const items = q
        ? rawItems.filter((it) => it.title.toLowerCase().includes(q) || it.body.toLowerCase().includes(q))
        : rawItems;

      let activeItem = items.find((it) => it.fullName === codexSelected) || items[0] || null;
      if (activeItem) codexSelected = activeItem.fullName;

      const tabsEl = modal.querySelector('#iv4c-tabs');
      const listEl = modal.querySelector('#iv4c-list');
      const detailEl = modal.querySelector('#iv4c-detail');
      if (!tabsEl || !listEl || !detailEl) return;

      tabsEl.innerHTML = CODEX_CATEGORIES.map((c) => {
        const cnt = (buckets[c.id] || []).length;
        return `<button type="button" class="iv4c-tab${c.id === codexTab ? ' active' : ''}" data-cat="${c.id}">${c.icon} ${c.label} (${cnt})</button>`;
      }).join('');

      listEl.innerHTML = items.length
        ? items.map((it) => `<div class="iv4c-item${activeItem && activeItem.fullName === it.fullName ? ' active' : ''}" data-fn="${escHtml(it.fullName)}">${escHtml(it.title)}</div>`).join('')
        : '<div style="padding:12px;font-size:12px;color:#7a6340;">暂无匹配词条</div>';

      const artRel = resolveCodexArt(activeItem);
      detailEl.innerHTML = activeItem
        ? '<div class="iv4c-detail-hd">' +
          (artRel ? `<img id="iv4c-art" alt="${escHtml(activeItem.title)}" src="${core.assets.fallbackSilhouette}">` : '') +
          `<div><div style="font-size:17px;font-weight:700;">${escHtml(activeItem.title)}</div><div style="font-size:11.5px;color:#7a6240;margin-top:2px;">${escHtml(activeItem.fullName)}</div></div></div>` +
          `<div class="iv4c-detail-body">${escHtml(activeItem.body)}</div>`
        : '<div style="padding:24px;color:#7a6340;">请从左侧选择一条典籍条目查阅。</div>';

      if (artRel) {
        const img = detailEl.querySelector('#iv4c-art');
        if (img) core.assets.loadImage(img, artRel, { repo: 'web', fallback: core.assets.fallbackSilhouette });
      }
      tabsEl.querySelectorAll('.iv4c-tab').forEach((btn) => {
        btn.addEventListener('click', () => {
          codexTab = btn.getAttribute('data-cat');
          codexSelected = '';
          renderCodexBody();
        });
      });
      listEl.querySelectorAll('.iv4c-item').forEach((row) => {
        row.addEventListener('click', () => {
          codexSelected = row.getAttribute('data-fn');
          renderCodexBody();
        });
      });
    }

    async function openCodex(cat) {
      if (cat && CODEX_CATEGORIES.some((c) => c.id === cat)) codexTab = cat;
      codexOpen = true;
      ensureCodexShell();
      await loadCodexBuckets(true);
      await renderCodexBody();
      if (codexModal) codexModal.style.display = 'flex';
      if (core.dock) core.dock.setActive('codex-40', true);
    }
    function closeCodex() {
      codexOpen = false;
      if (codexModal) codexModal.style.display = 'none';
      if (core.dock) core.dock.setActive('codex-40', false);
    }

    // ==================== 2. 可选场景自适应氛围音景 ====================
    const audioState = {
      enabled: false,
      autoFollow: true,
      scene: 'tavern',
      volume: 0.25,
      customUrl: '',
      popOpen: false,
    };

    function playAmbient(sceneKey) {
      stopSynth();
      if (!audioState.enabled) return;
      audioState.scene = AMBIENT_PRESETS[sceneKey] ? sceneKey : 'tavern';

      if (audioState.customUrl) {
        const pdoc = core.env.pdoc;
        if (!customAudioEl && pdoc && typeof pdoc.createElement === 'function') {
          customAudioEl = pdoc.createElement('audio');
          customAudioEl.loop = true;
        }
        if (customAudioEl) {
          customAudioEl.src = audioState.customUrl;
          customAudioEl.volume = Math.max(0, Math.min(1, audioState.volume));
          customAudioEl.play().catch(() => {});
          return;
        }
      }

      const AudioCtor = (core.env.win && (core.env.win.AudioContext || core.env.win.webkitAudioContext)) ||
        (typeof AudioContext !== 'undefined' && AudioContext);
      if (!AudioCtor) return;
      if (!audioCtx) audioCtx = new AudioCtor();
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});

      const preset = AMBIENT_PRESETS[audioState.scene];
      const master = audioCtx.createGain();
      master.gain.value = audioState.volume * 0.28;
      master.connect(audioCtx.destination);
      masterGainNode = master;
      audioNodes.push(master);

      // 若当前场景配有 pulseHz（如潮汐/微风/战鼓），挂载 LFO 呼吸脉动节点
      let mixTarget = master;
      if (preset.pulseHz > 0) {
        const pulseGain = audioCtx.createGain();
        pulseGain.gain.value = 1.0;
        pulseGain.connect(master);
        const lfo = audioCtx.createOscillator();
        const lfoDepth = audioCtx.createGain();
        lfo.type = 'sine';
        lfo.frequency.value = preset.pulseHz;
        lfoDepth.gain.value = audioState.scene === 'combat' ? 0.32 : 0.16;
        lfo.connect(lfoDepth);
        lfoDepth.connect(pulseGain.gain);
        lfo.start();
        audioNodes.push(pulseGain, lfo, lfoDepth);
        mixTarget = pulseGain;
      }

      // 柔和和弦音垫
      for (const f of preset.freqs) {
        const osc = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        osc.type = audioState.scene === 'combat' ? 'triangle' : 'sine';
        osc.frequency.value = f;
        g.gain.value = 0.22 / preset.freqs.length;
        osc.connect(g);
        g.connect(mixTarget);
        osc.start();
        audioNodes.push(osc, g);
      }

      // 轻滤波环境风/潮/火声
      const bufSize = audioCtx.sampleRate * 2;
      const noiseBuf = audioCtx.createBuffer(1, bufSize, audioCtx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
      const noise = audioCtx.createBufferSource();
      noise.buffer = noiseBuf;
      noise.loop = true;
      const filter = audioCtx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = preset.filterHz;
      const ng = audioCtx.createGain();
      ng.gain.value = preset.noiseGain;
      noise.connect(filter);
      filter.connect(ng);
      ng.connect(mixTarget);
      noise.start();
      audioNodes.push(noise, filter, ng);
    }

    function applyVolumeLive(vol) {
      const clamped = Math.max(0, Math.min(1, vol));
      audioState.volume = clamped;
      if (customAudioEl) {
        try { customAudioEl.volume = clamped; } catch (_e) {}
      }
      if (masterGainNode) {
        try {
          if (audioCtx && typeof masterGainNode.gain.setTargetAtTime === 'function') {
            masterGainNode.gain.setTargetAtTime(clamped * 0.28, audioCtx.currentTime, 0.04);
          } else {
            masterGainNode.gain.value = clamped * 0.28;
          }
        } catch (_e) {}
      }
    }

    let audioPop = null;
    function renderAudioPop() {
      const pdoc = ensureStyle();
      if (!pdoc || !pdoc.body) return;
      if (!audioPop || !audioPop.parentNode) {
        const stale = pdoc.getElementById('iv4-audio-pop');
        if (stale && stale.parentNode) stale.parentNode.removeChild(stale);
        audioPop = pdoc.createElement('div');
        audioPop.id = 'iv4-audio-pop';
        pdoc.body.appendChild(audioPop);
        mod.trackEl(audioPop);
      }
      const curPreset = AMBIENT_PRESETS[audioState.scene] || AMBIENT_PRESETS.tavern;
      audioPop.innerHTML =
        `<div style="display:flex;justify-content:space-between;align-items:center;font-weight:700;font-size:13.5px;">` +
        `  <span>🎵 氛围音景 · ${curPreset.icon} ${curPreset.name}</span>` +
        `  <button type="button" class="iv4a-btn" id="iv4a-close">✕</button>` +
        '</div>' +
        '<div class="iv4a-row">' +
        `  <button type="button" class="iv4a-btn${audioState.enabled ? ' active' : ''}" id="iv4a-toggle" style="flex:1;">${audioState.enabled ? '🔊 正在播放（点此静音）' : '🔇 已静音（点此开启）'}</button>` +
        `  <button type="button" class="iv4a-btn${audioState.autoFollow ? ' active' : ''}" id="iv4a-auto">${audioState.autoFollow ? '自动切景:开' : '自动切景:关'}</button>` +
        '</div>' +
        '<div class="iv4a-row">' +
        `  <span id="iv4a-vol-label">音量 ${Math.round(audioState.volume * 100)}%</span>` +
        `  <input type="range" id="iv4a-vol" min="0" max="100" value="${Math.round(audioState.volume * 100)}" style="flex:1;">` +
        '</div>' +
        '<div class="iv4a-grid">' +
        Object.entries(AMBIENT_PRESETS).map(([k, p]) =>
          `<button type="button" class="iv4a-btn${audioState.scene === k ? ' active' : ''}" data-sc="${k}">${p.icon} ${p.name}</button>`
        ).join('') +
        '</div>' +
        '<div class="iv4a-row">' +
        `  <input type="text" id="iv4a-url" placeholder="可选：粘贴自定义 BGM 直链 URL" value="${escHtml(audioState.customUrl)}" style="flex:1;padding:3px 6px;font-size:11px;border:1px solid #9b7d4c;border-radius:4px;background:#fffaf0;">` +
        '</div>';

      audioPop.querySelector('#iv4a-close').addEventListener('click', toggleAudioPop);
      audioPop.querySelector('#iv4a-toggle').addEventListener('click', () => {
        audioState.enabled = !audioState.enabled;
        if (audioState.enabled) {
          if (audioState.autoFollow) {
            const r = core.mvu.read({ preferLatest: true, walkBack: true });
            audioState.scene = detectAmbientScene(r && r.statData);
          }
          playAmbient(audioState.scene);
        } else {
          stopSynth();
        }
        if (core.dock) core.dock.setActive('audio-40', audioState.enabled);
        renderAudioPop();
      });
      audioPop.querySelector('#iv4a-auto').addEventListener('click', () => {
        audioState.autoFollow = !audioState.autoFollow;
        renderAudioPop();
      });
      const volLabel = audioPop.querySelector('#iv4a-vol-label');
      audioPop.querySelector('#iv4a-vol').addEventListener('input', (e) => {
        const pct = Math.max(0, Math.min(100, Number(e.target.value) || 0));
        if (volLabel) volLabel.textContent = `音量 ${Math.round(pct)}%`;
        applyVolumeLive(pct / 100);
      });
      audioPop.querySelectorAll('[data-sc]').forEach((btn) => {
        btn.addEventListener('click', () => {
          audioState.scene = btn.getAttribute('data-sc');
          audioState.autoFollow = false;
          if (audioState.enabled) playAmbient(audioState.scene);
          renderAudioPop();
        });
      });
      const urlIn = audioPop.querySelector('#iv4a-url');
      urlIn.addEventListener('change', () => {
        audioState.customUrl = urlIn.value.trim();
        if (audioState.enabled) playAmbient(audioState.scene);
      });
    }

    function toggleAudioPop() {
      audioState.popOpen = !audioState.popOpen;
      renderAudioPop();
      if (audioPop) audioPop.style.display = audioState.popOpen ? 'block' : 'none';
    }

    // 监听场景态与城市生态变更自动切景（仅在用户已主动开启音景且 autoFollow=true 时生效）
    function handleAutoSceneRefresh() {
      if (!audioState.enabled || !audioState.autoFollow) return;
      const r = core.mvu.read({ preferLatest: true, walkBack: true });
      const next = detectAmbientScene(r && r.statData);
      if (next !== audioState.scene) {
        playAmbient(next);
        if (audioState.popOpen) renderAudioPop();
      }
    }
    sceneBusOff = core.bus.on('scene:changed', handleAutoSceneRefresh);
    ecoBusOff = core.bus.on('eco:updated', handleAutoSceneRefresh);

    if (core.dock && typeof core.dock.registerButton === 'function') {
      dockCodexOff = core.dock.registerButton({
        id: 'codex-40',
        icon: '📖',
        label: '随身独立典籍',
        order: 30,
        onClick: () => (codexOpen ? closeCodex() : openCodex()),
      });
      dockAudioOff = core.dock.registerButton({
        id: 'audio-40',
        icon: '🎵',
        label: '场景氛围音景',
        order: 40,
        onClick: toggleAudioPop,
      });
    }

    mod.onPdoc('keydown', (e) => {
      if (e.key === 'Escape') {
        if (codexOpen) closeCodex();
        if (audioState.popOpen) toggleAudioPop();
      }
    });

    core.codex40 = { open: openCodex, close: closeCodex, CODEX_CATEGORIES, classifyWorldbookEntries };
    core.audio40 = { togglePanel: toggleAudioPop, detectAmbientScene, AMBIENT_PRESETS, stop: stopSynth };
    return { codex40: core.codex40, audio40: core.audio40 };
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      mountCodexAndAudio,
      CODEX_CATEGORIES,
      AMBIENT_PRESETS,
      classifyWorldbookEntries,
      detectAmbientScene,
      cleanLoreText,
    };
  } else {
    mountCodexAndAudio();
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));
