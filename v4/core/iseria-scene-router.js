/**
 * Iseria 4.0 Scene & Context Gate Router
 * 在非 RP 隔离保护下，实时感知当前场景态（daily/explore/combat/craft/domain/war）
 * 与玩家实际拥有的子系统，将门控信号暴露给世界书 EJS。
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

  function stripNoiseBlocks(text) {
    return String(text || '')
      .replace(/<UpdateVariable>[\s\S]*?<\/UpdateVariable>/gi, '')
      .replace(/<(?:思维链|thinking|thought)>[\s\S]*?<\/(?:思维链|thinking|thought)>/gi, '')
      .trim();
  }

  /**
   * 精准采集近期文本：
   *   - latestUserText: 最近一条玩家消息（永不被旧 AI 长文裁掉）
   *   - recentText: 上一条 AI 回复剔除变量块后的尾部 1600 字 + 最新玩家消息全文
   */
  function collectRecentChatContext(chatOverride) {
    try {
      let chat = chatOverride;
      if (!Array.isArray(chat)) {
        const localWin = (typeof window !== 'undefined' && window) || root;
        const hostWin = (localWin && localWin.parent && localWin.parent.window) || localWin;
        const ctx = hostWin && hostWin.SillyTavern && typeof hostWin.SillyTavern.getContext === 'function'
          ? hostWin.SillyTavern.getContext() : null;
        chat = ctx && Array.isArray(ctx.chat) ? ctx.chat : [];
      }
      if (!chat.length) return { latestUserText: '', recentText: '' };

      let latestUserText = '';
      let latestAiTail = '';
      for (let i = chat.length - 1; i >= Math.max(0, chat.length - 6); i--) {
        const msg = chat[i];
        if (!msg) continue;
        const cleaned = stripNoiseBlocks(msg.mes);
        if (!cleaned) continue;
        if (msg.is_user && !latestUserText) {
          latestUserText = cleaned;
        } else if (!msg.is_user && !latestAiTail) {
          latestAiTail = cleaned.slice(-1600);
        }
        if (latestUserText && latestAiTail) break;
      }

      const recentText = [latestAiTail, latestUserText].filter(Boolean).join('\n').slice(-4000);
      return { latestUserText, recentText };
    } catch (_e) {
      return { latestUserText: '', recentText: '' };
    }
  }

  function applyGatesToStatData(statData, contextOrText, core) {
    if (!statData || typeof statData !== 'object' || !core || !core.scene) return null;
    const recentText = typeof contextOrText === 'string'
      ? contextOrText
      : String((contextOrText && contextOrText.recentText) || '');
    const userHint = typeof contextOrText === 'string'
      ? contextOrText.slice(-240)
      : String((contextOrText && contextOrText.latestUserText) || recentText).slice(-240);

    const gates = core.scene.buildContextGates(statData, recentText);
    if (!statData.$flags || typeof statData.$flags !== 'object') {
      statData.$flags = {};
    }
    const prev = statData.$flags.contextGates || {};
    const changed =
      statData.$flags.sceneMode !== gates.sceneMode ||
      statData.$flags.lastUserHint !== userHint ||
      Object.keys(gates).some((k) => prev[k] !== gates[k]);
    statData.$flags.sceneMode = gates.sceneMode;
    statData.$flags.lastUserHint = userHint;
    statData.$flags.contextGates = gates;
    return { gates, changed, userHint };
  }

  function mountSceneRouter() {
    const core = getCore();
    if (!core) return null;

    const unbinders = [];
    core.modules.register('scene-router', () => {
      for (const off of unbinders.splice(0)) {
        try { off(); } catch (_e) {}
      }
    });

    let syncing = false;
    async function syncNow(trigger) {
      if (syncing || core.env.isNonRp()) return;
      syncing = true;
      try {
        const ctxData = collectRecentChatContext();
        // 仅在存在真实消息级 stat_data（allowChatFallback=false，walkBack=true 查找最新含 stat_data 楼层）时写入对应楼层
        const getLastId =
          (typeof getLastMessageId === 'function' && getLastMessageId) ||
          (core.env.win && typeof core.env.win.getLastMessageId === 'function' && core.env.win.getLastMessageId) ||
          null;
        const mvuApi = (typeof Mvu !== 'undefined' && Mvu) || (core.env.win && core.env.win.Mvu) || null;
        let targetMid = 'latest';
        if (mvuApi && typeof mvuApi.getMvuData === 'function') {
          const cur = mvuApi.getMvuData({ type: 'message', message_id: 'latest' });
          if (!cur || !cur.stat_data || Object.keys(cur.stat_data).length === 0) {
            const lastN = typeof getLastId === 'function' ? Number(getLastId()) : -1;
            let foundMid = -1;
            for (let mid = lastN - 1; mid >= Math.max(0, lastN - 8); mid--) {
              const prev = mvuApi.getMvuData({ type: 'message', message_id: mid });
              if (prev && prev.stat_data && Object.keys(prev.stat_data).length > 0) {
                foundMid = mid;
                break;
              }
            }
            if (foundMid < 0) return;
            targetMid = foundMid;
          }
        }

        await core.mvu.mutate(
          'scene-router:' + trigger,
          (sd) => {
            const res = applyGatesToStatData(sd, ctxData, core);
            if (!res || !res.changed) return false;
            core.bus.emit('scene:changed', res.gates);
            return res.gates;
          },
          { walkBack: targetMid !== 'latest', messageId: targetMid }
        );
      } catch (err) {
        console.warn('[IseriaSceneRouter] sync failed:', err);
      } finally {
        syncing = false;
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

    if (eventOnFn) {
      const te = (typeof tavern_events !== 'undefined' && tavern_events) || (core.env.win && core.env.win.tavern_events) || {};
      const evNames = [
        te.GENERATION_AFTER_COMMANDS || 'GENERATION_AFTER_COMMANDS',
        te.MESSAGE_SENT || 'message_sent',
        te.CHAT_CHANGED || 'chat_id_changed',
      ];
      for (const ev of Array.from(new Set(evNames))) {
        const handler = () => { syncNow(ev); };
        try {
          const ret = eventOnFn(ev, handler);
          if (ret && typeof ret.stop === 'function') {
            unbinders.push(() => ret.stop());
          } else if (typeof ret === 'function') {
            unbinders.push(ret);
          } else if (eventOffFn) {
            unbinders.push(() => eventOffFn(ev, handler));
          }
        } catch (_e) {}
      }
    }

    const api = { syncNow, applyGatesToStatData, collectRecentChatContext, stripNoiseBlocks };
    core.sceneRouter = api;
    return api;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { mountSceneRouter, applyGatesToStatData, collectRecentChatContext, stripNoiseBlocks };
  } else {
    mountSceneRouter();
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));
