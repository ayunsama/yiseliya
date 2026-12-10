// Iseria v2.2 Balanced All-Star Round-Robin League — Nerfed Lv.8 Cleric Aura (Active 2-turn buff, no free 4-stack)
function roll(sides) {
  return Math.floor(Math.random() * sides) + 1;
}
function rollAdv() {
  return Math.max(roll(20), roll(20));
}
function rollDice(n, sides, flat = 0) {
  let total = flat;
  for (let i = 0; i < n; i++) total += roll(sides);
  return total;
}

function makeTeam(key) {
  if (key === 'G1_TRIDENT') {
    return {
      name: '【吉米妮①】v2 拂晓三叉戟',
      units: () => [
        { id: 'louise', name: '露易丝', team: key, isMelee: true, tierBonus: 2, mult: 1.5, hp: 128, maxHp: 128, sp: 72, ac: 18, initMod: 7, hitMod: 10, dexSave: 5, intSave: 5, wisSave: 2, alive: true },
        { id: 'dugen', name: '杜根', team: key, isMelee: true, isTank: true, tierBonus: 2, mult: 1.5, hp: 148, maxHp: 148, sp: 72, ac: 20, initMod: 2, hitMod: 7, dexSave: 0, intSave: 0, wisSave: 2, alive: true },
        { id: 'ryan', name: '莱恩', team: key, isMelee: false, tierBonus: 2, mult: 1.5, hp: 78, maxHp: 78, sp: 58, ac: 15, initMod: 8, hitMod: 11, dexSave: 6, intSave: 1, wisSave: 4, alive: true },
      ],
    };
  }
  if (key === 'G2_IRONCAGE') {
    return {
      name: '【吉米妮②】v2 星辉铁笼',
      units: () => [
        { id: 'glenn', name: '骑士·格伦', team: key, isMelee: true, isTank: true, tierBonus: 2, mult: 1.5, hp: 145, maxHp: 145, sp: 60, ac: 18, initMod: 2, hitMod: 6, dexSave: 0, intSave: -1, wisSave: 2, alive: true },
        { id: 'freya', name: '塑能·芙蕾雅', team: key, isMelee: false, tierBonus: 3, mult: 1.8, hp: 160, maxHp: 160, mp: 165, ac: 14, initMod: 5, hitMod: 9, dexSave: 2, intSave: 6, wisSave: 1, spellDc: 19, ultUsed: false, alive: true },
      ],
    };
  }
  if (key === 'G3_BLADES') {
    return {
      name: '【吉米妮③】v2 苍白双刃',
      units: () => [
        { id: 'selina', name: '剑圣·赛琳娜', team: key, isMelee: true, tierBonus: 3, mult: 1.8, hp: 185, maxHp: 185, sp: 85, ac: 18, initMod: 14, hitMod: 11, dexSave: 6, intSave: -1, wisSave: 2, firstRoundAdv: true, passiveUnbreakUsed: false, alive: true },
        { id: 'kane', name: '猎手·凯恩', team: key, isMelee: true, tierBonus: 2, mult: 1.5, hp: 105, maxHp: 105, sp: 60, ac: 16, initMod: 7, hitMod: 8, dexSave: 5, intSave: 0, wisSave: 2, alive: true },
      ],
    };
  }
  if (key === 'U1_SUMMON') {
    return {
      name: '【主人①】v2.1 磐石召唤团',
      units: () => [
        { id: 'sum_ctrl', owner: null, name: '史诗召唤师(控)', team: key, isSummoner: true, petId: 'pet_tank', tierBonus: 3, mult: 1.8, hp: 135, maxHp: 135, mp: 130, ac: 14, initMod: 5, hitMod: 6, dexSave: 2, intSave: 3, wisSave: 2, ultUsed: false, alive: true },
        { id: 'sum_b', owner: null, name: '精英召唤师(战)', team: key, isSummoner: true, petId: 'pet_melee', tierBonus: 2, mult: 1.5, hp: 66, maxHp: 66, mp: 70, ac: 13, initMod: 4, hitMod: 5, dexSave: 2, intSave: 2, wisSave: 2, alive: true },
        { id: 'sum_c', owner: null, name: '精英召唤师(射)', team: key, isSummoner: true, petId: 'pet_range', tierBonus: 2, mult: 1.5, hp: 66, maxHp: 66, mp: 70, ac: 13, initMod: 4, hitMod: 5, dexSave: 2, intSave: 2, wisSave: 2, alive: true },
        { id: 'sum_d', owner: null, name: '普通学徒(奶)', team: key, isSummoner: true, petId: 'pet_heal', tierBonus: 0, mult: 1.0, hp: 42, maxHp: 42, mp: 45, ac: 12, initMod: 2, hitMod: 3, dexSave: 2, intSave: 2, wisSave: 2, alive: true },
        { id: 'pet_tank', owner: 'sum_ctrl', name: '史诗·磐石巨灵', team: key, isSummon: true, isMelee: true, isTank: true, tierBonus: 3, mult: 1.8, hp: 175, maxHp: 175, ac: 18, initMod: 3, hitMod: 8, dexSave: 0, intSave: -2, wisSave: 1, shield: 15, alive: true },
        { id: 'pet_melee', owner: 'sum_b', name: '精英·赤焰战傀', team: key, isSummon: true, isMelee: true, tierBonus: 2, mult: 1.5, hp: 75, maxHp: 75, ac: 15, initMod: 5, hitMod: 7, dexSave: 3, intSave: -2, wisSave: 1, alive: true },
        { id: 'pet_range', owner: 'sum_c', name: '精英·疾风灵隼', team: key, isSummon: true, isMelee: false, tierBonus: 2, mult: 1.5, hp: 60, maxHp: 60, ac: 15, initMod: 7, hitMod: 7, dexSave: 4, intSave: -2, wisSave: 2, alive: true },
        { id: 'pet_heal', owner: 'sum_d', name: '普通·翡翠灵花', team: key, isSummon: true, isMelee: false, tierBonus: 0, mult: 1.0, hp: 45, maxHp: 45, ac: 13, initMod: 3, hitMod: 3, dexSave: 2, intSave: 0, wisSave: 2, alive: true },
      ],
    };
  }
  if (key === 'U2_BURST') {
    return {
      name: '【主人②】雷影绝杀突击队',
      units: () => [
        { id: 'owl', name: '影闪·夜枭', team: key, isMelee: true, tierBonus: 3, mult: 1.8, hp: 142, maxHp: 142, sp: 80, ac: 17, initMod: 13, hitMod: 9, dexSave: 5, intSave: 0, wisSave: 1, firstRoundAdv: true, ultUsed: false, alive: true },
        { id: 'storm', name: '雷霆·苍岚', team: key, isMelee: true, tierBonus: 3, mult: 1.8, hp: 150, maxHp: 150, mp: 90, sp: 70, ac: 17, initMod: 7, hitMod: 8, dexSave: 4, intSave: 3, wisSave: -1, spellDc: 16, ultUsed: false, alive: true },
      ],
    };
  }
  if (key === 'U3_HYDRASUP') {
    return {
      name: '【主人③】v2.2 霜龙圣歌',
      units: () => [
        { id: 'hydra_v2', name: '霜血九头蛇(v2)', team: key, isMelee: true, tierBonus: 3, mult: 1.8, hp: 265, maxHp: 265, ac: 20, initMod: 4, hitMod: 10, dexSave: 2, conSave: 7, intSave: -2, wisSave: 2, tookFireOrHoly: false, defBuffRounds: 0, atkBuffRounds: 0, alive: true },
        { id: 'cleric_v2', name: '光环祭司·维尔(v2.2)', team: key, isMelee: false, tierBonus: 2, mult: 1.5, hp: 76, maxHp: 76, mp: 85, ac: 14, initMod: 4, hitMod: 5, dexSave: 2, conSave: 2, intSave: 1, wisSave: 2, defBuffUses: 2, alive: true },
      ],
    };
  }
}

