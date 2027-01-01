import test from 'node:test';
import assert from 'node:assert/strict';
import { detectNewUnlockedIds } from './core/accountPrefs';
import {
  CAMPAIGN_WAVE_COUNT,
  computeCommanderRank,
  computeEndlessStats,
  computePlayerAchievements,
  computeWinRatePct,
  createDefaultPlayerProfile,
  formatShareableProfileCard,
  getNextClosestAchievement,
  getUnlockedCommanderTitles,
  mergeEndlessExtensionIntoProfile,
  mergeLocalBestWaveIntoProfile,
  mergeMpMatchIntoProfile,
  mergeSoloMatchIntoProfile,
  PROFILE_NAME_MAX_LEN,
  sanitizeMapCleared,
  sanitizeProfileFields,
  sanitizeProfileName,
} from './shared/playerProfile';
import { createMapById, createValleyMap } from './world/grid';
import { cellKey, computeDistanceField, findPath, validateTowerPlacement } from './world/pathfinding';
import {
  buildSpawnSchedule,
  calculateEarlySendBonus,
  formatWaveSummary,
  generateEndlessWave,
  getActLabel,
  getEnemyHpScale,
  getTotalWaveEnemies,
  getWaveDefinition,
  getWaveModifierLabel,
  WAVES,
} from './world/waves';
import {
  canUpgradeTower,
  findChainTargets,
  getSellRefund,
  getTowerStats,
  MP_TOWER_ORDER,
  rotateAngleToward,
  selectTargetEnemy,
  TOWER_DEFS,
  TOWER_ORDER,
} from './entities/towers';
import {
  applyShieldedDamage,
  applySlowDebuff,
  ARMOR_SHRED_PENALTY,
  calculateMitigatedDamage,
  ENEMY_DEFS,
  getEffectiveArmor,
  getEffectiveEnemySpeed,
  isBossEnemy,
  isFrostShatterCombo,
} from './entities/enemies';
import {
  ARENA_MAP_ORDER,
  ARENA_MAPS,
  computeRoomCode,
  getBreachEssenceReward,
  getSiegePhase,
  getSiegePhaseSegments,
  isValidEmoteId,
  isValidMapId,
  MP_BREACH_ESSENCE_PER_LIFE,
  MP_EMOTE_ORDER,
  MP_EMOTES,
  MP_MATCH_DURATION,
  MP_UNIT_CARDS,
  MP_UNIT_ORDER,
  sanitizePlayerName,
  sanitizeRoomCode,
  shouldStartMutualRematch,
  swapSeriesScores,
} from './shared/mpRules';
import {
  aggregateSurveyResponses,
  sanitizeSurveyDraft,
  SURVEY_NAME_MAX_LEN,
  SURVEY_SUGGESTION_MAX_LEN,
} from './shared/survey';
import { EnemyEntity, EnemyType, TargetingMode, TILE_SIZE, TowerEntity, TowerType } from './types';

function makeTower(overrides: Partial<TowerEntity> = {}): TowerEntity {
  return {
    id: 1,
    type: TowerType.Archer,
    col: 5,
    row: 5,
    x: 5.5 * TILE_SIZE,
    y: 5.5 * TILE_SIZE,
    tier: 0,
    angle: 0,
    cooldown: 0,
    recoil: 0,
    targeting: TargetingMode.First,
    totalInvested: TOWER_DEFS[TowerType.Archer].cost,
    kills: 0,
    damageDealt: 0,
    placeAnim: 0,
    upgradeFlash: 0,
    ...overrides,
  };
}

function makeEnemy(id: number, x: number, y: number, hp: number, distToBase: number): EnemyEntity {
  return {
    id,
    type: EnemyType.Raider,
    x,
    y,
    angle: 0,
    hp,
    maxHp: hp,
    armor: 0,
    baseSpeed: 2,
    reward: 10,
    livesCost: 1,
    slowTimer: 0,
    slowFactor: 0,
    slowResist: 0,
    hitFlash: 0,
    walkPhase: 0,
    squash: 0,
    distToBase,
    pathIndex: 0,
    path: [],
    dead: false,
    deathTimer: 0,
    deathAngle: 0,
    reachedBase: false,
  };
}

