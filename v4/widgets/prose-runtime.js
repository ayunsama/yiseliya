/**
 * Iseria 4.0 Prose Runtime (Singleton Host Hydrator)
 * 由 IseriaCore 在宿主文档单次挂载：
 *   1. 全局一次性注入 prose-theme.css（彻底消除每楼层 48KB 重复 <style>）
 *   2. MutationObserver 自动水合：
 *      - .iseria-loc-banner[data-loc] -> 78 张场景横幅高清图（三镜像回退）
 *      - img.pt-av[data-n] -> 统一新画风 50 预设 NPC / 53 职业 / 17 英灵 / 同伴高清头像
 *      - 最新楼层底部挂载单例「行程页签」导航（取代原每楼层一个 iframe）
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

  const SCENE_FILES = [
    '乌尔加特', '乌尔坎', '云中秘境', '先民遗迹', '克洛恩港', '冒险者公会', '凯坦',
    '圣光之初', '圣女的终祷', '圣辉陵窟', '坎特伯里', '埃雷松', '外缘·潮息带', '大锻炉',
    '奥里安', '寒铁镇', '布伦纳', '希索拉之巢', '帝国堡', '帝国铁血', '库图拉神殿·独眼丘',
    '拉庞', '新梅萨利亚', '无光倒影井', '星辉书库', '星辉王廷·艾尔希安', '星风岛', '朽龙巢',
    '格伦茨堡', '格洛斯特', '梅萨利亚', '沉木城', '沉钟回廊', '泥心城', '深层·黯渊',
    '深渊王庭', '渊冰深井', '渊蚀根冠', '潮汐岛·莫尔纳斯', '烬渊', '猎火镇', '珊瑚市',
    '瓦尔海姆', '白崖修道院', '白崖城', '祈祷林', '祖灵冰原', '神龙陨落', '绿华之庭',
    '艾森格拉德', '艾瑟尔', '莫尔加纳', '蓝光谷', '蚀骨域', '裂痕之战', '裂隙之门',
    '该死的命运', '诺瓦港', '费里亚', '赤岩城', '钢核地脉', '铁心城', '铁锚营', '铁门镇',
    '银叶古殿', '阿尔卡纳', '阿尔比恩·东境', '阿尔比恩·北境', '阿尔比恩·南境', '阿尔比恩·西境',
    '霜牙城', '霜穹', '风港镇', '风牙镇', '风骸迷窟', '魔王巢穴', '鳞荒', '鹰巢镇',
  ];

  const SCENE_ALIASES = [
    [/塔伦|西境|乡间|木屋/, '阿尔比恩·西境'],
    [/东境|伯爵|边境村/, '阿尔比恩·东境'],
    [/北境|冻林/, '阿尔比恩·北境'],
    [/南境/, '阿尔比恩·南境'],
    [/坎特伯里|王都|大圣堂|圣都/, '坎特伯里'],
    [/白崖修道/, '白崖修道院'],
    [/白崖/, '白崖城'],
    [/艾森格拉德|帝都|铁冠/, '艾森格拉德'],
    [/梅萨利亚|自由港|议会/, '梅萨利亚'],
    [/莫尔纳斯|潮汐岛/, '潮汐岛·莫尔纳斯'],
    [/乌尔加特|大草原|牙帐/, '乌尔加特'],
    [/铁心城|多尔海姆/, '铁心城'],
    [/希尔凡蒂尔|王廷|艾尔希安/, '星辉王廷·艾尔希安'],
    [/艾瑟尔|瑟拉艾洛|浮岛/, '艾瑟尔'],
    [/乌尔坎|希索拉坎/, '乌尔坎'],
    [/魔王/, '魔王巢穴'],
  ];

  // 新画风统一头像映射（优先于旧内联 CSS 头像，指向 iseria-web@main/adventure/assets/）
  const UNIFIED_AVATARS = {
    '艾莉卡': 'assets/heroes/erika.webp',
    '伊利亚': 'assets/heroes/ilya.webp',
    '伊莉雅': 'assets/heroes/ilya.webp',
    '科里维坦': 'assets/heroes/kori.webp',
    '莉莉丝': 'assets/heroes/lilith.webp',
    '莉莉丝·诺恩': 'assets/companions/lilith.webp',
    '梅贝尔': 'assets/heroes/mabel.webp',
    '索菲亚': 'assets/heroes/sophia.webp',
    '雷恩': 'assets/heroes/rain.webp',
    '莎提拉': 'assets/heroes/shatila.webp',
    '伊莉丝': 'assets/heroes/iris.webp',
    '莉耶芙': 'assets/heroes/lyef.webp',
    '莉莉娅': 'assets/heroes/lilia.webp',
    '索利昂': 'assets/heroes/solion.webp',
    '圣光神·索利昂': 'assets/heroes/solion.webp',
    '阿丝茉德': 'assets/heroes/asmode.webp',
    '爱丽丝': 'assets/heroes/alice.webp',
    '阿莉娅': 'assets/companions/alia_noktia.webp',
    '艾莉娅': 'assets/companions/alia_noktia.webp',
    '艾莉亚': 'assets/npc/elia_wood.webp',
    '艾莉亚·伍德': 'assets/npc/elia_wood.webp',
    '阿奎娅': 'assets/companions/aquia.webp',
    '达芙妮': 'assets/companions/daffny.webp',
    '黛芙妮': 'assets/companions/daffny.webp',
    '杜拉': 'assets/companions/dulla.webp',
    '洛伦兹': 'assets/companions/lorenz.webp',
    '米拉': 'assets/companions/mira.webp',
    '皮平': 'assets/companions/pipin.webp',
    '赛菲': 'assets/companions/sephi.webp',
    '维娅拉': 'assets/companions/viara.webp',
    '伊拉': 'assets/npc/cdn/ira.webp',
    '巴尔德': 'assets/npc/balde.webp',
    '赫克托': 'assets/npc/balde.webp',
    '赫克托·巴尔德': 'assets/npc/balde.webp',
    '亚瑟': 'assets/npc/arthur.webp',
    '亚瑟·伍德': 'assets/npc/arthur_wood.webp',
    '庇护十二世': 'assets/npc/pius_xii.webp',
    '安塞姆': 'assets/npc/anselm.webp',
    '奥古斯特四世': 'assets/npc/augustus_iv.webp',
    '尤瑟': 'assets/npc/uther.webp',
    '老塞顿': 'assets/npc/old_seton.webp',
    '维克托': 'assets/npc/viktor_steinbeck.webp',
    '尤里乌斯': 'assets/npc/julius_stein.webp',
    '伊尔莎': 'assets/npc/ilsa.webp',
    '海因茨': 'assets/npc/heinz_grenz.webp',
    '白烬': 'assets/npc/white_ember_07.webp',
    '维森特': 'assets/npc/vincent_kaland.webp',
    '奥姆尼斯': 'assets/demon/phase1.webp',
    '魔王奥姆尼斯': 'assets/demon/phase1.webp',
    '魔王·奥姆尼斯': 'assets/demon/phase1.webp',
  };

  function resolveSceneName(loc) {
    const s = String(loc || '').trim();
    if (!s) return '';
    for (const f of SCENE_FILES) {
      if (s === f || s.includes(f)) return f;
    }
    for (const [re, name] of SCENE_ALIASES) {
      if (re.test(s)) return name;
    }
    return '';
  }

  const UNIFIED_AVATAR_KEYS_DESC = Object.keys(UNIFIED_AVATARS).sort((a, b) => b.length - a.length);

  function resolveUnifiedAvatar(rawName, altName) {
    const candidates = [rawName, altName]
      .filter(Boolean)
      .map((x) => String(x).trim().replace(/^英灵\/?/, ''));
    for (const c of candidates) {
      if (UNIFIED_AVATARS[c]) return UNIFIED_AVATARS[c];
      const first = c.split(/[·・\s（(]/)[0];
      if (first && UNIFIED_AVATARS[first]) return UNIFIED_AVATARS[first];
      const dotParts = c.split(/[·・]/).map((p) => p.trim()).filter(Boolean);
      const last = dotParts.length > 1 ? dotParts[dotParts.length - 1] : '';
      if (last && UNIFIED_AVATARS[last]) return UNIFIED_AVATARS[last];
      for (const k of UNIFIED_AVATAR_KEYS_DESC) {
        if (k.length >= 2 && c.endsWith(k)) return UNIFIED_AVATARS[k];
      }
    }
    return '';
  }

  function mountProseRuntime() {
    const core = getCore();
    if (!core || !core.env || !core.env.pdoc) return null;

    const pdoc = core.env.pdoc;
    let observer = null;
    const mod = core.modules.register('prose-runtime', () => {
      if (observer) {
        try { observer.disconnect(); } catch (_e) {}
        observer = null;
      }
    });

    // 1. 一次性向宿主文档注入全局共享 prose-theme.css
    async function ensureProseThemeCss() {
      if (typeof pdoc.getElementById !== 'function' || typeof pdoc.createElement !== 'function') return;
      if (pdoc.getElementById('iseria-v4-prose-css')) return;
      const res = await core.loader.fetchMirrors('v4/widgets/prose-theme.css', 'iseria_v40_prose_css', 'ui');
      if (!res.ok || !res.code) return;
      if (pdoc.getElementById('iseria-v4-prose-css')) return;
      const st = pdoc.createElement('style');
      st.id = 'iseria-v4-prose-css';
      st.textContent = res.code;
      const hostHead = pdoc.head || pdoc.documentElement;
      if (hostHead && typeof hostHead.appendChild === 'function') {
        hostHead.appendChild(st);
        mod.trackEl(st);
      }
    }

    // 2. 水合地点横幅 & 统一画风对话头像
    function hydrateNode(container) {
      if (!container || typeof container.querySelectorAll !== 'function') return;

      container.querySelectorAll('.iseria-loc-banner[data-loc]').forEach((el) => {
        if (el.dataset.v4Hydrated) return;
        el.dataset.v4Hydrated = '1';
        const loc = el.getAttribute('data-loc') || '';
        const sc = resolveSceneName(loc);
        el.innerHTML = '';
        if (sc) {
          const img = pdoc.createElement('img');
          img.alt = loc;
          core.assets.loadImage(img, 'assets/scenes/' + encodeURIComponent(sc) + '.webp', {
            repo: 'web',
            fallback: false,
            onDone(ok) { if (!ok) img.style.display = 'none'; },
          });
          el.appendChild(img);
        }
        const cap = pdoc.createElement('div');
        cap.className = 'ilb-cap';
        const nm = pdoc.createElement('span');
        nm.className = 'ilb-name';
        nm.textContent = '✦ ' + loc;
        const tag = pdoc.createElement('span');
        tag.className = 'ilb-tag';
        tag.textContent = 'ISERIA ATLAS';
        cap.appendChild(nm);
        cap.appendChild(tag);
        el.appendChild(cap);
      });

      container.querySelectorAll('img.pt-av[data-n]').forEach((img) => {
        if (img.dataset.v4Av) return;
        img.dataset.v4Av = '1';
        const rel = resolveUnifiedAvatar(img.getAttribute('data-n'), img.getAttribute('alt'));
        if (rel) {
          // 显式覆写 3.9 残留的 CSS content:url(...)，确保新画风 img.src 生效
          try { img.style.setProperty('content', 'normal', 'important'); } catch (_e) {}
          core.assets.loadImage(img, rel, { repo: 'web', fallback: core.assets.fallbackSilhouette });
        }
      });
    }

    function resolveGlobalFn(name) {
      try {
        if (typeof globalThis !== 'undefined' && typeof globalThis[name] === 'function') return globalThis[name];
      } catch (_e) {}
      try {
        if (root && typeof root[name] === 'function') return root[name];
      } catch (_e) {}
      try {
        if (core.env.win && typeof core.env.win[name] === 'function') return core.env.win[name];
      } catch (_e) {}
      return null;
    }

    const chatRoot = (typeof pdoc.getElementById === 'function' && pdoc.getElementById('chat')) || pdoc.body;

    // 3. 在最新一条消息的羊皮纸底部挂载单例「行程页签」（签名幂等 + 断开 observer 保护，绝不死循环）
    function syncJourneyTabs(targetRoot) {
      const obsRoot = targetRoot || chatRoot;
      const parchments = pdoc.querySelectorAll('#chat .mes [data-parchment]');
      if (!parchments.length) return;
      const latest = parchments[parchments.length - 1];
      const getLastId = resolveGlobalFn('getLastMessageId');
      const getVars = resolveGlobalFn('getVariables');
      if (!getLastId || !getVars) return;

      const lastN = Number(getLastId());
      if (Number.isNaN(lastN)) return;

      const start = Math.max(0, lastN - 80);
      const segs = [];
      let prev = null;
      for (let f = start; f <= lastN; f++) {
        try {
          const v = getVars({ type: 'message', message_id: f });
          const w = v && v.stat_data && v.stat_data.世界;
          const place = String((w && (w.当前地点 || w.当前位置)) || '').replace(/\s+/g, '');
          const date = String((w && w.日期) || '');
          if (!place || place === '""') continue;
          if (place !== prev) {
            segs.push({ floor: f, place, date });
            prev = place;
          }
        } catch (_e) {}
      }
      if (!segs.length) return;

      const sig = lastN + '|' + segs.map((g) => g.floor + ':' + g.place).join(',');
      const existingOnLatest = latest.querySelector('.iseria-v4-tab-wrap');
      const allWraps = pdoc.querySelectorAll('.iseria-v4-tab-wrap');
      if (existingOnLatest && allWraps.length === 1 && existingOnLatest.dataset.v4Sig === sig) {
        return; // 数据与挂载楼层完全未变，0 DOM 修改，保持用户展开状态
      }

      if (observer) {
        try { observer.disconnect(); } catch (_e) {}
      }
      try {
        allWraps.forEach((n) => { if (n.parentNode) n.parentNode.removeChild(n); });
        const wrap = pdoc.createElement('div');
        wrap.className = 'iseria-v4-tab-wrap';
        wrap.dataset.v4Sig = sig;
        const curPlace = segs[segs.length - 1].place;
        wrap.innerHTML =
          '<button type="button" class="iseria-v4-tab-btn"><span>☰ 行程页签</span><span>· ' +
          curPlace.replace(/</g, '&lt;') +
          '</span></button><div class="iseria-v4-tab-panel"><div class="iseria-v4-tab-title">◈ 旅 程 足 迹 ◈</div><div class="iseria-v4-tab-chips"></div></div>';

        const chipsEl = wrap.querySelector('.iseria-v4-tab-chips');
        segs.forEach((g, idx) => {
          const chip = pdoc.createElement('span');
          chip.className = 'iseria-v4-chip' + (idx === segs.length - 1 ? ' now' : '');
          chip.textContent = (idx === segs.length - 1 ? '◈ ' : '') + g.place;
          chip.title = '跳转到第 ' + g.floor + ' 楼';
          chip.addEventListener('click', () => {
            try {
              const slash = resolveGlobalFn('triggerSlash');
              if (slash) slash('/go ' + g.floor);
              wrap.classList.remove('open');
            } catch (_e) {}
          });
          chipsEl.appendChild(chip);
        });

        const btn = wrap.querySelector('.iseria-v4-tab-btn');
        btn.addEventListener('click', () => wrap.classList.toggle('open'));
        latest.appendChild(wrap);
      } finally {
        if (observer && obsRoot) {
          try { observer.observe(obsRoot, { childList: true, subtree: true }); } catch (_e) {}
        }
      }
    }

    ensureProseThemeCss().catch(() => {});
    if (chatRoot && typeof MutationObserver !== 'undefined') {
      hydrateNode(chatRoot);
      syncJourneyTabs(chatRoot);
      let rafPending = false;
      observer = new MutationObserver((mutations) => {
        // 忽略仅由行程页签自身引起的变动
        const hasRelevant = mutations.some((m) => {
          const t = m.target;
          return !(t && t.closest && t.closest('.iseria-v4-tab-wrap'));
        });
        if (!hasRelevant || rafPending) return;
        rafPending = true;
        setTimeout(() => {
          rafPending = false;
          hydrateNode(chatRoot);
          syncJourneyTabs(chatRoot);
        }, 120);
      });
      observer.observe(chatRoot, { childList: true, subtree: true });
    }

    const api = { resolveSceneName, resolveUnifiedAvatar, hydrateNode, syncJourneyTabs };
    core.proseRuntime = api;
    return api;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { mountProseRuntime, resolveSceneName, resolveUnifiedAvatar, UNIFIED_AVATARS };
  } else {
    mountProseRuntime();
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));