function runBout(keyA, keyB) {
  const sA = { key: keyA, units: makeTeam(keyA).units(), guardUltRounds: 0 };
  const sB = { key: keyB, units: makeTeam(keyB).units(), guardUltRounds: 0 };
  const all = [...sA.units, ...sB.units];
  for (const u of all) {
    u.init = roll(20) + u.initMod;
    u.stunned = 0; u.armorPenalty = 0; u.bleed = 0; u.coveredThisRound = false;
  }
  all.sort((a, b) => b.init - a.init);

  const sideOf = (u) => (u.team === keyA ? sA : sB);
  const alliesOf = (u) => sideOf(u).units.filter(x => x.alive && x.hp > 0);
  const enemiesOf = (u) => (u.team === keyA ? sB : sA).units.filter(x => x.alive && x.hp > 0);

  function getEffAc(u, attackersCount = 1) {
    let ac = u.ac - (u.armorPenalty || 0);
    if (u.id === 'glenn') ac = (u.hp > u.maxHp * 0.5 ? 20 : 18) - (u.armorPenalty || 0);
    if (u.id === 'pet_tank' && sideOf(u).guardUltRounds > 0) ac += 3;
    if (u.id === 'hydra_v2' && u.defBuffRounds > 0) ac += 3;
    if (attackersCount >= 2) ac -= Math.min(4, (attackersCount - 1) * 2);
    return Math.max(8, ac);
  }

  function killUnit(u) {
    u.hp = 0; u.alive = false;
    if (u.isSummoner && u.petId) {
      const pet = sideOf(u).units.find(x => x.id === u.petId);
      if (pet) { pet.hp = 0; pet.alive = false; }
    }
  }

  function applyDmg(target, rawDmg, opts = {}) {
    if (!target || !target.alive) return;
    let dmg = rawDmg;
    const tSide = sideOf(target);
    const allies = alliesOf(target);

    if (!opts.isAoE && !opts.bypassGuard) {
      if (target.id === 'freya') {
        const glenn = allies.find(x => x.id === 'glenn' && !x.coveredThisRound);
        if (glenn) { glenn.coveredThisRound = true; target = glenn; }
      } else if (target.id === 'ryan') {
        const dugen = allies.find(x => x.id === 'dugen' && x.sp >= 3);
        if (dugen) { dugen.sp -= 3; dmg = Math.floor(dmg / 2); target = dugen; }
      }
    }

    if (target.id === 'cleric_v2') {
      const hydra = tSide.units.find(x => x.id === 'hydra_v2' && x.alive);
      if (hydra) {
        const split = Math.floor(dmg / 2);
        dmg -= split;
        if (opts.isFireOrHoly) hydra.tookFireOrHoly = true;
        hydra.hp = Math.max(0, hydra.hp - split);
        if (hydra.hp === 0) killUnit(hydra);
      }
    }

    const tank = allies.find(x => x.id === 'pet_tank' && x.alive);
    if (target.isSummoner && target.id !== 'pet_tank' && tank) {
      if (tSide.guardUltRounds > 0) {
        if (!opts.isAoE && !opts.bypassGuard) {
          target = tank;
        } else if (opts.isAoE) {
          const share = Math.floor(dmg * 0.5);
          dmg -= share;
          let td = share;
          if (tank.shield > 0) { const ab = Math.min(tank.shield, td); tank.shield -= ab; td -= ab; }
          tank.hp = Math.max(0, tank.hp - td);
          if (tank.hp === 0) killUnit(tank);
        }
      } else if (!opts.isAoE && !opts.bypassGuard) {
        target = tank;
      }
    }

    if (target.isSummoner && target.petId) {
      const pet = tSide.units.find(x => x.id === target.petId && x.alive);
      if (pet) {
        const split = Math.floor(dmg / 2);
        dmg -= split;
        let pd = split;
        if (pet.shield > 0) { const ab = Math.min(pet.shield, pd); pet.shield -= ab; pd -= ab; }
        pet.hp = Math.max(0, pet.hp - pd);
        if (pet.hp === 0) killUnit(pet);
      }
    }

    if (target.shield > 0) {
      const ab = Math.min(target.shield, dmg);
      target.shield -= ab;
      dmg -= ab;
    }

    if (target.id === 'selina' && !target.passiveUnbreakUsed && target.hp - dmg <= 0 && dmg < target.maxHp) {
      target.passiveUnbreakUsed = true;
      target.hp = 1;
      return;
    }

    if (target.id === 'hydra_v2' && opts.isFireOrHoly) target.tookFireOrHoly = true;
    target.hp = Math.max(0, target.hp - dmg);
    if (target.hp === 0) killUnit(target);
  }

  function applyAoEDmg(targets, mainTarget, fullDmg, saveStat, dc, isFireOrHoly = false) {
    for (const t of targets) {
      if (!t.alive) continue;
      let d = t === mainTarget ? fullDmg : Math.floor(fullDmg * 0.5);
      if (saveStat && dc) {
        const cl = alliesOf(t).find(x => x.id === 'cleric_v2' && x.alive);
        const auraSave = cl ? 1 : 0;
        const sv = roll(20) + (t[saveStat] || 0) + t.tierBonus + auraSave;
        if (sv >= dc) d = Math.floor(d * 0.5);
      }
      applyDmg(t, d, { isAoE: true, isFireOrHoly });
    }
  }

  let round = 0;
  while (sA.units.some(x => x.alive) && sB.units.some(x => x.alive) && round < 35) {
    round++;
    for (const s of [sA, sB]) {
      if (s.guardUltRounds > 0) s.guardUltRounds--;
      for (const u of s.units) {
        if (!u.alive) continue;
        u.coveredThisRound = false;
        if (u.id === 'hydra_v2') {
          u.tookFireOrHoly = false;
          if (u.defBuffRounds > 0) u.defBuffRounds--;
          if (u.atkBuffRounds > 0) u.atkBuffRounds--;
        }
        if (u.bleed > 0) {
          applyDmg(u, rollDice(2, 6, 0), { isAoE: true });
          u.bleed--;
        }
      }
    }

    for (const actor of all) {
      if (!actor.alive || actor.hp <= 0) continue;
      const enemies = enemiesOf(actor);
      const allies = alliesOf(actor);
      if (!enemies.length) break;
      if (actor.stunned > 0) { actor.stunned--; continue; }

      const meleeCount = allies.filter(x => x.isMelee).length;
      const flankHitBonus = meleeCount >= 2 ? Math.min(2, meleeCount - 1) : 0;
      const enemyCleric = enemies.find(x => x.id === 'cleric_v2' && x.alive);

      const pickTarget = (preferWeak = true) => {
        return enemies.slice().sort((a, b) => {
          if (preferWeak) {
            const sa = (a.id === 'freya' || a.id === 'ryan' || a.id === 'pet_heal' || a.id === 'sum_d' || a.id === 'storm' || a.id === 'cleric_v2' ? -60 : 0) + a.hp * 0.4 + a.ac * 1.5;
            const sb = (b.id === 'freya' || b.id === 'ryan' || b.id === 'pet_heal' || b.id === 'sum_d' || b.id === 'storm' || b.id === 'cleric_v2' ? -60 : 0) + b.hp * 0.4 + b.ac * 1.5;
            return sa - sb;
          }
          return a.hp - b.hp;
        })[0];
      };

      // --- U3_HYDRASUP v2.2 Balanced Cleric ---
      if (actor.id === 'hydra_v2') {
        const hasAtkBuff = actor.atkBuffRounds > 0;
        const extraDice = hasAtkBuff ? rollDice(2, 6, 0) : 0;
        const extraHit = hasAtkBuff ? 1 : 0;
        if (round % 2 === 1) {
          const mainT = pickTarget(true);
          const full = Math.round((rollDice(4, 8, 0) + extraDice) * actor.mult);
          applyAoEDmg(enemies, mainT, full, 'dexSave', 17, false);
        } else {
          const t = pickTarget(true);
          const d20 = roll(20);
          if (d20 === 20 || (d20 !== 1 && d20 + actor.hitMod + extraHit >= getEffAc(t, meleeCount))) {
            applyDmg(t, Math.round((rollDice(3, 8, 6) + extraDice) * actor.mult * (d20 === 20 ? 1.5 : 1)));
          }
        }
      } else if (actor.id === 'cleric_v2') {
        const hydra = allies.find(x => x.id === 'hydra_v2' && x.alive);
        // 1) 解控与急救大奶 (MP10, 3d6+4 x 1.5)
        if (hydra && hydra.stunned > 0 && actor.mp >= 10) {
          actor.mp -= 10;
          hydra.stunned = 0;
          const heal = Math.round(rollDice(3, 6, 4) * actor.mult);
          hydra.hp = Math.min(hydra.maxHp, hydra.hp + heal);
        } else if (hydra && hydra.hp < hydra.maxHp * 0.72 && actor.mp >= 10) {
          actor.mp -= 10;
          const heal = Math.round(rollDice(3, 6, 4) * actor.mult);
          hydra.hp = Math.min(hydra.maxHp, hydra.hp + heal);
        } else if (actor.hp < actor.maxHp * 0.55 && actor.mp >= 10) {
          actor.mp -= 10;
          const heal = Math.round(rollDice(3, 6, 4) * actor.mult);
          actor.hp = Math.min(actor.maxHp, actor.hp + heal);
        } else if (hydra && hydra.defBuffRounds === 0 && actor.defBuffUses > 0 && actor.mp >= 8) {
          actor.defBuffUses--; actor.mp -= 8;
          hydra.defBuffRounds = 3;
        } else if (hydra && hydra.atkBuffRounds === 0 && actor.mp >= 6) {
          // 主动施放【狂龙战歌】: 耗MP6 占1回合, 维持2轮(九头蛇命中+1 / 伤+2d6)
          actor.mp -= 6;
          hydra.atkBuffRounds = 2;
        } else {
          const t = pickTarget(true);
          const d20 = roll(20);
          if (d20 === 20 || (d20 !== 1 && d20 + actor.hitMod >= getEffAc(t, meleeCount))) {
            applyDmg(t, Math.round(rollDice(2, 6, 2) * actor.mult), { isFireOrHoly: true });
          }
        }
      }

      // --- U2_BURST actions ---
      else if (actor.id === 'owl') {
        const t = pickTarget(true);
        const adv = round === 1 && actor.firstRoundAdv;
        if (!actor.ultUsed && actor.sp >= 20) {
          actor.ultUsed = true; actor.sp -= 20;
          const d20 = adv ? rollAdv() : roll(20);
          if (d20 === 20 || (d20 !== 1 && d20 + actor.hitMod + flankHitBonus >= getEffAc(t, meleeCount))) {
            applyDmg(t, Math.round(rollDice(6, 10, 5) * actor.mult * (d20 === 20 ? 1.5 : 1)), { bypassGuard: true });
            if (t.alive) t.bleed = 2;
          }
        } else if (actor.sp >= 5) {
          actor.sp -= 5;
          const d20 = roll(20);
          const effAc = Math.max(8, getEffAc(t, meleeCount) - 3);
          if (d20 === 20 || (d20 !== 1 && d20 + actor.hitMod + flankHitBonus >= effAc)) {
            applyDmg(t, Math.round((rollDice(3, 8, 5) + roll(4)) * actor.mult * (d20 === 20 ? 1.5 : 1)));
          }
        } else {
          const d20 = roll(20);
          if (d20 === 20 || (d20 !== 1 && d20 + actor.hitMod + flankHitBonus >= getEffAc(t, meleeCount))) {
            applyDmg(t, Math.round((rollDice(2, 8, 5) + roll(4)) * actor.mult * (d20 === 20 ? 1.5 : 1)));
          }
        }
      } else if (actor.id === 'storm') {
        const t = pickTarget(true);
        if (!actor.ultUsed && actor.mp >= 20 && actor.sp >= 15) {
          actor.ultUsed = true; actor.mp -= 20; actor.sp -= 15;
          const sv = roll(20) + t.dexSave + t.tierBonus + (enemyCleric ? 1 : 0);
          const full = Math.round(rollDice(6, 10, 3) * actor.mult);
          applyDmg(t, sv >= actor.spellDc ? Math.floor(full / 2) : full, { bypassGuard: true });
          const curT = t.alive ? t : enemiesOf(actor)[0];
          if (curT) {
            const d20 = roll(20);
            if (d20 === 20 || (d20 !== 1 && d20 + actor.hitMod + flankHitBonus >= getEffAc(curT, meleeCount))) {
              applyDmg(curT, Math.round((rollDice(2, 8, 4) + roll(4)) * actor.mult * (d20 === 20 ? 1.5 : 1)));
            }
          }
        } else if (actor.sp >= 4 && actor.mp >= 3) {
          actor.sp -= 4; actor.mp -= 3;
          const d20 = roll(20);
          const effAc = Math.max(8, getEffAc(t, meleeCount) - 2);
          if (d20 === 20 || (d20 !== 1 && d20 + actor.hitMod + flankHitBonus >= effAc)) {
            applyDmg(t, Math.round((rollDice(3, 8, 4) + roll(6) + roll(4)) * actor.mult * (d20 === 20 ? 1.5 : 1)));
          }
        } else {
          const d20 = roll(20);
          if (d20 === 20 || (d20 !== 1 && d20 + actor.hitMod + flankHitBonus >= getEffAc(t, meleeCount))) {
            applyDmg(t, Math.round((rollDice(2, 8, 4) + roll(4)) * actor.mult * (d20 === 20 ? 1.5 : 1)));
          }
        }
      }

      // --- U1_SUMMON actions ---
      else if (actor.id === 'sum_ctrl') {
        if (!actor.ultUsed) {
          actor.ultUsed = true; sideOf(actor).guardUltRounds = 3;
          const tank = sideOf(actor).units.find(x => x.id === 'pet_tank' && x.alive);
          if (tank) tank.shield = (tank.shield || 0) + 20;
        } else if (actor.mp >= 10) {
          actor.mp -= 10;
          const t = enemies.slice().sort((a, b) => a.intSave - b.intSave)[0];
          const auraSave = enemyCleric ? 1 : 0;
          if (roll(20) + t.intSave + t.tierBonus + auraSave < 16) t.stunned = 1;
        } else {
          const t = pickTarget(true);
          if (roll(20) + actor.hitMod >= getEffAc(t, meleeCount)) applyDmg(t, Math.round(rollDice(2, 6, 3) * actor.mult));
        }
      } else if (actor.isSummoner) {
        const t = pickTarget(true);
        if (roll(20) + actor.hitMod >= getEffAc(t, meleeCount)) applyDmg(t, Math.round(rollDice(1, 8, 2) * actor.mult));
      } else if (actor.id === 'pet_tank') {
        actor.shield = Math.min(25, (actor.shield || 0) + 8);
        const t = pickTarget(false);
        const d20 = roll(20);
        if (d20 === 20 || (d20 !== 1 && d20 + actor.hitMod + flankHitBonus >= getEffAc(t, meleeCount))) {
          applyDmg(t, Math.round(rollDice(2, 8, 4) * actor.mult * (d20 === 20 ? 1.5 : 1)));
        }
      } else if (actor.id === 'pet_melee') {
        const t = pickTarget(true);
        const d20 = roll(20);
        if (d20 === 20 || (d20 !== 1 && d20 + actor.hitMod + flankHitBonus >= getEffAc(t, meleeCount))) {
          applyDmg(t, Math.round(rollDice(2, 8, 4) * actor.mult * (d20 === 20 ? 1.5 : 1)));
        }
      } else if (actor.id === 'pet_range') {
        const t = pickTarget(true);
        const d20 = roll(20);
        if (d20 === 20 || (d20 !== 1 && d20 + actor.hitMod >= getEffAc(t, meleeCount))) {
          applyDmg(t, Math.round(rollDice(2, 6, 4) * actor.mult * (d20 === 20 ? 1.5 : 1)));
        }
      } else if (actor.id === 'pet_heal') {
        const injured = allies.slice().sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp))[0];
        if (injured) injured.hp = Math.min(injured.maxHp, injured.hp + rollDice(2, 6, 3));
      }

      // --- Gemini teams actions ---
      else if (actor.id === 'louise') {
        const t = pickTarget(true);
        const d20 = roll(20);
        const effAc = Math.max(8, getEffAc(t, meleeCount) - 2);
        if (actor.sp >= 4) {
          actor.sp -= 4;
          if (d20 === 20 || (d20 !== 1 && d20 + actor.hitMod + flankHitBonus >= effAc)) {
            applyDmg(t, Math.round((rollDice(2, 10, 5) + rollDice(2, 8, 0)) * actor.mult * (d20 === 20 ? 1.5 : 1)));
          }
        } else if (d20 === 20 || (d20 !== 1 && d20 + actor.hitMod + flankHitBonus >= effAc)) {
          applyDmg(t, Math.round((rollDice(2, 8, 5) + rollDice(2, 6, 0)) * actor.mult), { isFireOrHoly: true });
        }
      } else if (actor.id === 'dugen') {
        if (actor.hp < actor.maxHp * 0.5) actor.hp = Math.min(actor.maxHp, actor.hp + 4);
        const t = pickTarget(false);
        const d20 = roll(20);
        if (d20 === 20 || (d20 !== 1 && d20 + actor.hitMod + flankHitBonus >= getEffAc(t, meleeCount))) {
          applyDmg(t, Math.round(rollDice(2, 8, 4) * actor.mult));
          t.armorPenalty = Math.min(6, t.armorPenalty + 2);
        }
      } else if (actor.id === 'ryan') {
        const t = pickTarget(true);
        const d20 = roll(20);
        if (actor.sp >= 4) {
          actor.sp -= 4;
          if (d20 === 20 || (d20 !== 1 && d20 + actor.hitMod >= getEffAc(t, meleeCount))) {
            applyDmg(t, Math.round(rollDice(3, 6, 6) * actor.mult * (d20 === 20 ? 1.5 : 1)));
          }
        } else if (d20 === 20 || (d20 !== 1 && d20 + actor.hitMod >= getEffAc(t, meleeCount))) {
          applyDmg(t, Math.round(rollDice(2, 8, 6) * actor.mult));
        }
      } else if (actor.id === 'glenn') {
        const t = pickTarget(true);
        if (roll(20) + actor.hitMod >= getEffAc(t, meleeCount)) applyDmg(t, Math.round(rollDice(2, 8, 4) * actor.mult), { isFireOrHoly: true });
      } else if (actor.id === 'freya') {
        if (!actor.ultUsed && actor.mp >= 18) {
          actor.ultUsed = true; actor.mp -= 18;
          const mainT = pickTarget(true);
          applyAoEDmg(enemies, mainT, Math.round(rollDice(7, 10, 5) * actor.mult), 'intSave', actor.spellDc, false);
        } else if (actor.mp >= 12) {
          actor.mp -= 12;
          const mainT = pickTarget(true);
          applyAoEDmg(enemies, mainT, Math.round(rollDice(4, 8, 5) * actor.mult), 'dexSave', actor.spellDc, true);
        } else {
          const t = pickTarget(true);
          const sv = roll(20) + t.dexSave + t.tierBonus + (enemyCleric ? 1 : 0);
          const full = Math.round(rollDice(4, 8, 5) * actor.mult);
          applyDmg(t, sv >= actor.spellDc ? Math.floor(full / 2) : full);
        }
      } else if (actor.id === 'selina') {
        const t = pickTarget(true);
        const d20 = (round === 1 && actor.firstRoundAdv) ? rollAdv() : roll(20);
        const useB = actor.sp >= 5;
        if (useB) actor.sp -= 5;
        const effAc = Math.max(8, getEffAc(t, meleeCount) - (useB ? 3 : 0));
        if (d20 === 20 || (d20 !== 1 && d20 + actor.hitMod + flankHitBonus >= effAc)) {
          const raw = rollDice(2, 8, 5) + (useB ? rollDice(2, 8, 0) : 0) + roll(6);
          applyDmg(t, Math.round(raw * actor.mult * (d20 === 20 ? 1.5 : 1)));
        }
      } else if (actor.id === 'kane') {
        const t = pickTarget(true);
        const d20 = rollAdv();
        if (d20 === 20 || (d20 !== 1 && d20 + actor.hitMod + flankHitBonus >= getEffAc(t, meleeCount))) {
          applyDmg(t, Math.round((rollDice(2, 8, 5) + 2) * actor.mult * (d20 === 20 ? 1.5 : 1)));
        }
      }
    }

    for (const s of [sA, sB]) {
      for (const u of s.units) {
        if (u.alive && u.id === 'hydra_v2' && u.hp < u.maxHp) {
          u.hp = Math.min(u.maxHp, u.hp + (u.tookFireOrHoly ? 8 : 15));
        }
      }
    }
  }

  const aAlive = sA.units.some(x => x.alive && x.hp > 0);
  const bAlive = sB.units.some(x => x.alive && x.hp > 0);
  if (aAlive && !bAlive) return 'A';
  if (bAlive && !aAlive) return 'B';
  return 'DRAW';
}