test('valley map has valid baseline path from spawn to base', () => {
  const map = createValleyMap();
  const occupied = new Set<number>();
  const path = findPath(map, map.spawn, map.base, occupied);
  assert.ok(path !== null, 'expected baseline path to exist');
  assert.equal(path[0].col, map.spawn.col);
  assert.equal(path[0].row, map.spawn.row);
  assert.equal(path[path.length - 1].col, map.base.col);
  assert.equal(path[path.length - 1].row, map.base.row);
  assert.ok(path.length >= 18);
});

test('placing a vertical tower wall lengthens the dynamic path', () => {
  const map = createValleyMap();
  const empty = new Set<number>();
  const baseline = findPath(map, map.spawn, map.base, empty)!;

  const wall = new Set<number>();
  for (let r = 3; r <= 8; r++) {
    wall.add(cellKey(9, r));
  }
  const rerouted = findPath(map, map.spawn, map.base, wall);
  assert.ok(rerouted !== null, 'rerouted path should go around the wall');
  assert.ok(rerouted.length > baseline.length, 'wall should increase total maze length');
  assert.ok(!rerouted.some((pt) => pt.col === 9 && pt.row >= 3 && pt.row <= 8));
});

test('anti-block validator prevents completely sealing spawn to base', () => {
  const map = createValleyMap();
  const occupied = new Set<number>();
  // Block column 5 across all grass rows except row 2
  for (let r = 1; r <= map.rows - 2; r++) {
    if (r !== 2) occupied.add(cellKey(5, r));
  }
  // Closing row 2 seals off the entire valley!
  const result = validateTowerPlacement(map, { col: 5, row: 2 }, occupied, []);
  assert.equal(result.valid, false);
  assert.equal(result.reason, 'blocks_spawn');
  assert.equal(result.previewPath, null);
});

test('anti-block validator prevents sealing off an active enemy pocket', () => {
  const map = createValleyMap();
  const occupied = new Set<number>();
  // Create a 3-sided pocket around (10, 6), leaving (11, 6) open
  occupied.add(cellKey(9, 6));
  occupied.add(cellKey(10, 5));
  occupied.add(cellKey(10, 7));

  const res = validateTowerPlacement(map, { col: 11, row: 6 }, occupied, [{ col: 10, row: 6 }]);
  assert.equal(res.valid, false);
  assert.equal(res.reason, 'blocks_enemy');

  // Also reject placing directly on top of an active enemy
  const onEnemy = validateTowerPlacement(map, { col: 10, row: 6 }, new Set(), [{ col: 10, row: 6 }]);
  assert.equal(onEnemy.valid, false);
  assert.equal(onEnemy.reason, 'enemy_on_tile');
});

test('BFS distance field accurately measures steps to base', () => {
  const map = createValleyMap();
  const dist = computeDistanceField(map, new Set());
  assert.equal(dist[map.base.row][map.base.col], 0);
  assert.ok(dist[map.spawn.row][map.spawn.col] > 15);
  assert.equal(dist[0][5], -1); // water tile unreachable
});

test('tower targeting modes select First, Closest, and Strongest properly', () => {
  const tower = makeTower();
  const eClose = makeEnemy(1, tower.x + 25, tower.y, 40, 500);
  const eFirst = makeEnemy(2, tower.x + 90, tower.y, 35, 120);
  const eStrong = makeEnemy(3, tower.x + 70, tower.y, 260, 400);
  const eOutOfRange = makeEnemy(4, tower.x + 500, tower.y, 999, 10);
  const enemies = [eClose, eFirst, eStrong, eOutOfRange];

  tower.targeting = TargetingMode.First;
  assert.equal(selectTargetEnemy(tower, enemies)?.id, 2);

  tower.targeting = TargetingMode.Closest;
  assert.equal(selectTargetEnemy(tower, enemies)?.id, 1);

  tower.targeting = TargetingMode.Strongest;
  assert.equal(selectTargetEnemy(tower, enemies)?.id, 3);
});

