/**
 * Iseria Core 4.0 — Unified Runtime Kernel
 * 统一提供：
 *   1. Core.mvu    — 单一 MVU 串行读写队列、最新楼层优先与回溯保护
 *   2. Core.rules  — 基于 REGISTRY 的属性/位阶/职业/学徒/融合/国家匹配规则
 *   3. Core.env    — 跨 iframe 宿主访问、isNonRp 隔离、聊天 ID 与人设解析
 *   4. Core.scene  — 场景态路由 ($flags.sceneMode) 供极简上下文 EJS 门控消费
 *   5. Core.assets — 多镜像 CDN 静态资产解析与古铜剪影兜底
 *   6. Core.bus    — 跨 iframe 事件总线
 *   7. Core.modules— 模块幂等挂载与安全卸载（防止旧 iframe pagehide 误删新 UI）
 *   8. Core.loader — 多镜像缓存拉取器（localStorage 秒启 + 后台静默更新）
 */
(function (root) {
  'use strict';

  function getHostWindow() {
    try {
      const localWin = (typeof window !== 'undefined' && window) || root;
      if (localWin && localWin.parent && localWin.parent.window && localWin.parent.document) {
        return localWin.parent.window;
      }
      if (localWin) return localWin;
    } catch (_e) {}
    return root;
  }

  function getHostDocument() {
    try {
      const w = getHostWindow();
      if (w && w.document) return w.document;
    } catch (_e) {}
    return typeof document !== 'undefined' ? document : null;
  }

  const hostWin = getHostWindow();
  const REGISTRY =
    (hostWin && hostWin.__ISERIA_REGISTRY__) ||
    (root && root.__ISERIA_REGISTRY__) ||
    (typeof require === 'function' ? (() => { try { return require('./iseria-registry.js'); } catch (_e) { return null; } })() : null);

  if (!REGISTRY) {
    throw new Error('[IseriaCore] Missing __ISERIA_REGISTRY__');
  }

  // 若宿主窗口已存在旧实例（例如脚本 iframe 重载），先清理旧实例持有的 DOM/监听器，再以当前存活 iframe 刷新挂载
  let _prevBusListeners = null;
  let _prevMvuQueue = null;
  if (hostWin && hostWin.__ISERIA_CORE__) {
    try {
      const prev = hostWin.__ISERIA_CORE__;
      if (prev.modules && typeof prev.modules.cleanupAll === 'function') {
        prev.modules.cleanupAll();
      }
      if (prev._internal) {
        _prevBusListeners = prev._internal.listeners || null;
        _prevMvuQueue = prev._internal.mvuQueue || null;
      }
    } catch (_e) {}
  }

  // ========== 通用基础工具 ==========
  function safeParseInt(v, def = 0) {
    const n = parseInt(v, 10);
    return Number.isNaN(n) ? def : n;
  }

  function deepClone(obj) {
    if (obj === null || typeof obj !== 'object') return obj;
    try {
      if (typeof structuredClone === 'function') return structuredClone(obj);
    } catch (_e) {}
    try {
      return JSON.parse(JSON.stringify(obj));
    } catch (_e) {
      return obj;
    }
  }

  // ========== 1. 宿主环境与非 RP 隔离 ==========
  const env = {
    get win() { return getHostWindow(); },
    get pdoc() { return getHostDocument(); },

    isNonRp() {
      try {
        if (root && root.__ISURIA_NON_RP__) return true;
        if (hostWin && hostWin.__ISURIA_NON_RP__) return true;
        if (typeof window !== 'undefined' && window.__ISURIA_NON_RP__) return true;
      } catch (_e) {}
      return false;
    },

    async withNonRp(fn) {
      const prevLocal = root ? root.__ISURIA_NON_RP__ : false;
      const prevHost = hostWin ? hostWin.__ISURIA_NON_RP__ : false;
      try {
        if (root) root.__ISURIA_NON_RP__ = true;
        if (hostWin) hostWin.__ISURIA_NON_RP__ = true;
      } catch (_e) {}
      try {
        return await fn();
      } finally {
        try {
          if (root) root.__ISURIA_NON_RP__ = prevLocal;
          if (hostWin) hostWin.__ISURIA_NON_RP__ = prevHost;
        } catch (_e) {}
      }
    },

    getChatId() {
      try {
        if (typeof getCurrentChatId === 'function') return String(getCurrentChatId() || '');
        if (hostWin && typeof hostWin.getCurrentChatId === 'function') return String(hostWin.getCurrentChatId() || '');
        const ctx = hostWin && hostWin.SillyTavern && typeof hostWin.SillyTavern.getContext === 'function'
          ? hostWin.SillyTavern.getContext() : null;
        if (ctx && ctx.chatId) return String(ctx.chatId);
      } catch (_e) {}
      return 'default';
    },

    getPersonaName() {
      try {
        const ctx = hostWin && hostWin.SillyTavern && typeof hostWin.SillyTavern.getContext === 'function'
          ? hostWin.SillyTavern.getContext() : null;
        const name = ctx && (ctx.name1 || (ctx.powerUserSettings && ctx.powerUserSettings.persona_selected));
        if (name && typeof name === 'string') return name.trim();
        if (hostWin && typeof hostWin.name1 === 'string' && hostWin.name1.trim()) return hostWin.name1.trim();
      } catch (_e) {}
      return '';
    },

    toast(level, msg, title = '伊瑟利亚 4.0') {
      try {
        const t = (typeof toastr !== 'undefined' && toastr) || (hostWin && hostWin.toastr);
        if (t && typeof t[level] === 'function') t[level](msg, title);
      } catch (_e) {}
    },
  };

  // ========== 2. 跨 iframe 事件总线 ==========
  const _listeners = _prevBusListeners || new Map();
  const bus = {
    on(event, fn) {
      if (!event || typeof fn !== 'function') return () => {};
      if (!_listeners.has(event)) _listeners.set(event, new Set());
      _listeners.get(event).add(fn);
      return () => bus.off(event, fn);
    },
    off(event, fn) {
      const set = _listeners.get(event);
      if (set) set.delete(fn);
    },
    once(event, fn) {
      const off = bus.on(event, (...args) => {
        off();
        fn(...args);
      });
      return off;
    },
    emit(event, payload) {
      const set = _listeners.get(event);
      if (!set || set.size === 0) return;
      for (const fn of Array.from(set)) {
        try { fn(payload); } catch (err) {
          console.warn('[IseriaCore.bus] listener error on ' + event + ':', err);
        }
      }
    },
  };

  // ========== 3. 模块幂等生命周期管理 ==========
  const _moduleRegistry = new Map();
  const modules = {
    register(id, cleanupFn) {
      if (!id) return null;
      if (_moduleRegistry.has(id)) {
        modules.unregister(id);
      }
      const entry = {
        id,
        cleaned: false,
        domListeners: [],
        ownedEls: [],
        cleanupFn: typeof cleanupFn === 'function' ? cleanupFn : null,
      };
      _moduleRegistry.set(id, entry);

      const handle = {
        onPdoc(type, fn, opts) {
          const doc = env.pdoc;
          if (!doc) return;
          doc.addEventListener(type, fn, opts);
          entry.domListeners.push([doc, type, fn, opts]);
        },
        trackEl(el) {
          if (el) entry.ownedEls.push(el);
          return el;
        },
        cleanup() {
          if (entry.cleaned) return;
          entry.cleaned = true;
          for (const [doc, t, fn, opts] of entry.domListeners.splice(0)) {
            try { doc.removeEventListener(t, fn, opts); } catch (_e) {}
          }
          for (const el of entry.ownedEls.splice(0)) {
            try { if (el && el.parentNode) el.parentNode.removeChild(el); } catch (_e) {}
          }
          if (entry.cleanupFn) {
            try { entry.cleanupFn(); } catch (_e) {}
          }
          if (_moduleRegistry.get(id) === entry) {
            _moduleRegistry.delete(id);
          }
        },
      };
      entry.handle = handle;
      return handle;
    },

    unregister(id) {
      const entry = _moduleRegistry.get(id);
      if (entry && entry.handle) entry.handle.cleanup();
    },

    cleanupAll() {
      for (const id of Array.from(_moduleRegistry.keys())) {
        modules.unregister(id);
      }
      try { if (typeof dock !== 'undefined' && dock.destroy) dock.destroy(); } catch (_e) {}
    },

    list() {
      return Array.from(_moduleRegistry.keys());
    },
  };

  // ========== 4. 单一 MVU 串行读写事务层 ==========
  function _getMvuApi() {
    if (typeof Mvu !== 'undefined' && Mvu) return Mvu;
    if (hostWin && hostWin.Mvu) return hostWin.Mvu;
    return null;
  }

  function _getVarApi(name) {
    try {
      if (typeof globalThis !== 'undefined' && typeof globalThis[name] === 'function') return globalThis[name];
    } catch (_e) {}
    try {
      if (root && typeof root[name] === 'function') return root[name];
    } catch (_e) {}
    try {
      if (hostWin && typeof hostWin[name] === 'function') return hostWin[name];
    } catch (_e) {}
    return null;
  }

  let _mvuQueue = _prevMvuQueue || Promise.resolve();

  const mvu = {
    /**
     * 安全读取当前 stat_data。
     * 优先级：message:latest MVU → 向前 walkBack（可选，返回深拷贝，避免误改历史楼层）→ chat 变量兜底（仅 allowChatFallback=true）
     */
    read(opts = {}) {
      const preferLatest = opts.preferLatest !== false;
      const walkBack = !!opts.walkBack;
      const allowChatFallback = opts.allowChatFallback !== false;
      const mvuApi = _getMvuApi();
      const getVarsFn = _getVarApi('getVariables');

      if (preferLatest && mvuApi && typeof mvuApi.getMvuData === 'function') {
        try {
          const data = mvuApi.getMvuData({ type: 'message', message_id: 'latest' });
          if (data && data.stat_data && typeof data.stat_data === 'object' && Object.keys(data.stat_data).length > 0) {
            return { container: data, statData: data.stat_data, source: 'message:latest', walkedBack: false };
          }
        } catch (_e) {}

        if (walkBack) {
          const getLastId = _getVarApi('getLastMessageId');
          const lastId = typeof getLastId === 'function' ? safeParseInt(getLastId(), -1) : -1;
          for (let mid = lastId - 1; mid >= Math.max(0, lastId - 12); mid--) {
            try {
              const prev = mvuApi.getMvuData({ type: 'message', message_id: mid });
              if (prev && prev.stat_data && typeof prev.stat_data === 'object' && Object.keys(prev.stat_data).length > 0) {
                const cloned = deepClone(prev);
                return { container: cloned, statData: cloned.stat_data, source: 'message:' + mid, walkedBack: true };
              }
            } catch (_e) {}
          }
        }
      }

      if (getVarsFn) {
        try {
          const msgVars = getVarsFn({ type: 'message', message_id: 'latest' });
          if (msgVars && msgVars.stat_data && typeof msgVars.stat_data === 'object' && Object.keys(msgVars.stat_data).length > 0) {
            return { container: msgVars, statData: msgVars.stat_data, source: 'getVariables:latest', walkedBack: false };
          }
        } catch (_e) {}
        if (allowChatFallback) {
          try {
            const chatVars = getVarsFn({ type: 'chat' });
            if (chatVars && chatVars.stat_data && typeof chatVars.stat_data === 'object' && Object.keys(chatVars.stat_data).length > 0) {
              return { container: chatVars, statData: chatVars.stat_data, source: 'getVariables:chat', walkedBack: false };
            }
          } catch (_e) {}
        }
      }

      return { container: null, statData: null, source: 'none', walkedBack: false };
    },

    /**
     * 串行事务更新：确保多脚本同时触发时按队列顺序读-改-写，彻底消除 MVU 并发覆盖。
     * 严禁将 chat 级旧容器写回 message:latest（allowChatFallback 强制 false）。
     * mutator(statData, meta) 若明确返回 false 则取消写回。
     */
    mutate(tag, mutator, opts = {}) {
      const task = async () => {
        const readRes = mvu.read({
          preferLatest: true,
          walkBack: !!opts.walkBack,
          allowChatFallback: false,
        });
        if (!readRes.statData) {
          return { ok: false, reason: 'no_stat_data', tag };
        }
        const result = await mutator(readRes.statData, readRes);
        if (result === false) {
          return { ok: true, skipped: true, tag };
        }

        const mvuApi = _getMvuApi();
        const replaceVarsFn = _getVarApi('replaceVariables');
        const targetScope = { type: 'message', message_id: opts.messageId || 'latest' };

        if (mvuApi && typeof mvuApi.replaceMvuData === 'function' && readRes.container) {
          await mvuApi.replaceMvuData(readRes.container, targetScope);
          bus.emit('mvu:mutated', { tag, source: readRes.source, statData: readRes.statData });
          return { ok: true, written: true, via: 'replaceMvuData', tag, result };
        }
        if (replaceVarsFn && readRes.container) {
          await replaceVarsFn(readRes.container, targetScope);
          bus.emit('mvu:mutated', { tag, source: readRes.source, statData: readRes.statData });
          return { ok: true, written: true, via: 'replaceVariables', tag, result };
        }
        return { ok: false, reason: 'no_writer', tag };
      };

      const next = _mvuQueue.then(task, task);
      _mvuQueue = next.then(() => undefined, () => undefined);
      return next;
    },

    /**
     * 安全写入聊天级辅助变量（遵循 TavernHelper 2 参数签名）
     */
    async writeChatVar(patchObj) {
      const insertFn = _getVarApi('insertOrAssignVariables');
      if (insertFn) {
        return insertFn(patchObj, { type: 'chat' });
      }
      const updateFn = _getVarApi('updateVariablesWith');
      if (updateFn) {
        return updateFn((vars) => Object.assign(vars || {}, patchObj), { type: 'chat' });
      }
      return false;
    },

    readChatVar(key, fallback) {
      const getVarsFn = _getVarApi('getVariables');
      if (!getVarsFn) return fallback;
      try {
        const v = getVarsFn({ type: 'chat' });
        if (v && Object.prototype.hasOwnProperty.call(v, key)) return v[key];
      } catch (_e) {}
      return fallback;
    },
  };

  // ========== 5. 统一规则引擎（完全由 REGISTRY 驱动） ==========
  const SORTED_SPECIFIC_ALIASES = REGISTRY.countries
    .flatMap((country) => (country.aliases || []).map((alias) => ({ alias, country })))
    .sort((a, b) => b.alias.length - a.alias.length);

  const rules = {
    safeParseInt,

    canonicalStatKey(raw) {
      if (!raw) return '';
      const s = String(raw).trim();
      const head = s.split(/[（(【\[·:：\s/+—\-]/)[0].trim();
      const lowerHead = head.toLowerCase();
      if (REGISTRY.attrAliases[head]) return REGISTRY.attrAliases[head];
      if (REGISTRY.attrAliases[lowerHead]) return REGISTRY.attrAliases[lowerHead];
      for (const key of REGISTRY.attrCanonicalKeys) {
        if (s.includes(key)) return key;
      }
      for (const [alias, canon] of Object.entries(REGISTRY.attrAliases)) {
        if (alias.length >= 2 && s.toLowerCase().includes(alias)) return canon;
      }
      return '';
    },

    getAbilityModifier(val) {
      return Math.floor((safeParseInt(val, 10) - 10) / 2);
    },

    readActorAttr(actor, statKeyRaw) {
      const key = rules.canonicalStatKey(statKeyRaw);
      if (!actor || typeof actor !== 'object' || !key) {
        return { key, value: 10, mod: 0, found: false };
      }
      const containers = [actor.基础属性, actor.属性, actor];
      for (const box of containers) {
        if (!box || typeof box !== 'object') continue;
        for (const [k, rawVal] of Object.entries(box)) {
          if (rules.canonicalStatKey(k) !== key) continue;
          const n = typeof rawVal === 'number'
            ? rawVal
            : (rawVal && typeof rawVal === 'object'
              ? safeParseInt(rawVal.当前 ?? rawVal.数值 ?? rawVal.值, NaN)
              : safeParseInt(rawVal, NaN));
          if (!Number.isNaN(n)) {
            return { key, value: n, mod: rules.getAbilityModifier(n), found: true };
          }
        }
      }
      return { key, value: 10, mod: 0, found: false };
    },

    resolveHeroName(statData) {
      const raw = (statData && statData.主角 && statData.主角.基础信息 && statData.主角.基础信息.姓名) || '';
      const trimmed = String(raw).trim();
      if (trimmed && !/^(\{\{user\}\}|主角|未命名|无名|玩家)$/i.test(trimmed)) {
        return trimmed;
      }
      return env.getPersonaName() || trimmed || '主角';
    },

    isHeroNameMatch(queryName, statData) {
      const q = String(queryName || '').trim();
      if (!q) return false;
      if (/^(\{\{user\}\}|主角|玩家|你|我)$/i.test(q)) return true;
      const heroRaw = String((statData && statData.主角 && statData.主角.基础信息 && statData.主角.基础信息.姓名) || '').trim();
      const isHeroExplicit = !!(heroRaw && !/^(\{\{user\}\}|主角|未命名|无名|玩家)$/i.test(heroRaw));
      if (isHeroExplicit) {
        if (q === heroRaw) return true;
        const heroFirst = heroRaw.split(/[·・\s]/)[0];
        if (heroFirst && heroFirst.length >= 2 && q === heroFirst) return true;
        return false;
      }
      const persona = env.getPersonaName();
      return !!(persona && q === persona);
    },

    getRankByLevel(level) {
      const lv = Math.max(1, safeParseInt(level, 1));
      for (const r of REGISTRY.ranks) {
        if (lv >= r.min && lv <= r.max) return r.rank;
      }
      return '普通';
    },

    getRankHpMult(levelOrRank) {
      if (typeof levelOrRank === 'string' && REGISTRY.rankHpMultMap[levelOrRank]) {
        return REGISTRY.rankHpMultMap[levelOrRank];
      }
      const rank = rules.getRankByLevel(levelOrRank);
      return REGISTRY.rankHpMultMap[rank] || 1.0;
    },

    getRankCheckBonus(rankOrLevel) {
      if (typeof rankOrLevel === 'string') {
        const cleaned = rankOrLevel.replace(/位阶|等阶|阶/g, '').trim();
        if (Object.prototype.hasOwnProperty.call(REGISTRY.rankCheckBonusMap, cleaned)) {
          return REGISTRY.rankCheckBonusMap[cleaned];
        }
      }
      if (typeof rankOrLevel === 'number') {
        const rank = rules.getRankByLevel(rankOrLevel);
        return REGISTRY.rankCheckBonusMap[rank] || 0;
      }
      return 0;
    },

    calcRequiredExp(level) {
      const lv = Math.max(1, safeParseInt(level, 1));
      const n = lv - 1;
      return Math.floor(200 + 60 * n + 18 * n * n + 6 * n * n * n);
    },

    isKeyLevel(totalLevel) {
      const lv = safeParseInt(totalLevel, 0);
      return lv > 0 && lv <= 20 && lv % 4 === 0;
    },

    rollDice(diceExpr, useMax = false) {
      if (!diceExpr) return 0;
      const m = String(diceExpr).trim().match(/^(\d*)d(\d+)(?:([+-])(\d+))?$/i);
      if (!m) return 0;
      const count = safeParseInt(m[1] || 1, 1);
      const sides = safeParseInt(m[2], 0);
      const sign = m[3] === '-' ? -1 : 1;
      const bonus = m[4] ? sign * safeParseInt(m[4], 0) : 0;
      if (sides <= 0 || count <= 0) return bonus;
      if (useMax) return count * sides + bonus;
      let total = bonus;
      for (let i = 0; i < count; i++) {
        total += Math.floor(Math.random() * sides) + 1;
      }
      return total;
    },

    normalizeJobName(jobName) {
      const s = String(jobName || '').trim();
      const m = s.match(/^(.*?)（([^）]*)）$/);
      if (m) return m[1].trim();
      const parts = s.split('·');
      if (parts.length >= 2 && REGISTRY.streamFamilies.includes(parts[0].trim())) {
        return parts[0].trim();
      }
      return s;
    },

    resolveJobTraitKey(jobName) {
      let s = String(jobName || '').trim();
      if (!s) return '';
      s = s.replace(/[（(\[【][^）)\]】]*[）)\]】]/g, '').trim();
      const parts = s.split('·');
      if (parts.length >= 2 && REGISTRY.streamFamilies.includes(parts[0].trim())) {
        return parts[0].trim();
      }
      return s;
    },

    lookupJobGrowth(jobName) {
      const base = rules.normalizeJobName(jobName);
      if (REGISTRY.jobGrowth[base]) return REGISTRY.jobGrowth[base];
      const priest = base.match(/^神官[(\[{【](.+?)[)\]}】]$/) || String(jobName || '').match(/^神官[(\[{【](.+?)[)\]}】]$/);
      if (priest) return REGISTRY.jobGrowth['神官'];
      const flat = String(jobName || '').replace(/[()（）\[\]【】]/g, '');
      for (const [k, v] of Object.entries(REGISTRY.jobGrowth)) {
        if (k.replace(/[()（）\[\]【】]/g, '') === flat) return v;
      }
      return null;
    },

    matchBeastJob(jobName) {
      const n = String(jobName || '').trim();
      if (!n) return null;
      for (const row of REGISTRY.beastKeywords) {
        for (const kw of row.keywords) {
          if (n.includes(kw)) return row.job;
        }
      }
      return null;
    },

    resolveCustomJobGrowth(jobName, customTrees, entry) {
      const tree = customTrees && customTrees[jobName] && customTrees[jobName]['定制技能树'];
      const style = (tree && tree.风格) || (entry && entry.风格) || '';
      return REGISTRY.styleGrowth[style] || REGISTRY.styleGrowth['混合'];
    },

    resolveFusedGrowth(jobName, customTrees, visited) {
      const seen = new Set(visited || []);
      if (seen.has(jobName)) return { HP: 'd8', SP: 'd6', sp: 4 };
      seen.add(jobName);
      const fused = customTrees && customTrees[jobName] && customTrees[jobName]['职业融合'];
      if (!fused || !Array.isArray(fused.fusedFrom) || !fused.fusedFrom.length) {
        return { HP: 'd8', SP: 'd6', sp: 4 };
      }
      const growth = { sp: 0 };
      for (const jn of fused.fusedFrom) {
        const g = rules.resolveAnyJobGrowth(jn, customTrees, null, seen);
        if (!g) continue;
        for (const k of ['HP', 'MP', 'SP']) {
          if (!g[k]) continue;
          if (!growth[k] || (REGISTRY.diceOrder[g[k]] || 0) > (REGISTRY.diceOrder[growth[k]] || 0)) {
            growth[k] = g[k];
            if (k === 'MP') growth.mpKey = g.mpKey;
          }
        }
        growth.sp += safeParseInt(g.sp, 0);
      }
      if (!growth.HP && !growth.MP && !growth.SP && growth.sp <= 0) {
        return { HP: 'd8', SP: 'd6', sp: 4 };
      }
      growth.sp = Math.max(1, growth.sp);
      return growth;
    },

    resolveAnyJobGrowth(jobName, customTrees, entry, visited) {
      if (!jobName) return null;
      const direct = rules.lookupJobGrowth(jobName);
      if (direct) return direct;
      const seen = visited || new Set();
      if (seen.has(jobName)) return null;
      if (customTrees && customTrees[jobName] && customTrees[jobName]['职业融合']) {
        return rules.resolveFusedGrowth(jobName, customTrees, seen);
      }
      if ((customTrees && customTrees[jobName] && customTrees[jobName]['定制技能树']) || (entry && entry.风格)) {
        return rules.resolveCustomJobGrowth(jobName, customTrees, entry);
      }
      return null;
    },

    matchCountry(locationText) {
      if (!locationText) return null;
      const txt = String(locationText);
      for (const country of REGISTRY.countries) {
        if (txt.includes(country.name)) return country;
      }
      for (const item of SORTED_SPECIFIC_ALIASES) {
        if (txt.includes(item.alias)) return item.country;
      }
      for (const country of REGISTRY.countries) {
        if (!country.fallbackAliases) continue;
        for (const alias of country.fallbackAliases) {
          if (txt.includes(alias)) return country;
        }
      }
      return null;
    },
  };

  // ========== 6. 场景态路由（供极简上下文 EJS 门控消费） ==========
  const scene = {
    detectMode(statData, recentText = '') {
      const txt = String(recentText || '');
      const flags = (statData && statData.$flags) || {};
      // 1. 强信号：存在活跃战斗快照或敌方列表
      if (flags.战斗快照 && flags.战斗快照.active) return 'combat';
      if (statData && statData.敌人 && typeof statData.敌人 === 'object' && Object.keys(statData.敌人).length > 0) {
        return 'combat';
      }
      // 2. 文本意图信号（按特化程度从高到低判定）
      for (const mode of ['war', 'combat', 'craft', 'domain', 'explore']) {
        const cfg = REGISTRY.sceneModes[mode];
        if (!cfg || !cfg.keywords) continue;
        if (cfg.keywords.some((kw) => txt.includes(kw))) return mode;
      }
      return 'daily';
    },

    buildContextGates(statData, recentText = '') {
      const mode = scene.detectMode(statData, recentText);
      const sd = statData || {};
      const hasObj = (o) => !!(o && typeof o === 'object' && Object.keys(o).length > 0);
      return {
        sceneMode: mode,
        hasFamily: hasObj(sd.家族 && sd.家族.成员),
        hasIndustry: hasObj(sd.产业),
        hasCompanions: hasObj(sd.同伴),
        hasBeasts: hasObj(sd.契约兽) || hasObj(sd.召唤物),
        hasHeroSpirit: !!(sd.英灵 && sd.英灵.名称 && String(sd.英灵.名称).trim()),
        hasFaith: !!(sd.主角 && sd.主角.基础信息 && sd.主角.基础信息.信仰 && sd.主角.基础信息.信仰 !== '无信仰'),
      };
    },
  };

  // ========== 7. 统一静态资产多镜像解析 ==========
  const FALLBACK_SILHOUETTE_SVG =
    'data:image/svg+xml;utf8,' +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80">' +
      '<defs><radialGradient id="g" cx="50%" cy="35%" r="65%"><stop offset="0%" stop-color="#c69c53"/><stop offset="100%" stop-color="#4e391f"/></radialGradient></defs>' +
      '<rect width="80" height="80" rx="10" fill="url(#g)"/>' +
      '<circle cx="40" cy="30" r="14" fill="#2b1e10" opacity="0.72"/>' +
      '<path d="M16 74c3-17 15-24 24-24s21 7 24 24z" fill="#2b1e10" opacity="0.72"/>' +
      '</svg>'
    );

  const assets = {
    fallbackSilhouette: FALLBACK_SILHOUETTE_SVG,

    mirrors(relPath, repo = 'web') {
      const clean = String(relPath || '').replace(/^\/+/, '');
      const list = REGISTRY.mirrors[repo] || REGISTRY.mirrors.web;
      return list.map((base) => base + clean);
    },

    url(relPath, repo = 'web', index = 0) {
      const list = assets.mirrors(relPath, repo);
      return list[Math.min(index, list.length - 1)];
    },

    loadImage(imgEl, relPath, opts = {}) {
      if (!imgEl) return;
      const repo = opts.repo || 'web';
      const list = assets.mirrors(relPath, repo);
      let idx = 0;
      imgEl.onload = () => {
        if (typeof opts.onDone === 'function') opts.onDone(true, list[idx]);
      };
      imgEl.onerror = () => {
        idx += 1;
        if (idx < list.length) {
          imgEl.src = list[idx];
        } else {
          if (opts.fallback !== false) {
            imgEl.onerror = null;
            imgEl.src = typeof opts.fallback === 'string' ? opts.fallback : FALLBACK_SILHOUETTE_SVG;
          }
          if (typeof opts.onDone === 'function') opts.onDone(false, null);
        }
      };
      imgEl.src = list[0];
    },
  };

  // ========== 8. 统一多镜像缓存拉取器 ==========
  const loader = {
    async fetchMirrors(relPath, cacheKey, repo = 'ui') {
      const urls = assets.mirrors(relPath, repo);
      let cached = null;
      if (cacheKey && typeof localStorage !== 'undefined') {
        try { cached = localStorage.getItem(cacheKey); } catch (_e) {}
      }
      if (cached) {
        // 后台静默比对更新
        (async () => {
          for (const u of urls) {
            try {
              const r = await fetch(u + '?t=' + Date.now(), { cache: 'no-store' });
              if (!r.ok) continue;
              const text = await r.text();
              if (text && text !== cached) {
                try { localStorage.setItem(cacheKey, text); } catch (_le) {}
                bus.emit('loader:updated', { relPath, cacheKey });
              }
              return;
            } catch (_e) {}
          }
        })();
        return { ok: true, code: cached, source: 'cache' };
      }

      let lastErr = null;
      for (const u of urls) {
        try {
          const r = await fetch(u + '?t=' + Date.now(), { cache: 'no-store' });
          if (!r.ok) {
            lastErr = new Error('HTTP ' + r.status);
            continue;
          }
          const text = await r.text();
          if (cacheKey && typeof localStorage !== 'undefined') {
            try { localStorage.setItem(cacheKey, text); } catch (_le) {}
          }
          return { ok: true, code: text, source: u };
        } catch (err) {
          lastErr = err;
        }
      }
      return { ok: false, error: lastErr || new Error('All mirrors failed') };
    },
  };

  // ========== 9. 统一右下角 4.0 悬浮工具匣 (Core.dock) ==========
  const _dockButtons = new Map();
  let _dockRoot = null;
  let _dockStyle = null;
  let _dockCollapsed = false;

  const DOCK_CSS = `
#iseria-v4-dock{
  position:fixed; right:14px; bottom:74px; z-index:99982;
  display:flex; flex-direction:column; align-items:flex-end; gap:6px;
  font-family:"Noto Serif SC","Songti SC",serif; user-select:none;
}
#iseria-v4-dock .iv4d-tray{
  display:flex; flex-direction:column; gap:6px; padding:6px; border-radius:26px;
  background:rgba(36,26,15,.88); border:1.5px solid rgba(196,156,74,.65);
  box-shadow:0 8px 28px rgba(16,10,4,.55); backdrop-filter:blur(6px);
  transition:opacity .18s ease, transform .18s ease;
}
#iseria-v4-dock.collapsed .iv4d-tray{ display:none; }
#iseria-v4-dock .iv4d-btn{
  width:40px; height:40px; border-radius:50%; cursor:pointer; position:relative;
  border:1.5px solid rgba(204,164,84,.72); color:#f6ecd4; font-size:18px;
  background:radial-gradient(circle at 35% 30%, #6b4e26, #362512);
  box-shadow:0 3px 10px rgba(0,0,0,.45), inset 0 1px 0 rgba(255,238,190,.3);
  display:flex; align-items:center; justify-content:center;
  transition:transform .15s ease, border-color .15s ease, box-shadow .15s ease;
}
#iseria-v4-dock .iv4d-btn:hover{
  transform:scale(1.08); border-color:#f0cf82; box-shadow:0 4px 16px rgba(212,165,68,.55);
}
#iseria-v4-dock .iv4d-btn.active{
  border-color:#ffd778; background:radial-gradient(circle at 35% 30%, #a8762c, #5d3e14);
}
#iseria-v4-dock .iv4d-btn .iv4d-tip{
  position:absolute; right:48px; top:50%; transform:translateY(-50%);
  padding:3px 9px; border-radius:5px; white-space:nowrap; pointer-events:none;
  background:rgba(28,20,11,.94); color:#f5e7c4; font-size:11.5px; letter-spacing:1px;
  border:1px solid rgba(196,156,74,.55); opacity:0; transition:opacity .14s ease;
}
#iseria-v4-dock .iv4d-btn:hover .iv4d-tip{ opacity:1; }
#iseria-v4-dock .iv4d-toggle{
  width:34px; height:24px; border-radius:12px; cursor:pointer;
  border:1px solid rgba(196,156,74,.65); background:rgba(46,33,18,.9);
  color:#e4c377; font-size:11px; display:flex; align-items:center; justify-content:center;
  box-shadow:0 3px 10px rgba(0,0,0,.4);
}
`;

  function _ensureDockDom() {
    const pdoc = env.pdoc;
    if (!pdoc || typeof pdoc.createElement !== 'function' || !pdoc.body) return null;
    if (!_dockStyle || !_dockStyle.parentNode) {
      const staleStyle = typeof pdoc.getElementById === 'function' ? pdoc.getElementById('iseria-v4-dock-css') : null;
      if (staleStyle && staleStyle.parentNode) staleStyle.parentNode.removeChild(staleStyle);
      _dockStyle = pdoc.createElement('style');
      _dockStyle.id = 'iseria-v4-dock-css';
      _dockStyle.textContent = DOCK_CSS;
      (pdoc.head || pdoc.documentElement).appendChild(_dockStyle);
    }
    if (!_dockRoot || !_dockRoot.parentNode) {
      const staleRoot = typeof pdoc.getElementById === 'function' ? pdoc.getElementById('iseria-v4-dock') : null;
      if (staleRoot && staleRoot.parentNode) staleRoot.parentNode.removeChild(staleRoot);
      _dockRoot = pdoc.createElement('div');
      _dockRoot.id = 'iseria-v4-dock';
      const tray = pdoc.createElement('div');
      tray.className = 'iv4d-tray';
      const toggle = pdoc.createElement('button');
      toggle.type = 'button';
      toggle.className = 'iv4d-toggle';
      toggle.title = '收起/展开伊瑟利亚 4.0 工具匣';
      toggle.textContent = '▾';
      toggle.addEventListener('click', () => {
        _dockCollapsed = !_dockCollapsed;
        _dockRoot.classList.toggle('collapsed', _dockCollapsed);
        toggle.textContent = _dockCollapsed ? '✦' : '▾';
      });
      _dockRoot.appendChild(tray);
      _dockRoot.appendChild(toggle);
      pdoc.body.appendChild(_dockRoot);
    }
    return _dockRoot;
  }

  function _renderDockButtons() {
    const rootEl = _ensureDockDom();
    if (!rootEl) return;
    const pdoc = env.pdoc;
    const tray = rootEl.querySelector('.iv4d-tray');
    if (!tray) return;
    tray.innerHTML = '';
    const sorted = Array.from(_dockButtons.values()).sort((a, b) => (a.order || 50) - (b.order || 50));
    for (const item of sorted) {
      const btn = pdoc.createElement('button');
      btn.type = 'button';
      btn.className = 'iv4d-btn' + (item.active ? ' active' : '');
      btn.setAttribute('data-dock-id', item.id);
      btn.appendChild(pdoc.createTextNode(String(item.icon || '✦')));
      const tip = pdoc.createElement('span');
      tip.className = 'iv4d-tip';
      tip.textContent = String(item.label || item.id);
      btn.appendChild(tip);
      btn.addEventListener('click', () => {
        if (typeof item.onClick === 'function') item.onClick(btn);
      });
      tray.appendChild(btn);
    }
    rootEl.style.display = sorted.length ? 'flex' : 'none';
  }

  const dock = {
    registerButton(spec) {
      if (!spec || !spec.id) return () => {};
      _dockButtons.set(spec.id, {
        id: spec.id,
        icon: spec.icon || '✦',
        label: spec.label || spec.id,
        order: typeof spec.order === 'number' ? spec.order : 50,
        active: !!spec.active,
        onClick: spec.onClick,
      });
      _renderDockButtons();
      return () => dock.unregisterButton(spec.id);
    },
    unregisterButton(id) {
      _dockButtons.delete(id);
      _renderDockButtons();
    },
    setActive(id, isActive) {
      const item = _dockButtons.get(id);
      if (!item) return;
      item.active = !!isActive;
      if (_dockRoot) {
        const tray = _dockRoot.querySelector('.iv4d-tray');
        if (tray && tray.children) {
          for (const el of Array.from(tray.children)) {
            if (el.getAttribute('data-dock-id') === id) {
              el.classList.toggle('active', item.active);
              break;
            }
          }
        }
      }
    },
    list() {
      return Array.from(_dockButtons.keys());
    },
    destroy() {
      _dockButtons.clear();
      if (_dockRoot && _dockRoot.parentNode) _dockRoot.parentNode.removeChild(_dockRoot);
      if (_dockStyle && _dockStyle.parentNode) _dockStyle.parentNode.removeChild(_dockStyle);
      _dockRoot = null;
      _dockStyle = null;
    },
  };

  // ========== 暴露 IseriaCore 实例 ==========
  const IseriaCore = {
    version: REGISTRY.version,
    registry: REGISTRY,
    env,
    bus,
    modules,
    mvu,
    rules,
    scene,
    assets,
    loader,
    dock,
    deepClone,
    _internal: { listeners: _listeners, get mvuQueue() { return _mvuQueue; } },
  };

  try {
    const localWin = (typeof window !== 'undefined' && window) || root;
    if (localWin && typeof localWin.addEventListener === 'function') {
      localWin.addEventListener('pagehide', () => {
        try {
          if (hostWin && hostWin.__ISERIA_CORE__ === IseriaCore) {
            modules.cleanupAll();
          }
        } catch (_e) {}
      }, { once: true });
    }
  } catch (_e) {}

  try {
    if (hostWin) hostWin.__ISERIA_CORE__ = IseriaCore;
    if (root && root !== hostWin) root.__ISERIA_CORE__ = IseriaCore;
  } catch (_e) {
    if (root) root.__ISERIA_CORE__ = IseriaCore;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = IseriaCore;
  }

  bus.emit('core:ready', { version: IseriaCore.version });
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));