const KEYS = ['G1_TRIDENT', 'G2_IRONCAGE', 'G3_BLADES', 'U1_SUMMON', 'U2_BURST', 'U3_HYDRASUP'];
const NAMES = {};
const stats = {};
for (const k of KEYS) {
  NAMES[k] = makeTeam(k).name;
  stats[k] = { key: k, name: NAMES[k], seriesW: 0, seriesL: 0, seriesD: 0, mapW: 0, mapL: 0, mapD: 0 };
}

console.log('=== v2.2 平衡全明星单循环 (严格热修光环后 150 局) ===');
for (let i = 0; i < KEYS.length; i++) {
  for (let j = i + 1; j < KEYS.length; j++) {
    const ka = KEYS[i], kb = KEYS[j];
    let wA = 0, wB = 0, d = 0;
    for (let m = 0; m < 10; m++) {
      const r = runBout(ka, kb);
      if (r === 'A') wA++;
      else if (r === 'B') wB++;
      else d++;
    }
    stats[ka].mapW += wA; stats[ka].mapL += wB; stats[ka].mapD += d;
    stats[kb].mapW += wB; stats[kb].mapL += wA; stats[kb].mapD += d;
    if (wA > wB) { stats[ka].seriesW++; stats[kb].seriesL++; }
    else if (wB > wA) { stats[kb].seriesW++; stats[ka].seriesL++; }
    else { stats[ka].seriesD++; stats[kb].seriesD++; }

    if (ka === 'U3_HYDRASUP' || kb === 'U3_HYDRASUP') {
      console.log(`  ★ ${NAMES[ka]}  ${wA} : ${wB}${d ? ' (平' + d + ')' : ''}  ${NAMES[kb]}`);
    } else {
      console.log(`    ${NAMES[ka]}  ${wA} : ${wB}${d ? ' (平' + d + ')' : ''}  ${NAMES[kb]}`);
    }
  }
}

console.log('\n=== 🏆 v2.2 全明星总决赛平衡排行榜 ===');
const ranked = Object.values(stats).sort((a, b) => (b.seriesW * 3 + b.seriesD) - (a.seriesW * 3 + a.seriesD) || (b.mapW - a.mapW));
ranked.forEach((r, idx) => {
  const pts = r.seriesW * 3 + r.seriesD;
  console.log(`#${idx + 1} ${r.name} | 大场 ${r.seriesW}胜-${r.seriesD}平-${r.seriesL}负 | 总小局胜场 ${r.mapW}/50 (${(r.mapW * 2).toFixed(0)}%) | 积分 ${pts}`);
});