test('tower upgrade affordability and sell refund math', () => {
  const tower = makeTower({ type: TowerType.Mortar, totalInvested: 85, tier: 0 });
  const tier1Stats = getTowerStats(tower);
  assert.equal(canUpgradeTower(tower, tier1Stats.upgradeCost - 1), false);
  assert.equal(canUpgradeTower(tower, tier1Stats.upgradeCost), true);
  assert.equal(getSellRefund(tower), Math.round(85 * 0.72));

  tower.tier = 2;
  assert.equal(canUpgradeTower(tower, 9999), false);
});

test('angle rotation takes shortest angular path', () => {
  const next = rotateAngleToward(Math.PI - 0.1, -Math.PI + 0.1, 0.5);
  assert.ok(Math.abs(Math.atan2(Math.sin(next - (-Math.PI + 0.1)), Math.cos(next - (-Math.PI + 0.1)))) < 0.01);
});

test('armor mitigation keeps at least 20% damage floor and slow debuff respects resistance', () => {
  assert.equal(calculateMitigatedDamage(10, 8), 2);
  assert.equal(calculateMitigatedDamage(10, 100), 2);
  assert.equal(calculateMitigatedDamage(50, 10), 40);

  const enemy = makeEnemy(1, 0, 0, 100, 100);
  enemy.slowResist = 0;
  applySlowDebuff(enemy, 0.5, 2.5);
  assert.ok(getEffectiveEnemySpeed(enemy) < enemy.baseSpeed * 0.55);

  const boss = makeEnemy(2, 0, 0, 900, 100);
  boss.slowResist = 0.5;
  applySlowDebuff(boss, 0.5, 2.5);
  assert.ok(getEffectiveEnemySpeed(boss) > getEffectiveEnemySpeed(enemy));
});

test('35-wave campaign covers all 12 enemies across 5 Acts with Endless generator', () => {
  assert.equal(WAVES.length, 35);

  const seenTypes = new Set<EnemyType>();
  let prevScale = 0;
  for (let i = 1; i <= WAVES.length; i++) {
    const def = getWaveDefinition(i)!;
    assert.equal(def.waveNumber, i);
    const schedule = buildSpawnSchedule(def);
    assert.equal(schedule.length, getTotalWaveEnemies(def));
    assert.ok(schedule.length > 0);
    // Ensure spawn events are sorted monotonically by timeOffset even when overlapping
    for (let j = 1; j < schedule.length; j++) {
      assert.ok(
        schedule[j].timeOffset >= schedule[j - 1].timeOffset,
        `Wave ${i} schedule not sorted at index ${j}`,
      );
    }
    for (const ev of schedule) {
      seenTypes.add(ev.type);
    }
    assert.ok(formatWaveSummary(def).length > 0);

    const scale = getEnemyHpScale(i);
    assert.ok(scale > prevScale, `HP scale should increase at wave ${i}`);
    prevScale = scale;
  }

  // Every single enemy archetype defined in ENEMY_DEFS should appear in the 35-wave campaign
  for (const type of Object.values(EnemyType)) {
    assert.ok(ENEMY_DEFS[type], `Missing ENEMY_DEFS entry for ${type}`);
    assert.ok(seenTypes.has(type), `Enemy type ${type} never spawned in 35-wave campaign`);
  }

  assert.equal(isBossEnemy(EnemyType.Boss), true);
  assert.equal(isBossEnemy(EnemyType.Titan), true);
  assert.equal(isBossEnemy(EnemyType.Warlord), false);
  assert.equal(isBossEnemy(EnemyType.Tank), false);
  assert.equal(getActLabel(1), 'Act I');
  assert.equal(getActLabel(10), 'Act II');
  assert.equal(getActLabel(16), 'Act III');
  assert.equal(getActLabel(24), 'Act IV');
  assert.equal(getActLabel(35), 'Act V');
  assert.equal(getActLabel(36), 'Endless');

  const w35 = getWaveDefinition(35)!;
  assert.ok(formatWaveSummary(w35).includes('Titan'));
  assert.ok(formatWaveSummary(w35).includes('Boss'));

  // Endless mode returns escalating waves beyond WAVES.length
  assert.equal(getWaveDefinition(36, false), null);
  const w36 = getWaveDefinition(36, true)!;
  assert.equal(w36.waveNumber, 36);
  assert.ok(getTotalWaveEnemies(w36) > 30);
  assert.ok(getEnemyHpScale(36) > getEnemyHpScale(35));
  assert.equal(generateEndlessWave(40).title, 'Endless Siege 40');
  assert.equal(getWaveModifierLabel('haste'), 'Swift');
  assert.equal(getWaveModifierLabel('standard'), '');

  assert.equal(calculateEarlySendBonus(0, 16, 2), 0);
  assert.ok(calculateEarlySendBonus(16, 16, 2) > calculateEarlySendBonus(8, 16, 2));
});

