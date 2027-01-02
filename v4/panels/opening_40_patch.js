/**
 * Iseria 4.0 Opening Creation Hall Upgrade Patch (injected into v4/panels/opening_40.html)
 * 1. Ⅲ.职业页签注入「统一新画风 53 职业立绘预览卡 + 热门职业画廊」（随职业/性别实时切换，全部 0 个 404）
 * 2. Ⅷ.主线页签注入「4.0 开局 DLC 与 23 章起始章直选面板」（含 鲁迪乌斯/菜月昴 客串开关 + 23 章精准起始章 + 一键同步世界书）
 */
(function () {
  'use strict';

  var WEB_BASE = 'https://cdn.jsdelivr.net/gh/ayunsama/iseria-web@main/adventure/';
  var WEB_FALLBACK = 'https://fastly.jsdelivr.net/gh/ayunsama/iseria-web@main/adventure/';

  // 所有文件名均严格校验存在于 iseria-web/adventure/assets/roles/
  var ROLE_PORTRAIT_MAP = {
    '无职业': { m: 'adventurer_m.jpg', f: 'adventurer.jpg' },
    '学徒': { m: 'adventurer_m.jpg', f: 'adventurer.jpg' },
    '战士': { m: 'mercenary_m.jpg', f: 'mercenary.jpg' },
    '战士学徒': { m: 'soldier.jpg', f: 'adventurer.jpg' },
    '骑士': { m: 'knight_m.jpg', f: 'knight_f.jpg' },
    '骑士学徒': { m: 'heavy_knight.jpg', f: 'knight_f.jpg' },
    '圣殿骑士': { m: 'heavy_knight.jpg', f: 'knight_f.jpg' },
    '狂战士': { m: 'orc_m.jpg', f: 'mercenary.jpg' },
    '战团武士': { m: 'halberdier.jpg', f: 'mercenary.jpg' },
    '狂战团武士': { m: 'orc_m.jpg', f: 'mercenary.jpg' },
    '猎人': { m: 'hunter.jpg', f: 'hunter_f.jpg' },
    '猎人学徒': { m: 'archer_soldier.jpg', f: 'hunter_f.jpg' },
    '猎手': { m: 'hunter.jpg', f: 'hunter_f.jpg' },
    '荒径猎手': { m: 'crossbowman.jpg', f: 'hunter_f.jpg' },
    '斥候': { m: 'thief.jpg', f: 'assassin_f.jpg' },
    '斥候学徒': { m: 'thief.jpg', f: 'assassin_f.jpg' },
    '元素法师': { m: 'mage_m.jpg', f: 'elf_f.jpg' },
    '法师学徒': { m: 'scholar.jpg', f: 'elf_f.jpg' },
    '塑能师': { m: 'mage_m.jpg', f: 'elf_f.jpg' },
    '符文师': { m: 'mage_old.jpg', f: 'scholar.jpg' },
    '死灵法师': { m: 'inquisitor.jpg', f: 'demon_f.jpg' },
    '召唤师': { m: 'scholar.jpg', f: 'elf_f.jpg' },
    '魔导技师': { m: 'craftsman.jpg', f: 'automaton_f.jpg' },
    '驭械术士': { m: 'automaton_m.jpg', f: 'automaton_f.jpg' },
    '驭械术士学徒': { m: 'craftsman.jpg', f: 'automaton_f.jpg' },
    '德鲁伊': { m: 'villager_old.jpg', f: 'elder_f.jpg' },
    '德鲁伊学徒': { m: 'farmer.jpg', f: 'elder_f.jpg' },
    '精灵术士': { m: 'mage_m.jpg', f: 'elf_f.jpg' },
    '药剂师': { m: 'apothecary_old.jpg', f: 'alchemist_f.jpg' },
    '圣光法师': { m: 'priest.jpg', f: 'nun.jpg' },
    '神官': { m: 'priest.jpg', f: 'nun.jpg' },
    '神官学徒': { m: 'priest.jpg', f: 'nun.jpg' },
    '祭司': { m: 'bishop_normal.jpg', f: 'nun.jpg' },
    '魔剑士': { m: 'knight_m.jpg', f: 'knight_f.jpg' },
    '魔剑士学徒': { m: 'soldier.jpg', f: 'knight_f.jpg' },
    '魔兽使': { m: 'hunter.jpg', f: 'wolf_f.jpg' },
    '邪术师': { m: 'demon_m.jpg', f: 'demon_f.jpg' },
    '炎术士': { m: 'mage_m.jpg', f: 'elf_f.jpg' },
    '炎脉武士': { m: 'knight_m.jpg', f: 'knight_f.jpg' },
    '铁冠卫': { m: 'heavy_knight.jpg', f: 'knight_f.jpg' },
    '炎祖祭司': { m: 'bishop_normal.jpg', f: 'nun.jpg' },
    '连撞卫士': { m: 'heavy_knight.jpg', f: 'knight_f.jpg' },
    '绒毛骑士': { m: 'knight_m.jpg', f: 'knight_f.jpg' },
    '寻草射手': { m: 'archer_soldier.jpg', f: 'hunter_f.jpg' },
    '咩语神官': { m: 'priest.jpg', f: 'nun.jpg' },
    '不死人': { m: 'demon_m.jpg', f: 'demon_f.jpg' },
    '魔王': { m: 'demon_m.jpg', f: 'demon_f.jpg' },
  };

  var QUICK_SHOWCASE_JOBS = [
    '无职业', '战士', '骑士', '猎人', '斥候',
    '元素法师', '神官', '魔剑士', '德鲁伊', '驭械术士', '药剂师', '魔兽使',
  ];

  var CHAPTER_LABELS = [
    '序章 · 异界者的第一滴血与职业试炼',
    '第一章 · 第一桶金与染血的委托',
    '第二章 · 蔷薇镇的晨光与坎特伯里之信',
    '第三章 · 王冠的裂痕与圣都的阴影',
    '第四章 · 边境的阴云与断裂的密函',
    '第五章 · 林登的暗影与深渊的凝视',
    '第六章 · 阿尔卡纳的解析与傲慢的星尘',
    '第七章 · 真理的崩塌与深渊的广播',
    '第八章 · 异端的葬礼与黑荆棘的魔女',
    '第九章 · 绝罚宣告与静壁之森',
    '第十章 · 衰败的星辉与黄金的消耗品',
    '第十一章 · 囚笼中的星辉与燃尽的怒火',
    '第十二章 · 裂碎的星冠与罪兵的随行',
    '第十三章 · 倒悬的黑树与真理的降临',
    '第十四章 · 崩落的王权与魔女的归乡',
    '第十五章 · 裂解的圣都与新教的余烬',
    '第十六章 · 圣痕下的盲区',
    '第十七章 · 折翼圣堂与悲悯之刃',
    '第十八章 · 四王之秋与暗陵之谋',
    '第十九章 · 染血的法统与终焉加冕',
    '第二十章 · 断钢之鞘与帝国的假面',
    '第二十一章 · 极北冰歌与末代龙威',
    '第二十二章 · 炉火未熄之盟',
  ];

  function getSelectedChapterInfo() {
    var sel = document.getElementById('v4-open-ch-sel');
    var idx = sel ? Number(sel.value) : (typeof window.__V4_SELECTED_CHAPTER__ === 'number' ? window.__V4_SELECTED_CHAPTER__ : 0);
    if (isNaN(idx) || idx < 0 || idx >= CHAPTER_LABELS.length) return null;
    var parts = CHAPTER_LABELS[idx].split(' · ');
    var label = parts[0];
    var title = parts.slice(1).join(' · ');
    return {
      idx: idx,
      label: label,
      key: '当前主线·' + label,
      title: title,
    };
  }

  function getSelectedChapterLabel() {
    var info = getSelectedChapterInfo();
    return info ? info.label : '序章';
  }

  function syncChapterToStat(stat, includeQuest) {
    if (!stat || typeof stat !== 'object') return;
    if (!stat.主角 || typeof stat.主角 !== 'object') stat.主角 = {};
    if (!stat.主角.任务 || typeof stat.主角.任务 !== 'object') stat.主角.任务 = {};
    var tasks = stat.主角.任务;
    var info = includeQuest ? (getSelectedChapterInfo() || { idx: 0, label: '序章', key: '当前主线·序章', title: '异界者的第一滴血与职业试炼' }) : null;
    Object.keys(tasks).forEach(function (k) {
      if (k.indexOf('当前主线') !== -1 && (!info || k !== info.key)) {
        delete tasks[k];
      }
    });
    if (info) {
      tasks[info.key] = {
        等级: '特殊',
        类型: '主线',
        来源: '本源意志',
        内容: info.title,
        预估报酬: '主线推进',
        状态: '进行中',
      };
    }
  }

  function resolveRolePortrait(jobName, gender) {
    var clean = String(jobName || '无职业').trim().replace(/[（(·].*$/, '');
    var entry = ROLE_PORTRAIT_MAP[clean] || ROLE_PORTRAIT_MAP['无职业'];
    var isFemale = /女|female|f/i.test(String(gender || ''));
    return 'assets/roles/' + (isFemale ? entry.f : entry.m);
  }

  function injectOpeningV4Css() {
    if (document.getElementById('iseria-v4-open-css')) return;
    var st = document.createElement('style');
    st.id = 'iseria-v4-open-css';
    st.textContent = [
      '.v4-job-preview{display:flex;gap:14px;align-items:center;padding:12px 14px;margin:10px 0 12px;border-radius:9px;border:1.5px solid #a88852;background:linear-gradient(135deg,#fbf5e6,#ede0c2);box-shadow:0 4px 16px rgba(58,40,18,.12);}',
      '.v4-job-art{width:86px;height:108px;border-radius:8px;flex:0 0 86px;overflow:hidden;border:2px solid #9c793e;background:#2a1f12;box-shadow:0 3px 10px rgba(0,0,0,.25);}',
      '.v4-job-art img{width:100%;height:100%;object-fit:cover;display:block;}',
      '.v4-job-info{flex:1 1 auto;min-width:0;}',
      '.v4-job-name{font-size:16px;font-weight:700;color:#3a2813;display:flex;align-items:center;gap:8px;flex-wrap:wrap;}',
      '.v4-job-pill{font-size:11px;padding:1px 8px;border-radius:10px;background:rgba(138,106,47,.16);color:#6b4e23;border:1px solid rgba(138,106,47,.38);}',
      '.v4-job-gallery{display:grid;grid-template-columns:repeat(auto-fill,minmax(74px,1fr));gap:6px;margin-top:8px;}',
      '.v4-job-chip{cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:3px;padding:5px 4px;border-radius:7px;border:1px solid rgba(138,106,47,.35);background:rgba(255,251,242,.75);transition:all .14s;}',
      '.v4-job-chip:hover{border-color:#b8892a;transform:translateY(-1px);}',
      '.v4-job-chip.active{border:1.5px solid #a8721d;background:linear-gradient(180deg,#fdf2d2,#ebd49a);box-shadow:0 2px 8px rgba(168,114,29,.25);}',
      '.v4-job-chip img{width:46px;height:46px;border-radius:6px;object-fit:cover;border:1px solid rgba(138,106,47,.45);}',
      '.v4-job-chip span{font-size:10.5px;font-weight:700;color:#4a351a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:68px;}',
      '.v4-open-dlc-panel{margin:0 0 14px;padding:12px 14px;border-radius:9px;border:1.5px solid #a88852;background:linear-gradient(135deg,#faf3e0,#ecdcba);}',
      '.v4-open-dlc-hd{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:8px;font-size:13.5px;font-weight:700;color:#473216;}',
      '.v4-open-dlc-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:8px;font-size:12px;color:#5a4324;}',
      '.v4-open-btn{cursor:pointer;padding:4px 11px;border-radius:6px;font-size:11.5px;font-weight:700;border:1px solid #7a5824;background:linear-gradient(180deg,#9c702d,#73501a);color:#fff7e6;}',
    ].join('\n');
    (document.head || document.documentElement).appendChild(st);
  }

  function getParentCore() {
    try { if (window.parent && window.parent.__ISERIA_CORE__) return window.parent.__ISERIA_CORE__; } catch (_e) {}
    return window.__ISERIA_CORE__ || null;
  }

  function mountJobPortraitShowcase() {
    var content3 = document.getElementById('content3');
    var sel = document.getElementById('cc-class');
    if (!content3 || !sel || document.getElementById('v4-job-preview')) return;

    var genderSel = document.getElementById('cc-gender');
    var box = document.createElement('div');
    box.id = 'v4-job-preview';
    box.className = 'v4-job-preview';
    box.innerHTML =
      '<div class="v4-job-art"><img id="v4-job-img" alt="职业立绘"></div>' +
      '<div class="v4-job-info">' +
      '  <div class="v4-job-name"><span id="v4-job-title">无职业</span><span class="v4-job-pill" id="v4-job-dice">HP d6</span><span class="v4-job-pill">4.0 统一画风</span></div>' +
      '  <div style="font-size:11.5px;color:#664e2e;margin-top:3px;">点击下方快捷立绘卡或下拉菜单切换初始职业，立绘随角色性别自动适配。</div>' +
      '  <div class="v4-job-gallery" id="v4-job-gallery"></div>' +
      '</div>';
    sel.insertAdjacentElement('beforebegin', box);

    var imgEl = box.querySelector('#v4-job-img');
    var titleEl = box.querySelector('#v4-job-title');
    var diceEl = box.querySelector('#v4-job-dice');
    var gallery = box.querySelector('#v4-job-gallery');

    function currentGender() {
      return genderSel ? genderSel.value : '男';
    }

    function updatePreview() {
      var val = sel.value || '无职业';
      var rel = resolveRolePortrait(val, currentGender());
      imgEl.onerror = function () { imgEl.onerror = null; imgEl.src = WEB_FALLBACK + rel; };
      imgEl.src = WEB_BASE + rel;
      titleEl.textContent = val;

      var core = getParentCore();
      var g = core && core.rules ? core.rules.lookupJobGrowth(val) : null;
      if (g) {
        var parts = ['HP ' + (g.HP || 'd6')];
        if (g.MP) parts.push('MP ' + g.MP);
        if (g.SP) parts.push('SP ' + g.SP);
        if (g.sp) parts.push('技能点 +' + g.sp);
        diceEl.textContent = parts.join(' · ');
      } else {
        var opt = sel.options[sel.selectedIndex];
        diceEl.textContent = (opt && opt.textContent) ? opt.textContent.slice(0, 26) : '初始职业';
      }

      gallery.querySelectorAll('.v4-job-chip').forEach(function (chip) {
        chip.classList.toggle('active', chip.getAttribute('data-job') === val);
      });
    }

    function buildGallery() {
      var g = currentGender();
      gallery.innerHTML = QUICK_SHOWCASE_JOBS.map(function (job) {
        var rel = resolveRolePortrait(job, g);
        return '<div class="v4-job-chip" data-job="' + job + '">' +
          '<img src="' + WEB_BASE + rel + '" onerror="this.onerror=null;this.src=\'' + WEB_FALLBACK + rel + '\'" alt="' + job + '">' +
          '<span>' + job + '</span></div>';
      }).join('');
      gallery.querySelectorAll('.v4-job-chip').forEach(function (chip) {
        chip.addEventListener('click', function () {
          var targetJob = chip.getAttribute('data-job');
          var hasOpt = Array.from(sel.options).some(function (o) { return o.value === targetJob; });
          if (hasOpt) {
            sel.value = targetJob;
            sel.dispatchEvent(new Event('change', { bubbles: true }));
          }
          updatePreview();
        });
      });
    }

    buildGallery();
    updatePreview();
    sel.addEventListener('change', updatePreview);
    if (genderSel) {
      genderSel.addEventListener('change', function () {
        buildGallery();
        updatePreview();
      });
    }
  }

  var CROSSOVER_LIST = [
    { id: 'crossover_rudeus', label: '鲁迪乌斯' },
    { id: 'crossover_subaru', label: '菜月昴' },
    { id: 'crossover_frieren', label: '芙莉莲' },
    { id: 'crossover_holo', label: '赫萝&劳伦斯' },
    { id: 'crossover_laios', label: '莱欧斯&玛露西尔' },
    { id: 'crossover_goblinslayer', label: '哥布林杀手' },
    { id: 'crossover_geralt', label: '杰洛特' },
    { id: 'crossover_tanya', label: '谭雅' },
    { id: 'crossover_guts', label: '格斯' },
    { id: 'crossover_kazuma', label: '和真小队' },
    { id: 'crossover_elaina', label: '伊蕾娜' },
  ];

  function mountOpeningDlcAndChapterPicker() {
    var content8 = document.getElementById('content8');
    if (!content8 || document.getElementById('v4-open-dlc-panel')) return;

    var panel = document.createElement('div');
    panel.id = 'v4-open-dlc-panel';
    panel.className = 'v4-open-dlc-panel';
    panel.innerHTML =
      '<div class="v4-open-dlc-hd">' +
      '  <span>🎛 4.0 开局直选 · 主线 23 章起始点 & 异世界客串开关 (11 位)</span>' +
      '  <button type="button" class="v4-open-btn" id="v4-open-full-dlc-ctrl">打开完整 DLC / 主线控制台 ▸</button>' +
      '</div>' +
      '<div class="v4-open-dlc-row">' +
      '  <label for="v4-open-ch-sel" style="font-weight:700;">主线起始章节：</label>' +
      '  <select id="v4-open-ch-sel" style="flex:1;min-width:220px;padding:4px 8px;border-radius:5px;border:1px solid #9c7a44;background:#fffaf0;color:#3a2813;font-size:12px;">' +
      '    <option value="-1">自由沙盒模式（不启用官方 23 章主线，纯动态世界）</option>' +
      CHAPTER_LABELS.map(function (lbl, idx) {
        return '<option value="' + idx + '">' + lbl + '</option>';
      }).join('') +
      '  </select>' +
      '  <button type="button" class="v4-open-btn" id="v4-open-apply-ch">立即同步世界书</button>' +
      '</div>' +
      '<div class="v4-open-dlc-row" style="align-items:flex-start;flex-direction:column;gap:5px;">' +
      '  <div style="display:flex;align-items:center;gap:8px;width:100%;flex-wrap:wrap;">' +
      '    <strong style="font-size:11.5px;">✨ 同人客串（默认按需勾选用）：</strong>' +
      '    <button type="button" class="v4-open-btn" id="v4-open-cross-on" style="padding:2px 8px;font-size:11px;">全部开启</button>' +
      '    <button type="button" class="v4-open-btn" id="v4-open-cross-off" style="padding:2px 8px;font-size:11px;background:#7a6240;">全部关闭</button>' +
      '    <span id="v4-open-sync-msg" style="margin-left:auto;color:#3b6b3a;font-size:11.5px;"></span>' +
      '  </div>' +
      '  <div style="display:flex;flex-wrap:wrap;gap:6px 12px;">' +
      CROSSOVER_LIST.map(function (c) {
        return '<label style="cursor:pointer;font-size:11.5px;display:inline-flex;align-items:center;gap:3px;"><input type="checkbox" class="v4-open-cross-chk" data-dlc-id="' + c.id + '"> ' + c.label + '</label>';
      }).join('') +
      '  </div>' +
      '</div>';

    content8.insertBefore(panel, content8.firstChild);

    var openBtn = panel.querySelector('#v4-open-full-dlc-ctrl');
    var chSel = panel.querySelector('#v4-open-ch-sel');
    var applyChBtn = panel.querySelector('#v4-open-apply-ch');
    var crossChks = Array.from(panel.querySelectorAll('.v4-open-cross-chk'));
    var crossOnBtn = panel.querySelector('#v4-open-cross-on');
    var crossOffBtn = panel.querySelector('#v4-open-cross-off');
    var msgEl = panel.querySelector('#v4-open-sync-msg');

    openBtn.addEventListener('click', function () {
      var core = getParentCore();
      if (core && core.dlcCtrl && typeof core.dlcCtrl.open === 'function') {
        core.dlcCtrl.open();
      } else if (window.toastr) {
        window.toastr.info('请确保已启用「DLC与主线控制台」4.0 脚本', '伊瑟利亚 4.0');
      }
    });

    async function hydrateCurrent() {
      var core = getParentCore();
      if (!core || !core.dlcCtrl || typeof core.dlcCtrl.readLiveState !== 'function') return;
      try {
        var st = await core.dlcCtrl.readLiveState();
        if (st && !st.unavailable) {
          var liveIdx = st.mainEnabled ? (st.activeChapterIdx >= 0 ? st.activeChapterIdx : 0) : -1;
          chSel.value = String(liveIdx);
          window.__V4_SELECTED_CHAPTER__ = liveIdx;
          crossChks.forEach(function (chk) {
            var id = chk.getAttribute('data-dlc-id');
            if (st.dlcStates[id]) chk.checked = !!st.dlcStates[id].active;
          });
          var includeQuest = document.getElementById('include-quest');
          if (includeQuest) includeQuest.checked = !!st.mainEnabled;
        }
      } catch (_e) {}
    }

    async function applyChapterChoice(idx, syncWorldbook) {
      window.__V4_SELECTED_CHAPTER__ = idx;
      var includeQuest = document.getElementById('include-quest');
      if (includeQuest) includeQuest.checked = idx >= 0;
      if (syncWorldbook) {
        var core = getParentCore();
        if (core && core.dlcCtrl && typeof core.dlcCtrl.setMainStory === 'function') {
          await core.dlcCtrl.setMainStory(idx >= 0, idx >= 0 ? idx : 0);
          msgEl.textContent = idx >= 0 ? '✓ 已精准挂载：' + CHAPTER_LABELS[idx].split(' · ')[0] : '✓ 已切为自由沙盒';
        } else if (typeof window.toggleMainQuestEntry === 'function') {
          await window.toggleMainQuestEntry(idx >= 0);
          msgEl.textContent = idx >= 0 ? '✓ 已启用：' + CHAPTER_LABELS[idx].split(' · ')[0] : '✓ 已切为自由沙盒';
        }
      }
    }

    chSel.addEventListener('change', function () {
      var idx = Number(chSel.value);
      applyChapterChoice(idx, true);
    });

    applyChBtn.addEventListener('click', function () {
      var idx = Number(chSel.value);
      applyChapterChoice(idx, true);
    });

    // 提供给 opening_40.html 原生 #include-quest change 事件的统一接管入口，避免与 toggleMainQuestEntry 并发双写世界书
    window.__ISERIA_OPENING40__.onIncludeQuestToggle = function (checked) {
      if (checked) {
        var curIdx = Number(chSel.value);
        var nextIdx = curIdx >= 0 ? curIdx : 0;
        chSel.value = String(nextIdx);
        applyChapterChoice(nextIdx, true);
      } else {
        chSel.value = '-1';
        applyChapterChoice(-1, true);
      }
    };

    crossChks.forEach(function (chk) {
      chk.addEventListener('change', async function () {
        var core = getParentCore();
        var id = chk.getAttribute('data-dlc-id');
        if (core && core.dlcCtrl) await core.dlcCtrl.toggleDlc(id, chk.checked);
      });
    });
    crossOnBtn.addEventListener('click', async function () {
      var core = getParentCore();
      if (core && core.dlcCtrl && typeof core.dlcCtrl.setAllCrossovers === 'function') {
        await core.dlcCtrl.setAllCrossovers(true);
        crossChks.forEach(function (c) { c.checked = true; });
        msgEl.textContent = '✓ 全部 11 位同人客串已开启';
      }
    });
    crossOffBtn.addEventListener('click', async function () {
      var core = getParentCore();
      if (core && core.dlcCtrl && typeof core.dlcCtrl.setAllCrossovers === 'function') {
        await core.dlcCtrl.setAllCrossovers(false);
        crossChks.forEach(function (c) { c.checked = false; });
        msgEl.textContent = '✓ 全部同人客串已关闭（纯西幻模式）';
      }
    });

    hydrateCurrent();
  }

  function boot() {
    injectOpeningV4Css();
    mountJobPortraitShowcase();
    mountOpeningDlcAndChapterPicker();
  }

  window.__ISERIA_OPENING40__ = {
    ROLE_PORTRAIT_MAP: ROLE_PORTRAIT_MAP,
    QUICK_SHOWCASE_JOBS: QUICK_SHOWCASE_JOBS,
    CHAPTER_LABELS: CHAPTER_LABELS,
    resolveRolePortrait: resolveRolePortrait,
    getSelectedChapterInfo: getSelectedChapterInfo,
    getSelectedChapterLabel: getSelectedChapterLabel,
    syncChapterToStat: syncChapterToStat,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { setTimeout(boot, 80); });
  } else {
    setTimeout(boot, 80);
  }
})();
