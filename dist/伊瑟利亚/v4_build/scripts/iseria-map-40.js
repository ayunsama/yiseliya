/**
 * Iseria 4.0 Four-Tier Interactive Atlas (World -> Nation -> City Local Map -> Building & Roster)
 * 依赖：
 *   - window.__ISERIA_CORE__ (IseriaCore 4.0)
 *   - window.ISERIA_MAP (L0 WORLD + L1 REGIONS)
 *   - window.__ISERIA_SUBMAPS__ (125 hand-painted local maps + 126 differentiated city buildings)
 * 特性：
 *   1. 四级无缝钻取：世界大陆 ⇄ 11 势力微缩地图 ⇄ 125 张手绘二级城市地图 ⇄ 建筑详情
 *   2. 建筑面板极简克制：仅展示「建筑简介」与「建筑内人物」（含统一高清头像与离队/同行同伴标识）
 *   3. 实时联动 Core.ecosystem & Core.bus('eco:updated')，昼夜流转与同伴变动自动刷新
 *   4. 全量走 Core.modules 幂等生命周期与 Core.assets 多镜像容灾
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

  function escHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
    ));
  }

  function hashPin(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  /**
   * 为没有手标 pins 的中小城市建筑生成确定性均匀分布百分比坐标 (12%~88% x 18%~84%)
   */
  function computeBuildingPins(cityName, buildings, manifestPins) {
    const count = buildings.length;
    const out = [];
    for (let i = 0; i < count; i++) {
      if (Array.isArray(manifestPins) && manifestPins[i] && manifestPins[i].length >= 2) {
        // local-map.js 的 LOCAL_BG_MANIFEST pins 基于 760x507 画布坐标系
        const px = manifestPins[i][0];
        const py = manifestPins[i][1];
        out.push([
          Math.max(6, Math.min(94, (px / 760) * 100)),
          Math.max(8, Math.min(92, (py / 507) * 100)),
        ]);
      } else {
        const cols = count <= 4 ? 2 : 3;
        const rows = Math.ceil(count / cols);
        const col = i % cols;
        const row = Math.floor(i / cols);
        const jitter = ((hashPin(cityName + ':' + i) % 9) - 4) * 1.4;
        const jitterY = (((hashPin(cityName + ':y:' + i) >> 3) % 9) - 4) * 1.4;
        const x = 18 + (col + 0.5) * (64 / cols) + jitter;
        const y = 20 + (row + 0.5) * (60 / rows) + jitterY;
        out.push([Math.max(10, Math.min(90, x)), Math.max(12, Math.min(88, y))]);
      }
    }
    return out;
  }

  function resolveAvatarRelPath(name, core) {
    if (core && core.proseRuntime && typeof core.proseRuntime.resolveUnifiedAvatar === 'function') {
      const hit = core.proseRuntime.resolveUnifiedAvatar(name, '');
      if (hit) return hit;
    }
    return '';
  }

  const CSS = `
#isx4-fab{
  position:fixed; right:18px; bottom:74px; z-index:99980;
  width:46px; height:46px; border-radius:50%; cursor:pointer;
  border:2px solid #b8892a; color:#f4ebd8; font-size:21px;
  background:radial-gradient(circle at 35% 30%, #6f5228, #3a2914);
  box-shadow:0 6px 20px rgba(20,12,4,.5), inset 0 1px 0 rgba(255,236,184,.35);
  display:flex; align-items:center; justify-content:center;
  transition:transform .16s ease, box-shadow .16s ease;
}
#isx4-fab:hover{ transform:scale(1.08); box-shadow:0 8px 26px rgba(184,137,42,.55); }
#isx4-overlay{
  --p:#f4ebd8; --p2:#e8d9b8; --ink:#362817; --ink2:#6b5538; --gold:#b8892a; --line:#8a6f45;
  position:fixed; left:50%; top:50%; transform:translate(-50%,-50%);
  width:min(1200px,96vw); height:min(860px,92vh); z-index:99990;
  display:none; flex-direction:column; padding:10px 12px; gap:8px;
  border-radius:10px; overflow:hidden; user-select:none;
  font-family:"Noto Serif SC","Songti SC","Cinzel",serif; color:var(--ink);
  background:radial-gradient(circle at 20% 10%, #efe4cb 0%, #e4d5b2 65%, #d6c397 100%);
  box-shadow:0 24px 80px rgba(18,11,4,.62), 0 0 0 1px rgba(58,44,26,.45);
}
#isx4-overlay, #isx4-overlay *{ box-sizing:border-box; }
#isx4-top{
  display:flex; align-items:center; gap:10px; padding:7px 14px; flex:0 0 auto;
  background:linear-gradient(180deg,#f8f1e0,#ebdec0); border:1.5px solid var(--line); border-radius:6px;
}
#isx4-title{ font-size:18px; font-weight:700; letter-spacing:2px; color:var(--ink); }
#isx4-crumbs{ display:flex; align-items:center; gap:4px; font-size:12.5px; color:var(--ink2); flex-wrap:wrap; }
#isx4-crumbs .cr{ cursor:pointer; padding:2px 7px; border-radius:4px; }
#isx4-crumbs .cr:hover{ background:rgba(184,137,42,.2); }
#isx4-crumbs .cr.cur{ font-weight:700; color:var(--ink); cursor:default; background:none; }
#isx4-actions{ margin-left:auto; display:flex; align-items:center; gap:6px; }
.isx4-btn{
  cursor:pointer; font-family:inherit; font-size:12px; padding:5px 11px; border-radius:4px;
  border:1px solid var(--line); background:linear-gradient(180deg,#f7ebd0,#e2c886); color:var(--ink);
}
.isx4-btn:hover{ filter:brightness(1.06); }
.isx4-btn.dark{ background:linear-gradient(180deg,#6e5128,#4e3819); color:var(--p); border-color:#362817; }
#isx4-main{ flex:1 1 auto; display:flex; gap:10px; min-height:0; }
#isx4-stage{
  flex:1 1 auto; position:relative; overflow:hidden; border-radius:6px;
  border:1.5px solid var(--line); background:#231b12; cursor:grab; min-width:0;
  display:flex; align-items:center; justify-content:center;
}
#isx4-stage:active{ cursor:grabbing; }
#isx4-canvas{
  position:relative; width:100%; height:100%; transform-origin:center center; flex:0 0 auto;
}
#isx4-img{
  position:absolute; inset:0; width:100%; height:100%; object-fit:fill; display:block; pointer-events:none;
}
#isx4-layer{ position:absolute; inset:0; pointer-events:none; }
.isx4-pin{
  position:absolute; transform:translate(-50%,-50%); pointer-events:auto; cursor:pointer;
  display:flex; flex-direction:column; align-items:center; gap:2px; z-index:4;
}
.isx4-pin:hover{ z-index:12; }
.isx4-pin .dot{
  min-width:26px; height:26px; padding:0 6px; border-radius:14px;
  border:1.5px solid #2b1e10; background:linear-gradient(180deg,#c99a34,#8e6619);
  color:#fff8e6; font-size:11.5px; font-weight:700; display:flex; align-items:center; justify-content:center;
  box-shadow:0 3px 10px rgba(0,0,0,.55); position:relative;
}
.isx4-pin.bldg .dot{ background:linear-gradient(180deg,#7c542b,#4e3317); border-color:#e0be74; }
.isx4-pin.active .dot{ background:linear-gradient(180deg,#d85a30,#9c2e16); border-color:#ffe4a0; transform:scale(1.14); }
.isx4-pin.is-here .dot{ box-shadow:0 0 0 3px rgba(224,78,44,.75), 0 0 14px rgba(255,214,120,.95); }
.isx4-pin .has-ppl{
  position:absolute; top:-4px; right:-4px; width:10px; height:10px; border-radius:50%;
  background:#2ecc71; border:1.5px solid #1e160d; box-shadow:0 0 6px rgba(46,204,113,.85);
}
.isx4-pin .lbl{
  padding:1px 6px; border-radius:3px; font-size:11px; font-weight:600; white-space:nowrap;
  background:rgba(28,20,11,.84); color:#f6e8c8; border:1px solid rgba(208,172,102,.5);
  text-shadow:0 1px 2px #000;
}
#isx4-side{
  width:320px; flex:0 0 320px; display:flex; flex-direction:column; gap:8px; min-height:0;
  background:linear-gradient(180deg,#f7efdd,#ebddc0); border:1.5px solid var(--line);
  border-radius:6px; padding:12px; overflow-y:auto;
}
@media (max-width:860px){
  #isx4-main{ flex-direction:column; }
  #isx4-side{ width:100%; flex:0 0 42%; }
}
.isx4-card-title{ font-size:16px; font-weight:700; color:var(--ink); display:flex; align-items:center; justify-content:space-between; gap:6px; }
.isx4-badge{ font-size:11px; padding:2px 7px; border-radius:10px; background:rgba(138,111,69,.18); color:#5d4322; border:1px solid rgba(138,111,69,.38); }
.isx4-desc{ font-size:13px; line-height:1.68; color:#453520; background:rgba(255,250,240,.65); padding:9px 10px; border-radius:5px; border:1px solid rgba(138,111,69,.28); }
.isx4-sec-hd{ font-size:12px; font-weight:700; letter-spacing:1.5px; color:#6b4e29; border-bottom:1px solid rgba(138,111,69,.32); padding-bottom:4px; margin-top:4px; }
.isx4-roster{ display:flex; flex-direction:column; gap:6px; }
.isx4-person{
  display:flex; align-items:center; gap:9px; padding:6px 8px; border-radius:6px;
  background:rgba(255,252,244,.82); border:1px solid rgba(138,111,69,.32);
}
.isx4-person img{ width:38px; height:38px; border-radius:8px; object-fit:cover; border:1.5px solid #a6854c; flex:0 0 38px; background:#2b1e10; }
.isx4-person .pname{ font-size:13px; font-weight:700; color:var(--ink); }
.isx4-person .prole{ font-size:11.5px; color:var(--ink2); }
.isx4-person .ptag{ margin-left:auto; font-size:10.5px; padding:1px 6px; border-radius:9px; background:#3a6a4a; color:#f4fff6; }
.isx4-list-item{
  padding:7px 9px; border-radius:5px; cursor:pointer; display:flex; justify-content:space-between; align-items:center;
  background:rgba(255,250,240,.6); border:1px solid rgba(138,111,69,.28); font-size:12.5px;
}
.isx4-list-item:hover{ background:rgba(226,200,134,.35); border-color:var(--gold); }
.isx4-empty{ font-size:12px; color:#8a7554; font-style:italic; padding:6px 2px; }
.isx4-drill-btn{
  width:100%; padding:8px 12px; margin-top:4px; border-radius:5px; cursor:pointer;
  font-family:inherit; font-size:13px; font-weight:700; letter-spacing:1.5px;
  color:#fff8e8; background:linear-gradient(180deg,#a8792f,#7a551c); border:1px solid #4e3410;
  box-shadow:0 2px 8px rgba(78,52,16,.28);
}
.isx4-drill-btn:hover{ filter:brightness(1.08); }
`;

  function mountMap40() {
    const core = getCore();
    if (!core || !core.env || !core.env.pdoc) return null;
    const pdoc = core.env.pdoc;
    if (typeof pdoc.createElement !== 'function') return null;

    const mapData = root.ISERIA_MAP || (core.env.win && core.env.win.ISERIA_MAP);
    const subData = root.__ISERIA_SUBMAPS__ || (core.env.win && core.env.win.__ISERIA_SUBMAPS__) || { manifest: {}, cities: {} };
    if (!mapData || !mapData.WORLD || !mapData.REGIONS) return null;

    // 清理可能残留的 3.9 旧地图 DOM
    for (const staleId of ['isx-fab', 'isx-overlay', 'isx-style', 'isx4-fab', 'isx4-overlay', 'isx4-style']) {
      const old = typeof pdoc.getElementById === 'function' ? pdoc.getElementById(staleId) : null;
      if (old && old.parentNode) old.parentNode.removeChild(old);
    }

    let ecoOff = null;
    let resizeObs = null;
    let dockOff = null;
    const mod = core.modules.register('map-40', () => {
      if (ecoOff) { try { ecoOff(); } catch (_e) {} ecoOff = null; }
      if (resizeObs) { try { resizeObs.disconnect(); } catch (_e) {} resizeObs = null; }
      if (dockOff) { try { dockOff(); } catch (_e) {} dockOff = null; }
    });

    const styleEl = pdoc.createElement('style');
    styleEl.id = 'isx4-style';
    styleEl.textContent = CSS;
    (pdoc.head || pdoc.documentElement).appendChild(styleEl);
    mod.trackEl(styleEl);

    let fab = null;
    if (!(core.dock && typeof core.dock.registerButton === 'function')) {
      fab = pdoc.createElement('button');
      fab.id = 'isx4-fab';
      fab.type = 'button';
      fab.title = '打开伊瑟利亚 4.0 四级舆图';
      fab.textContent = '🗺';
      pdoc.body.appendChild(fab);
      mod.trackEl(fab);
    }

    const overlay = pdoc.createElement('div');
    overlay.id = 'isx4-overlay';
    overlay.innerHTML =
      '<div id="isx4-top">' +
      '  <div id="isx4-title">✦ 伊瑟利亚舆图 · 4.0</div>' +
      '  <div id="isx4-crumbs"></div>' +
      '  <div id="isx4-actions">' +
      '    <button type="button" class="isx4-btn" id="isx4-locate">📍 定位当前</button>' +
      '    <button type="button" class="isx4-btn dark" id="isx4-back" style="display:none;">◂ 返回上级</button>' +
      '    <button type="button" class="isx4-btn dark" id="isx4-close">✕</button>' +
      '  </div>' +
      '</div>' +
      '<div id="isx4-main">' +
      '  <div id="isx4-stage"><div id="isx4-canvas"><img id="isx4-img" alt="map"><div id="isx4-layer"></div></div></div>' +
      '  <aside id="isx4-side"></aside>' +
      '</div>';
    pdoc.body.appendChild(overlay);
    mod.trackEl(overlay);

    const $ = (id) => overlay.querySelector('#' + id);
    const crumbsEl = $('isx4-crumbs');
    const backBtn = $('isx4-back');
    const locateBtn = $('isx4-locate');
    const closeBtn = $('isx4-close');
    const stageEl = $('isx4-stage');
    const canvasEl = $('isx4-canvas');
    const imgEl = $('isx4-img');
    const layerEl = $('isx4-layer');
    const sideEl = $('isx4-side');

    // 视图状态机: level = 'world' | 'region' | 'city'
    const state = {
      open: false,
      level: 'world',
      regionId: '',
      cityName: '',
      selectedPt: null,
      selectedBld: null,
      scale: 1,
      tx: 0,
      ty: 0,
    };

    function fitCanvasToImage() {
      const sw = stageEl.clientWidth || 0;
      const sh = stageEl.clientHeight || 0;
      const nw = imgEl.naturalWidth || 0;
      const nh = imgEl.naturalHeight || 0;
      if (!sw || !sh || !nw || !nh) return;
      const ratio = nw / nh;
      let w = sw;
      let h = w / ratio;
      if (h > sh) {
        h = sh;
        w = h * ratio;
      }
      canvasEl.style.width = Math.round(w) + 'px';
      canvasEl.style.height = Math.round(h) + 'px';
    }

    function loadStageMap(relPath) {
      core.assets.loadImage(imgEl, relPath, {
        repo: 'web',
        fallback: false,
        onDone(ok) { if (ok) fitCanvasToImage(); },
      });
    }

    if (typeof ResizeObserver !== 'undefined') {
      resizeObs = new ResizeObserver(() => fitCanvasToImage());
      resizeObs.observe(stageEl);
    }

    function resetTransform() {
      state.scale = 1; state.tx = 0; state.ty = 0;
      canvasEl.style.transform = 'translate(0px,0px) scale(1)';
    }
    function applyTransform() {
      canvasEl.style.transform = `translate(${state.tx}px,${state.ty}px) scale(${state.scale})`;
    }

    // 滚轮缩放 + 拖拽平移
    let dragging = false, sx = 0, sy = 0;
    stageEl.addEventListener('wheel', (e) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 1.15 : 0.87;
      state.scale = Math.max(1, Math.min(3.2, state.scale * delta));
      if (state.scale <= 1.02) { state.scale = 1; state.tx = 0; state.ty = 0; }
      applyTransform();
    }, { passive: false });
    stageEl.addEventListener('mousedown', (e) => {
      if (e.target && e.target.closest && e.target.closest('.isx4-pin')) return;
      dragging = true; sx = e.clientX - state.tx; sy = e.clientY - state.ty;
    });
    mod.onPdoc('mousemove', (e) => {
      if (!dragging) return;
      state.tx = e.clientX - sx; state.ty = e.clientY - sy;
      applyTransform();
    });
    mod.onPdoc('mouseup', () => { dragging = false; });

    function getLiveStat() {
      const r = core.mvu.read({ preferLatest: true, walkBack: true });
      return (r && r.statData) || {};
    }

    function getPlayerLocText(sd) {
      const w = (sd && sd.世界) || {};
      return [w.当前位置, w.当前地点].filter(Boolean).join(' ');
    }

    function getCityRosterSafe(sd, cityName) {
      if (core.ecosystem && typeof core.ecosystem.getCityRoster === 'function') {
        return core.ecosystem.getCityRoster(sd, cityName);
      }
      const eco = sd && sd.$flags && sd.$flags.ecoRoster;
      if (eco && eco.city === cityName) return eco;
      return { city: cityName, buildings: {} };
    }

    function findBuildingPeople(roster, bldName) {
      const bMap = (roster && roster.buildings) || {};
      if (bMap[bldName]) return bMap[bldName];
      for (const [k, list] of Object.entries(bMap)) {
        if (k.includes(bldName) || bldName.includes(k)) return list;
      }
      return [];
    }

    function renderCrumbs() {
      const parts = [{ label: '世界大陆', level: 'world' }];
      if (state.regionId && mapData.REGIONS[state.regionId]) {
        parts.push({ label: mapData.REGIONS[state.regionId].name, level: 'region' });
      }
      if (state.level === 'city' && state.cityName) {
        parts.push({ label: state.cityName, level: 'city' });
      }
      crumbsEl.innerHTML = parts.map((p, idx) => {
        const isLast = idx === parts.length - 1;
        return (idx > 0 ? '<span>▸</span>' : '') +
          `<span class="cr${isLast ? ' cur' : ''}" data-lv="${p.level}">${escHtml(p.label)}</span>`;
      }).join('');
      crumbsEl.querySelectorAll('.cr:not(.cur)').forEach((el) => {
        el.addEventListener('click', () => {
          const lv = el.getAttribute('data-lv');
          if (lv === 'world') showWorld();
          else if (lv === 'region') showRegion(state.regionId);
        });
      });
      backBtn.style.display = state.level === 'world' ? 'none' : '';
    }

    function renderRosterBlock(people) {
      if (!people || !people.length) {
        return '<div class="isx4-empty">此刻此建筑内未登记特殊常驻人物。</div>';
      }
      return '<div class="isx4-roster">' + people.map((p, idx) => {
        const badge = p.kind === 'companion' ? `<span class="ptag">${p.split ? '分头同伴' : '同行同伴'}</span>` : '';
        return `<div class="isx4-person" data-pidx="${idx}">` +
          `<img alt="${escHtml(p.name)}" src="${core.assets.fallbackSilhouette}">` +
          `<div><div class="pname">${escHtml(p.name)}</div><div class="prole">${escHtml(p.role || '人物')}</div></div>` +
          badge + '</div>';
      }).join('') + '</div>';
    }

    function hydrateRosterAvatars(container, people) {
      if (!container || !people) return;
      container.querySelectorAll('.isx4-person[data-pidx]').forEach((row) => {
        const p = people[Number(row.getAttribute('data-pidx'))];
        const img = row.querySelector('img');
        if (!p || !img) return;
        const rel = resolveAvatarRelPath(p.name, core);
        if (rel) core.assets.loadImage(img, rel, { repo: 'web', fallback: core.assets.fallbackSilhouette });
      });
    }

    // ===== L0 世界视图 =====
    function showWorld() {
      state.level = 'world';
      state.regionId = '';
      state.cityName = '';
      state.selectedPt = null;
      state.selectedBld = null;
      resetTransform();
      renderCrumbs();

      loadStageMap('assets/maps/world.webp');
      const sd = getLiveStat();
      const locTxt = getPlayerLocText(sd);

      layerEl.innerHTML = '';
      for (const w of mapData.WORLD) {
        const pin = pdoc.createElement('div');
        const isHere = !!(locTxt && (locTxt.includes(w.name) || locTxt.includes(w.cap)));
        pin.className = 'isx4-pin' + (isHere ? ' is-here' : '');
        pin.style.left = w.label[0] + '%';
        pin.style.top = w.label[1] + '%';
        pin.innerHTML = `<div class="dot" style="background:${w.color}">✦</div><div class="lbl">${escHtml(w.name)}</div>`;
        pin.addEventListener('click', () => showRegion(w.id));
        layerEl.appendChild(pin);
      }

      sideEl.innerHTML =
        '<div class="isx4-card-title">伊瑟利亚大陆<span class="isx4-badge">11 势力 · 126 城</span></div>' +
        `<div class="isx4-desc">当前所在：<strong>${escHtml(locTxt || '未定位')}</strong><br>点击任意势力图钉进入国家舆图，再点击城市即可钻取手绘二级建筑地图并查看建筑内人物。</div>` +
        '<div class="isx4-sec-hd">势力快速索引</div>' +
        mapData.WORLD.map((w) =>
          `<div class="isx4-list-item" data-rid="${w.id}"><span><strong>${escHtml(w.name)}</strong> · ${escHtml(w.cap)}</span><span>▸</span></div>`
        ).join('');
      sideEl.querySelectorAll('[data-rid]').forEach((el) => {
        el.addEventListener('click', () => showRegion(el.getAttribute('data-rid')));
      });
    }

    // ===== L1 国家/势力视图 =====
    function showRegion(regionId, focusCityName) {
      const reg = mapData.REGIONS[regionId];
      if (!reg) return showWorld();
      state.level = 'region';
      state.regionId = regionId;
      state.cityName = '';
      state.selectedBld = null;
      resetTransform();
      renderCrumbs();

      loadStageMap('assets/maps/' + (reg.img || regionId) + '.webp');
      const sd = getLiveStat();
      const locTxt = getPlayerLocText(sd);

      layerEl.innerHTML = '';
      const pts = reg.pts || [];
      let defaultPt = focusCityName ? pts.find((p) => p.n === focusCityName) : pts[0];

      function selectPoint(pt) {
        state.selectedPt = pt;
        layerEl.querySelectorAll('.isx4-pin').forEach((n) => n.classList.toggle('active', n.dataset.pt === pt.n));
        const hasSub = !!(subData.cities && subData.cities[pt.n]);
        const roster = getCityRosterSafe(sd, pt.n);
        const totalPpl = Object.values(roster.buildings || {}).reduce((s, arr) => s + arr.length, 0);
        sideEl.innerHTML =
          `<div class="isx4-card-title">${escHtml(pt.n)}<span class="isx4-badge">${escHtml((mapData.TYPE[pt.t] && mapData.TYPE[pt.t].name) || pt.t)}</span></div>` +
          `<div class="isx4-desc">${escHtml(pt.d || '')}</div>` +
          (hasSub ? `<button type="button" class="isx4-drill-btn" id="isx4-enter-city">🏛 进入「${escHtml(pt.n)}」二级建筑地图${totalPpl ? `（${totalPpl}人）` : ''} ▸</button>` : '') +
          `<div class="isx4-sec-hd">${escHtml(reg.name)} · 据点列表 (${pts.length})</div>` +
          pts.map((p) =>
            `<div class="isx4-list-item" data-pt="${escHtml(p.n)}"><span>${escHtml(p.n)}</span><span class="isx4-badge">${escHtml((mapData.TYPE[p.t] && mapData.TYPE[p.t].name) || '')}</span></div>`
          ).join('');
        const enterBtn = sideEl.querySelector('#isx4-enter-city');
        if (enterBtn) enterBtn.addEventListener('click', () => showCity(regionId, pt.n));
        sideEl.querySelectorAll('.isx4-list-item[data-pt]').forEach((el) => {
          el.addEventListener('click', () => {
            const target = pts.find((x) => x.n === el.getAttribute('data-pt'));
            if (target) selectPoint(target);
          });
        });
      }

      for (const pt of pts) {
        const pin = pdoc.createElement('div');
        const isHere = !!(locTxt && locTxt.includes(pt.n));
        const color = (mapData.TYPE[pt.t] && mapData.TYPE[pt.t].color) || '#8a6f45';
        pin.className = 'isx4-pin' + (isHere ? ' is-here' : '');
        pin.dataset.pt = pt.n;
        pin.style.left = pt.x + '%';
        pin.style.top = pt.y + '%';
        pin.innerHTML = `<div class="dot" style="background:${color}">◈</div><div class="lbl">${escHtml(pt.n)}</div>`;
        pin.addEventListener('click', () => selectPoint(pt));
        pin.addEventListener('dblclick', () => showCity(regionId, pt.n));
        layerEl.appendChild(pin);
      }
      if (defaultPt) selectPoint(defaultPt);
    }

    // ===== L2/L3 城市二级手绘地图 + 建筑内人物视图 =====
    function showCity(regionId, cityName, focusBldName) {
      const tuple = subData.cities && subData.cities[cityName];
      if (!tuple) return showRegion(regionId, cityName);
      state.level = 'city';
      state.regionId = regionId;
      state.cityName = cityName;
      resetTransform();
      renderCrumbs();

      const mKey = regionId + ':' + cityName;
      const manifestEntry = (subData.manifest && subData.manifest[mKey]) || null;
      const bgRel = (manifestEntry && manifestEntry.src) || ('assets/maps/' + regionId + '.webp');
      loadStageMap(bgRel);

      const sd = getLiveStat();
      const locTxt = getPlayerLocText(sd);
      const roster = getCityRosterSafe(sd, cityName);
      const [nation, kind, cityDesc, buildings] = tuple;
      const pins = computeBuildingPins(cityName, buildings || [], manifestEntry && manifestEntry.pins);

      layerEl.innerHTML = '';

      function selectBuilding(bld, idx) {
        state.selectedBld = bld;
        layerEl.querySelectorAll('.isx4-pin.bldg').forEach((n) => n.classList.toggle('active', Number(n.dataset.bidx) === idx));
        const people = findBuildingPeople(roster, bld[0]);
        sideEl.innerHTML =
          `<div class="isx4-card-title">${escHtml(bld[0])}<span class="isx4-badge">${escHtml(bld[1] || '建筑')}</span></div>` +
          `<div class="isx4-desc">${escHtml(bld[2] || '')}</div>` +
          `<div class="isx4-sec-hd">建筑内人物 (${people.length})</div>` +
          renderRosterBlock(people) +
          `<div class="isx4-sec-hd">${escHtml(cityName)} · 城内建筑 (${buildings.length})</div>` +
          buildings.map((b, bi) => {
            const cnt = findBuildingPeople(roster, b[0]).length;
            return `<div class="isx4-list-item" data-bidx="${bi}"><span>${bi + 1}. ${escHtml(b[0])}</span><span class="isx4-badge">${cnt ? cnt + '人' : escHtml(b[1] || '')}</span></div>`;
          }).join('');
        hydrateRosterAvatars(sideEl, people);
        sideEl.querySelectorAll('.isx4-list-item[data-bidx]').forEach((el) => {
          el.addEventListener('click', () => {
            const bi = Number(el.getAttribute('data-bidx'));
            if (buildings[bi]) selectBuilding(buildings[bi], bi);
          });
        });
      }

      (buildings || []).forEach((bld, idx) => {
        const people = findBuildingPeople(roster, bld[0]);
        const isHere = !!(locTxt && locTxt.includes(bld[0]));
        const pin = pdoc.createElement('div');
        pin.className = 'isx4-pin bldg' + (isHere ? ' is-here' : '');
        pin.dataset.bidx = String(idx);
        pin.style.left = pins[idx][0] + '%';
        pin.style.top = pins[idx][1] + '%';
        pin.innerHTML = `<div class="dot">${idx + 1}${people.length ? '<i class="has-ppl"></i>' : ''}</div><div class="lbl">${escHtml(bld[0])}</div>`;
        pin.addEventListener('click', () => selectBuilding(bld, idx));
        layerEl.appendChild(pin);
      });

      let startIdx = 0;
      if (focusBldName) {
        const found = (buildings || []).findIndex((b) => b[0].includes(focusBldName) || focusBldName.includes(b[0]));
        if (found >= 0) startIdx = found;
      } else if (locTxt) {
        const hereIdx = (buildings || []).findIndex((b) => locTxt.includes(b[0]));
        if (hereIdx >= 0) startIdx = hereIdx;
      }
      if (buildings && buildings[startIdx]) selectBuilding(buildings[startIdx], startIdx);
    }

    function locatePlayer() {
      const sd = getLiveStat();
      const locTxt = getPlayerLocText(sd);
      if (!locTxt) return showWorld();
      for (const [rid, reg] of Object.entries(mapData.REGIONS)) {
        for (const pt of (reg.pts || [])) {
          if (locTxt.includes(pt.n)) {
            if (subData.cities && subData.cities[pt.n]) return showCity(rid, pt.n);
            return showRegion(rid, pt.n);
          }
        }
      }
      const country = core.rules.matchCountry(locTxt);
      if (country && country.id === 'arcana') return showCity('kallantia', '阿尔卡纳');
      if (country && mapData.REGIONS[country.id]) return showRegion(country.id);
      return showWorld();
    }

    function openMap() {
      state.open = true;
      overlay.style.display = 'flex';
      if (core.dock) core.dock.setActive('map-40', true);
      locatePlayer();
    }
    function closeMap() {
      state.open = false;
      overlay.style.display = 'none';
      if (core.dock) core.dock.setActive('map-40', false);
    }

    if (fab) {
      fab.addEventListener('click', () => (state.open ? closeMap() : openMap()));
    } else if (core.dock && typeof core.dock.registerButton === 'function') {
      dockOff = core.dock.registerButton({
        id: 'map-40',
        icon: '🗺',
        label: '四级交互舆图',
        order: 10,
        onClick: () => (state.open ? closeMap() : openMap()),
      });
    }
    closeBtn.addEventListener('click', closeMap);
    locateBtn.addEventListener('click', locatePlayer);
    backBtn.addEventListener('click', () => {
      if (state.level === 'city') showRegion(state.regionId, state.cityName);
      else showWorld();
    });
    mod.onPdoc('keydown', (e) => {
      if (e.key === 'Escape' && state.open) closeMap();
    });

    ecoOff = core.bus.on('eco:updated', () => {
      if (state.open && state.level === 'city' && state.cityName) {
        showCity(state.regionId, state.cityName, state.selectedBld && state.selectedBld[0]);
      }
    });

    const api = { openMap, closeMap, showWorld, showRegion, showCity, locatePlayer, computeBuildingPins };
    core.map40 = api;
    return api;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { mountMap40, computeBuildingPins };
  } else {
    mountMap40();
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));