test('new combat mechanics: shield absorption, armor shred, frost shatter, and chain lightning', () => {
  assert.equal(TOWER_ORDER.includes(TowerType.Arc), true);
  assert.equal(MP_TOWER_ORDER.includes(TowerType.Arc), false);
  assert.equal(MP_TOWER_ORDER.length, 3);

  // Armor shred + piercing
  assert.equal(getEffectiveArmor({ armor: 10, armorShredTimer: 0 }, 0), 10);
  assert.equal(getEffectiveArmor({ armor: 10, armorShredTimer: 2 }, 0), 10 - ARMOR_SHRED_PENALTY);
  assert.equal(getEffectiveArmor({ armor: 10, armorShredTimer: 0 }, 0.5), 5);
  assert.equal(getEffectiveArmor({ armor: 10, armorShredTimer: 2 }, 0.5), (10 - ARMOR_SHRED_PENALTY) * 0.5);

  // Frost Shatter combo triggers strictly on Mortar hitting slowed enemies
  assert.equal(isFrostShatterCombo('mortar', 1.2), true);
  assert.equal(isFrostShatterCombo('mortar', 0), false);
  assert.equal(isFrostShatterCombo('arrow', 1.2), false);

  // Regenerating shield absorbs before overflowing into HP
  const shielded = { hp: 100, shield: 40, maxShield: 40, shieldDelayTimer: 0 };
  const hit1 = applyShieldedDamage(shielded, 25, 3.2);
  assert.equal(hit1.shieldAbsorbed, 25);
  assert.equal(hit1.hpDamage, 0);
  assert.equal(hit1.shieldBroken, false);
  assert.equal(shielded.shield, 15);
  assert.equal(shielded.shieldDelayTimer, 3.2);
  const hit2 = applyShieldedDamage(shielded, 35, 3.2);
  assert.equal(hit2.shieldAbsorbed, 15);
  assert.equal(hit2.hpDamage, 20);
  assert.equal(hit2.shieldBroken, true);
  assert.equal(shielded.hp, 80);

  // Tesla chain lightning jumps nearest unhit neighbors inside jump radius
  const e1 = makeEnemy(1, 0, 0, 100, 100);
  const e2 = makeEnemy(2, 60, 0, 100, 90);
  const e3 = makeEnemy(3, 120, 0, 100, 80);
  const eFar = makeEnemy(4, 600, 0, 100, 10);
  const chained = findChainTargets(e1, [e1, e2, e3, eFar], 4, 100);
  assert.deepEqual(
    chained.map((e) => e.id),
    [1, 2, 3],
  );
});

test('multiplayer unit cards, siege phases, and sanitization helpers work properly', () => {
  assert.equal(MP_UNIT_ORDER.length, 4);
  assert.ok(MP_UNIT_CARDS[EnemyType.Boss].cost > MP_UNIT_CARDS[EnemyType.Tank].cost);
  assert.ok(MP_UNIT_CARDS[EnemyType.Boss].incomeGain > MP_UNIT_CARDS[EnemyType.Swarmer].incomeGain);

  const p1 = getSiegePhase(10);
  const p4 = getSiegePhase(200);
  assert.equal(p1.phase, 1);
  assert.equal(p4.phase, 4);
  assert.ok(p4.hpScale > p1.hpScale);
  assert.ok(p4.defenderIncomeBonus > p1.defenderIncomeBonus);

  const code = computeRoomCode();
  assert.equal(code.length, 4);
  assert.equal(sanitizeRoomCode('ab-9!z'), 'AB9Z');
  assert.equal(sanitizePlayerName('   Alpha   ', 'Fallback'), 'Alpha');
  assert.equal(sanitizePlayerName('   ', 'Fallback'), 'Fallback');

  assert.equal(getBreachEssenceReward(1), MP_BREACH_ESSENCE_PER_LIFE);
  assert.equal(getBreachEssenceReward(5), MP_BREACH_ESSENCE_PER_LIFE * 5);
  assert.equal(getBreachEssenceReward(0), 0);
  assert.equal(getBreachEssenceReward(-3), 0);
});

test('multiplayer emotes, siege phase timeline, and series score swap work cleanly', () => {
  assert.equal(MP_EMOTE_ORDER.length, 4);
  for (const id of MP_EMOTE_ORDER) {
    assert.equal(isValidEmoteId(id), true);
    assert.ok(MP_EMOTES[id].label.length > 0);
  }
  assert.equal(isValidEmoteId('invalid_emote'), false);

  const startSegs = getSiegePhaseSegments(0);
  assert.equal(startSegs.length, 4);
  assert.equal(startSegs[0].active, true);
  assert.equal(startSegs[0].fillPct, 0);
  const totalWidth = startSegs.reduce((sum, s) => sum + s.widthPct, 0);
  assert.ok(Math.abs(totalWidth - 100) < 0.01);

  const midSegs = getSiegePhaseSegments(75);
  assert.equal(midSegs[0].fillPct, 100);
  assert.equal(midSegs[1].active, true);
  assert.equal(midSegs[1].fillPct, 50);
  assert.equal(midSegs[2].fillPct, 0);

  const endSegs = getSiegePhaseSegments(MP_MATCH_DURATION + 30);
  assert.equal(endSegs[3].active, true);
  assert.equal(endSegs[3].fillPct, 100);

  assert.deepEqual(swapSeriesScores(2, 1, false), { defenderWins: 2, attackerWins: 1 });
  assert.deepEqual(swapSeriesScores(2, 1, true), { defenderWins: 1, attackerWins: 2 });
});

test('all 5 arena maps have unique ids, valid baseline paths, and anti-block safety', () => {
  assert.deepEqual(ARENA_MAP_ORDER, [
    'valley',
    'twin_pillars',
    'canyon',
    'fortress_pass',
    'crossroads',
  ]);
  assert.equal(isValidMapId('valley'), true);
  assert.equal(isValidMapId('twin_pillars'), true);
  assert.equal(isValidMapId('canyon'), true);
  assert.equal(isValidMapId('fortress_pass'), true);
  assert.equal(isValidMapId('crossroads'), true);
  assert.equal(isValidMapId('volcano'), false);

  const signatures = new Set<string>();
  for (const id of ARENA_MAP_ORDER) {
    assert.ok(ARENA_MAPS[id].name.length > 0);
    assert.ok(ARENA_MAPS[id].shortName.length > 0);
    const map = createMapById(id);
    assert.equal(map.id, id);

    const path = findPath(map, map.spawn, map.base, new Set());
    assert.ok(path && path.length >= 18, `Expected valid long path on ${id}`);

    const dist = computeDistanceField(map, new Set());
    assert.equal(dist[map.base.row][map.base.col], 0);
    assert.ok(dist[map.spawn.row][map.spawn.col] >= 18);

    // Ensure spawn & base tiles reject tower placement
    const onSpawn = validateTowerPlacement(map, map.spawn, new Set(), []);
    assert.equal(onSpawn.valid, false);
    const onBase = validateTowerPlacement(map, map.base, new Set(), []);
    assert.equal(onBase.valid, false);

    // Verify maps have distinct terrain layouts
    const sig = map.tiles.map((row) => row.join('')).join('|');
    signatures.add(sig);
  }
  assert.equal(signatures.size, 5, 'All 5 maps should have distinct tile layouts');
});

test('mutual rematch voting waits for both seats and swaps only when both agree', () => {
  assert.deepEqual(shouldStartMutualRematch(null, null), { start: false, swapSides: false });
  assert.deepEqual(shouldStartMutualRematch({ swapSides: true }, null), { start: false, swapSides: false });
  assert.deepEqual(shouldStartMutualRematch(null, { swapSides: false }), { start: false, swapSides: false });
  assert.deepEqual(shouldStartMutualRematch({ swapSides: true }, { swapSides: true }), {
    start: true,
    swapSides: true,
  });
  assert.deepEqual(shouldStartMutualRematch({ swapSides: true }, { swapSides: false }), {
    start: true,
    swapSides: false,
  });
  assert.deepEqual(shouldStartMutualRematch({ swapSides: false }, { swapSides: false }), {
    start: true,
    swapSides: false,
  });
});

test('survey draft sanitization and community aggregation enforce bounds accurately', () => {
  const emptyRes = sanitizeSurveyDraft({
    displayName: '   ',
    featureVotes: [],
    favoriteMode: 'solo',
    nextMapVibe: 'desert',
    funRating: 5,
    suggestion: 'More frost towers',
    visibility: 'public',
  });
  assert.equal(emptyRes.valid, false);
  assert.equal(emptyRes.cleaned.displayName, 'Commander');

  const dirtyRes = sanitizeSurveyDraft({
    displayName: 'A'.repeat(60),
    featureVotes: ['new_towers', 'new_towers', 'new_maps', 'hero_units', 'coop_mode'],
    favoriteMode: 'defender',
    nextMapVibe: 'volcano',
    funRating: 99,
    suggestion: 'B'.repeat(500),
    visibility: 'private',
  });
  assert.equal(dirtyRes.valid, true);
  assert.equal(dirtyRes.cleaned.displayName.length, SURVEY_NAME_MAX_LEN);
  assert.deepEqual(dirtyRes.cleaned.featureVotes, ['new_towers', 'new_maps', 'hero_units']);
  assert.equal(dirtyRes.cleaned.funRating, 5);
  assert.equal(dirtyRes.cleaned.suggestion.length, SURVEY_SUGGESTION_MAX_LEN);
  assert.equal(dirtyRes.cleaned.visibility, 'private');

  const agg = aggregateSurveyResponses([
    {
      id: 'u1',
      authorId: 'u1',
      displayName: 'Alpha',
      featureVotes: ['new_towers', 'new_maps'],
      favoriteMode: 'defender',
      nextMapVibe: 'volcano',
      funRating: 5,
      suggestion: 'Lightning tower!',
      visibility: 'public',
      createdAtMs: 1,
      updatedAtMs: 1,
    },
    {
      id: 'u2',
      authorId: 'u2',
      displayName: 'Bravo',
      featureVotes: ['new_towers', 'coop_mode'],
      favoriteMode: 'attacker',
      nextMapVibe: 'volcano',
      funRating: 3,
      suggestion: '',
      visibility: 'public',
      createdAtMs: 2,
      updatedAtMs: 2,
    },
  ]);
  assert.equal(agg.totalResponses, 2);
  assert.equal(agg.avgRating, 4);
  assert.equal(agg.topWishes[0].def.id, 'new_towers');
  assert.equal(agg.topWishes[0].count, 2);
  assert.equal(agg.topWishes[0].pct, 100);
  assert.equal(agg.vibeCounts.volcano, 2);
  assert.equal(agg.modeCounts.defender, 1);
  assert.equal(agg.modeCounts.attacker, 1);
});

test('player profile sanitization, win<=games invariants, merges, and rank progression', () => {
  assert.equal(sanitizeProfileName('   Sir   Alden   '), 'Sir Alden');
  assert.equal(sanitizeProfileName('   ', 'Knight'), 'Knight');
  assert.equal(sanitizeProfileName('X'.repeat(80)).length, PROFILE_NAME_MAX_LEN);
  assert.deepEqual(sanitizeMapCleared(['canyon', 'invalid', 'valley', 'canyon']), [
    'valley',
    'canyon',
  ]);

  const created = createDefaultPlayerProfile('uid_1', '  Mara  ', 7, 'twin_pillars', 1000);
  assert.equal(created.displayName, 'Mara');
  assert.equal(created.preferredMapId, 'twin_pillars');
  assert.equal(created.bestWave, 7);
  assert.equal(created.soloWins, 0);
  assert.equal(created.soloGames, 0);

  const clamped = sanitizeProfileFields({
    ...created,
    soloWins: 12,
    soloGames: 4,
    mpWins: 9,
    mpMatches: 2,
    bestWave: 1500,
  });
  assert.equal(clamped.soloWins, 4);
  assert.equal(clamped.mpWins, 2);
  assert.equal(clamped.bestWave, 999);

  const mergedBest = mergeLocalBestWaveIntoProfile(created, 11);
  assert.equal(mergedBest.changed, true);
  assert.equal(mergedBest.merged.bestWave, 11);
  const unchangedBest = mergeLocalBestWaveIntoProfile(mergedBest.merged, 5);
  assert.equal(unchangedBest.changed, false);

  const afterSoloLoss = mergeSoloMatchIntoProfile(
    created,
    { mapId: 'valley', wave: 9, enemiesDefeated: 42, totalGoldEarned: 850, isVictory: false },
    2000,
  );
  assert.equal(afterSoloLoss.bestWave, 9);
  assert.equal(afterSoloLoss.soloGames, 1);
  assert.equal(afterSoloLoss.soloWins, 0);
  assert.equal(afterSoloLoss.totalKills, 42);
  assert.deepEqual(afterSoloLoss.mapCleared, []);

  const afterSoloWin = mergeSoloMatchIntoProfile(
    afterSoloLoss,
    { mapId: 'valley', wave: 12, enemiesDefeated: 120, totalGoldEarned: 2400, isVictory: true },
    3000,
  );
  assert.equal(afterSoloWin.bestWave, 12);
  assert.equal(afterSoloWin.soloGames, 2);
  assert.equal(afterSoloWin.soloWins, 1);
  assert.equal(afterSoloWin.totalKills, 162);
  assert.equal(afterSoloWin.totalGoldEarned, 3250);
  assert.deepEqual(afterSoloWin.mapCleared, ['valley']);

  const afterMpWin = mergeMpMatchIntoProfile(afterSoloWin, { won: true }, 4000);
  assert.equal(afterMpWin.mpMatches, 1);
  assert.equal(afterMpWin.mpWins, 1);

  const recruit = computeCommanderRank({
    bestWave: 0,
    soloWins: 0,
    soloGames: 0,
    totalKills: 0,
    totalGoldEarned: 0,
    mpWins: 0,
    mpMatches: 0,
    mapCleared: [],
  });
  assert.equal(recruit.title, 'Recruit');
  assert.equal(recruit.xp, 0);

  const veteran = computeCommanderRank(afterMpWin);
  assert.ok(veteran.xp > recruit.xp);
  assert.ok(veteran.tierIndex >= 2);
  assert.ok(veteran.progressPct >= 0 && veteran.progressPct <= 100);

  const maxRank = computeCommanderRank({
    bestWave: 25,
    soloWins: 10,
    soloGames: 15,
    totalKills: 1500,
    totalGoldEarned: 25000,
    mpWins: 8,
    mpMatches: 10,
    mapCleared: ['valley', 'twin_pillars', 'canyon', 'fortress_pass', 'crossroads'],
  });
  assert.equal(maxRank.title, 'Grand Sovereign');
  assert.equal(maxRank.nextTierXp, null);
  assert.equal(maxRank.progressPct, 100);
});

test('endless mode delta-merges without double counting and unlocks endless achievements & XP', () => {
  assert.equal(CAMPAIGN_WAVE_COUNT, WAVES.length);

  const preEndless = computeEndlessStats(35);
  assert.equal(preEndless.reachedEndless, false);
  assert.equal(preEndless.endlessWavesCleared, 0);
  assert.equal(preEndless.tierLabel, null);

  const explorer = computeEndlessStats(38);
  assert.equal(explorer.reachedEndless, true);
  assert.equal(explorer.endlessWavesCleared, 3);
  assert.equal(explorer.tierLabel, 'Endless Explorer');

  const base = createDefaultPlayerProfile('uid_endless', 'Aegis', 0, 'valley', 1000);
  const wonCampaign = mergeSoloMatchIntoProfile(
    base,
    { mapId: 'crossroads', wave: 35, enemiesDefeated: 420, totalGoldEarned: 6200, isVictory: true },
    2000,
  );
  assert.equal(wonCampaign.soloGames, 1);
  assert.equal(wonCampaign.soloWins, 1);
  assert.equal(wonCampaign.bestWave, 35);

  const afterEndless = mergeEndlessExtensionIntoProfile(
    wonCampaign,
    { wave: 47, enemiesDefeatedDelta: 185, totalGoldEarnedDelta: 4100 },
    3000,
  );
  // Game count and win count MUST NOT double-count when continuing into Endless
  assert.equal(afterEndless.soloGames, 1);
  assert.equal(afterEndless.soloWins, 1);
  assert.equal(afterEndless.bestWave, 47);
  assert.equal(afterEndless.totalKills, 605);
  assert.equal(afterEndless.totalGoldEarned, 10300);

  // Endless waves give meaningful bonus XP over Wave 35
  const xpCampaign = computeCommanderRank(wonCampaign).xp;
  const xpEndless = computeCommanderRank(afterEndless).xp;
  assert.ok(xpEndless > xpCampaign + 300);

  // Verify Endless achievement thresholds
  const achs = computePlayerAchievements(afterEndless);
  const byId = new Map(achs.map((a) => [a.id, a]));
  assert.equal(byId.get('endless_explorer')?.unlocked, true);
  assert.equal(byId.get('endless_veteran')?.unlocked, true);
  assert.equal(byId.get('endless_legend')?.unlocked, false);
  assert.equal(byId.get('endless_legend')?.progress, 12);
  assert.equal(byId.get('first_blood')?.unlocked, true);
  assert.equal(byId.get('vault_builder')?.unlocked, true);
  assert.equal(byId.get('keep_defender')?.unlocked, true);
  assert.equal(byId.get('grand_cartographer')?.unlocked, false);

  const legend = computePlayerAchievements({ ...afterEndless, bestWave: 60 });
  assert.equal(legend.find((a) => a.id === 'endless_legend')?.unlocked, true);
});

test('20 balanced achievements, unique IDs/titles, account UX helpers, and unlock detection', () => {
  const base = createDefaultPlayerProfile('uid_ux', 'Valen', 40, 'canyon', 1000);
  const achs = computePlayerAchievements(base);
  assert.equal(achs.length, 20);

  // Unique IDs and titles, 5 per category
  assert.equal(new Set(achs.map((a) => a.id)).size, 20);
  assert.equal(new Set(achs.map((a) => a.title)).size, 20);
  for (const cat of ['campaign', 'endless', 'combat', 'multiplayer'] as const) {
    assert.equal(achs.filter((a) => a.category === cat).length, 5);
  }

  // Win rate helper
  assert.equal(computeWinRatePct(0, 0), null);
  assert.equal(computeWinRatePct(3, 4), 75);
  assert.equal(computeWinRatePct(10, 10), 100);

  // Next closest goal & titles
  const progressed = {
    ...base,
    bestWave: 44, // 9/10 toward Endless Veteran (90%)
    soloGames: 2,
    soloWins: 1,
    totalKills: 90,
    totalGoldEarned: 4500,
    mpMatches: 1,
    mpWins: 1,
    mapCleared: ['canyon' as const],
  };
  const nextGoal = getNextClosestAchievement(computePlayerAchievements(progressed));
  assert.equal(nextGoal?.id, 'endless_veteran');

  const titles = getUnlockedCommanderTitles(progressed);
  assert.ok(titles.includes('Endless Explorer'));
  assert.ok(titles.includes('First Triumph'));
  assert.ok(titles.includes(computeCommanderRank(progressed).title));

  // Shareable zero-PII profile card
  const card = formatShareableProfileCard(progressed, 'Endless Explorer');
  assert.ok(card.includes('Valen'));
  assert.ok(card.includes('Endless Explorer'));
  assert.ok(card.includes('Wave 44 (Endless +9)'));
  assert.ok(card.includes('1/5'));

  // Silent initial seed followed by single live unlock detection
  const seedResult = detectNewUnlockedIds(
    {
      emblemId: 'crest',
      equippedTitle: null,
      seenAchievementIds: null,
      defaultAutoWave: false,
      defaultMuted: false,
    },
    ['first_watch', 'endless_explorer'],
  );
  assert.equal(seedResult.newIds.length, 0);
  assert.equal(seedResult.changed, true);

  const unlockResult = detectNewUnlockedIds(seedResult.nextPrefs, [
    'first_watch',
    'endless_explorer',
    'endless_veteran',
  ]);
  assert.deepEqual(unlockResult.newIds, ['endless_veteran']);
  assert.equal(unlockResult.changed, true);
});



