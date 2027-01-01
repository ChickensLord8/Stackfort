// server.ts
import express from "express";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { WebSocketServer } from "ws";

// src/server/rooms.ts
import crypto from "node:crypto";

// src/types.ts
var GRID_COLS = 22;
var GRID_ROWS = 12;
var TILE_SIZE = 54;
var WORLD_WIDTH = GRID_COLS * TILE_SIZE;
var WORLD_HEIGHT = GRID_ROWS * TILE_SIZE;
var SELL_REFUND_RATIO = 0.72;

// src/entities/enemies.ts
var ENEMY_DEFS = {
  ["swarmer" /* Swarmer */]: {
    type: "swarmer" /* Swarmer */,
    name: "Swarmer",
    maxHp: 34,
    armor: 0,
    speed: 2.35,
    reward: 7,
    livesCost: 1,
    radius: 10,
    slowResist: 0,
    accentColor: "#d94d3b"
  },
  ["raider" /* Raider */]: {
    type: "raider" /* Raider */,
    name: "Raider",
    maxHp: 78,
    armor: 2,
    speed: 1.55,
    reward: 11,
    livesCost: 1,
    radius: 12,
    slowResist: 0.1,
    accentColor: "#c95c34"
  },
  ["sprinter" /* Sprinter */]: {
    type: "sprinter" /* Sprinter */,
    name: "Windrunner",
    maxHp: 58,
    armor: 0,
    speed: 2.95,
    reward: 13,
    livesCost: 1,
    radius: 11,
    slowResist: 0.15,
    accentColor: "#10b981"
  },
  ["brute" /* Brute */]: {
    type: "brute" /* Brute */,
    name: "War Brute",
    maxHp: 150,
    armor: 5,
    speed: 1.24,
    reward: 18,
    livesCost: 2,
    radius: 14,
    slowResist: 0.2,
    accentColor: "#b45309"
  },
  ["shaman" /* Shaman */]: {
    type: "shaman" /* Shaman */,
    name: "Runepriest",
    maxHp: 115,
    armor: 2,
    speed: 1.18,
    reward: 22,
    livesCost: 2,
    radius: 13,
    slowResist: 0.22,
    accentColor: "#14b8a6",
    healRadius: 1.9,
    healRatio: 0.085,
    healInterval: 2.4
  },
  ["splitter" /* Splitter */]: {
    type: "splitter" /* Splitter */,
    name: "Broodmother",
    maxHp: 145,
    armor: 2,
    speed: 1.12,
    reward: 19,
    livesCost: 2,
    radius: 14,
    slowResist: 0.15,
    accentColor: "#a855f7",
    splitType: "swarmer" /* Swarmer */,
    splitCount: 2
  },
  ["wraith" /* Wraith */]: {
    type: "wraith" /* Wraith */,
    name: "Phantom",
    maxHp: 96,
    armor: 0,
    speed: 2.45,
    reward: 21,
    livesCost: 2,
    radius: 12,
    slowResist: 0.65,
    accentColor: "#38bdf8",
    phaseBlink: true
  },
  ["bulwark" /* Bulwark */]: {
    type: "bulwark" /* Bulwark */,
    name: "Shieldbearer",
    maxHp: 135,
    armor: 6,
    speed: 1.05,
    reward: 25,
    livesCost: 2,
    radius: 15,
    slowResist: 0.28,
    accentColor: "#06b6d4",
    shieldRatio: 0.55,
    shieldRegenDelay: 3.2
  },
  ["warlord" /* Warlord */]: {
    type: "warlord" /* Warlord */,
    name: "Warlord",
    maxHp: 280,
    armor: 7,
    speed: 1.14,
    reward: 36,
    livesCost: 3,
    radius: 16,
    slowResist: 0.36,
    accentColor: "#dc2626",
    warhornRadius: 2.5,
    warhornInterval: 5.5,
    warhornDuration: 2.6
  },
  ["tank" /* Tank */]: {
    type: "tank" /* Tank */,
    name: "Iron Tank",
    maxHp: 215,
    armor: 8,
    speed: 0.92,
    reward: 24,
    livesCost: 2,
    radius: 16,
    slowResist: 0.3,
    accentColor: "#5c6670"
  },
  ["boss" /* Boss */]: {
    type: "boss" /* Boss */,
    name: "Dreadnought",
    maxHp: 960,
    armor: 12,
    speed: 0.64,
    reward: 95,
    livesCost: 5,
    radius: 22,
    slowResist: 0.45,
    accentColor: "#7a2c54"
  },
  ["titan" /* Titan */]: {
    type: "titan" /* Titan */,
    name: "Siege Colossus",
    maxHp: 2050,
    armor: 16,
    speed: 0.56,
    reward: 195,
    livesCost: 8,
    radius: 25,
    slowResist: 0.58,
    accentColor: "#ea580c"
  }
};
var WARLORD_HASTE_MULTIPLIER = 1.35;
function createEmptyEnemyCounts() {
  return {
    ["swarmer" /* Swarmer */]: 0,
    ["raider" /* Raider */]: 0,
    ["sprinter" /* Sprinter */]: 0,
    ["brute" /* Brute */]: 0,
    ["shaman" /* Shaman */]: 0,
    ["splitter" /* Splitter */]: 0,
    ["wraith" /* Wraith */]: 0,
    ["bulwark" /* Bulwark */]: 0,
    ["warlord" /* Warlord */]: 0,
    ["tank" /* Tank */]: 0,
    ["boss" /* Boss */]: 0,
    ["titan" /* Titan */]: 0
  };
}
function calculateMitigatedDamage(rawDamage, armor) {
  if (rawDamage <= 0) return 0;
  const minThrough = rawDamage * 0.2;
  return Math.max(minThrough, rawDamage - armor);
}
function applySlowDebuff(enemy, slowFactor, duration) {
  if (slowFactor <= 0 || duration <= 0) return;
  const effectiveFactor = Math.min(0.68, slowFactor * (1 - enemy.slowResist * 0.6));
  const effectiveDuration = duration * (1 - enemy.slowResist * 0.35);
  if (effectiveFactor >= enemy.slowFactor || enemy.slowTimer <= 0.1) {
    enemy.slowFactor = effectiveFactor;
    enemy.slowTimer = Math.max(enemy.slowTimer, effectiveDuration);
  }
}
function getEffectiveEnemySpeed(enemy) {
  const slowMul = enemy.slowTimer > 0 ? 1 - enemy.slowFactor : 1;
  const hasteMul = enemy.hasteTimer && enemy.hasteTimer > 0 ? WARLORD_HASTE_MULTIPLIER : 1;
  const phaseMul = enemy.phaseTimer && enemy.phaseTimer > 0 ? 1.55 : 1;
  return enemy.baseSpeed * Math.max(0.28, slowMul) * hasteMul * phaseMul;
}

// src/entities/towers.ts
var TOWER_DEFS = {
  ["archer" /* Archer */]: {
    type: "archer" /* Archer */,
    name: "Archer",
    role: "Rapid single-target",
    hotkey: "1",
    cost: 40,
    accentColor: "#e2a84b",
    tiers: [
      {
        damage: 12,
        range: 3.1,
        fireRate: 2.2,
        splashRadius: 0,
        slowFactor: 0,
        slowDuration: 0,
        projectileSpeed: 540,
        upgradeCost: 55
      },
      {
        damage: 21,
        range: 3.5,
        fireRate: 2.7,
        splashRadius: 0,
        slowFactor: 0,
        slowDuration: 0,
        projectileSpeed: 600,
        upgradeCost: 95
      },
      {
        damage: 35,
        range: 4,
        fireRate: 3.3,
        splashRadius: 0,
        slowFactor: 0,
        slowDuration: 0,
        projectileSpeed: 660,
        upgradeCost: 0
      }
    ]
  },
  ["mortar" /* Mortar */]: {
    type: "mortar" /* Mortar */,
    name: "Mortar",
    role: "Heavy AoE splash",
    hotkey: "2",
    cost: 85,
    accentColor: "#d96c43",
    tiers: [
      {
        damage: 40,
        range: 3.9,
        fireRate: 0.52,
        splashRadius: 1.2,
        slowFactor: 0,
        slowDuration: 0,
        projectileSpeed: 230,
        upgradeCost: 105
      },
      {
        damage: 68,
        range: 4.3,
        fireRate: 0.62,
        splashRadius: 1.42,
        slowFactor: 0,
        slowDuration: 0,
        projectileSpeed: 250,
        upgradeCost: 165
      },
      {
        damage: 112,
        range: 4.8,
        fireRate: 0.72,
        splashRadius: 1.7,
        slowFactor: 0,
        slowDuration: 0,
        projectileSpeed: 270,
        upgradeCost: 0
      }
    ]
  },
  ["frost" /* Frost */]: {
    type: "frost" /* Frost */,
    name: "Frost",
    role: "Slow + Shatter combo",
    hotkey: "3",
    cost: 60,
    accentColor: "#5ec4e8",
    tiers: [
      {
        damage: 9,
        range: 2.95,
        fireRate: 1.05,
        splashRadius: 0.9,
        slowFactor: 0.38,
        slowDuration: 2.4,
        projectileSpeed: 390,
        upgradeCost: 75
      },
      {
        damage: 16,
        range: 3.35,
        fireRate: 1.25,
        splashRadius: 1.08,
        slowFactor: 0.48,
        slowDuration: 3,
        projectileSpeed: 430,
        upgradeCost: 125
      },
      {
        damage: 27,
        range: 3.75,
        fireRate: 1.45,
        splashRadius: 1.25,
        slowFactor: 0.58,
        slowDuration: 3.6,
        projectileSpeed: 470,
        upgradeCost: 0
      }
    ]
  },
  ["arc" /* Arc */]: {
    type: "arc" /* Arc */,
    name: "Tesla",
    role: "Chain lightning \xB7 pierces armor",
    hotkey: "4",
    cost: 105,
    accentColor: "#a78bfa",
    tiers: [
      {
        damage: 22,
        range: 3.15,
        fireRate: 1,
        splashRadius: 0,
        slowFactor: 0,
        slowDuration: 0,
        projectileSpeed: 9999,
        upgradeCost: 125,
        chainCount: 3,
        armorPierce: 0.5
      },
      {
        damage: 38,
        range: 3.55,
        fireRate: 1.18,
        splashRadius: 0,
        slowFactor: 0,
        slowDuration: 0,
        projectileSpeed: 9999,
        upgradeCost: 190,
        chainCount: 4,
        armorPierce: 0.65
      },
      {
        damage: 62,
        range: 3.95,
        fireRate: 1.38,
        splashRadius: 0,
        slowFactor: 0,
        slowDuration: 0,
        projectileSpeed: 9999,
        upgradeCost: 0,
        chainCount: 5,
        armorPierce: 0.8
      }
    ]
  }
};
var TOWER_ORDER = [
  "archer" /* Archer */,
  "mortar" /* Mortar */,
  "frost" /* Frost */,
  "arc" /* Arc */
];
var MP_TOWER_ORDER = [
  "archer" /* Archer */,
  "mortar" /* Mortar */,
  "frost" /* Frost */
];
function getTowerStats(tower) {
  return TOWER_DEFS[tower.type].tiers[tower.tier];
}
function getSellRefund(tower) {
  return Math.round(tower.totalInvested * SELL_REFUND_RATIO);
}
function canUpgradeTower(tower, currentGold) {
  if (tower.tier >= 2) return false;
  const cost = getTowerStats(tower).upgradeCost;
  return cost > 0 && currentGold >= cost;
}
function selectTargetEnemy(tower, enemies) {
  const stats = getTowerStats(tower);
  const maxDist = stats.range * TILE_SIZE;
  const maxDistSq = maxDist * maxDist;
  let best = null;
  let bestScore = -Infinity;
  for (let i = 0; i < enemies.length; i++) {
    const enemy = enemies[i];
    if (enemy.dead || enemy.reachedBase) continue;
    const dx = enemy.x - tower.x;
    const dy = enemy.y - tower.y;
    const dSq = dx * dx + dy * dy;
    if (dSq > maxDistSq) continue;
    let score;
    switch (tower.targeting) {
      case "first" /* First */:
        score = -enemy.distToBase;
        break;
      case "closest" /* Closest */:
        score = -dSq;
        break;
      case "strongest" /* Strongest */:
        score = enemy.hp * 1e3 - enemy.distToBase * 0.01;
        break;
    }
    if (score > bestScore) {
      bestScore = score;
      best = enemy;
    }
  }
  return best;
}
function rotateAngleToward(current, target, maxStep) {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  if (Math.abs(diff) <= maxStep) return target;
  return current + Math.sign(diff) * maxStep;
}

// src/entities/projectiles.ts
function createProjectile(id, tower, targetX, targetY, targetId) {
  const stats = getTowerStats(tower);
  const muzzleOffset = tower.type === "mortar" /* Mortar */ ? 14 : 18;
  const startX = tower.x + Math.cos(tower.angle) * muzzleOffset;
  const startY = tower.y + Math.sin(tower.angle) * muzzleOffset;
  const startZ = tower.type === "mortar" /* Mortar */ ? 30 + tower.tier * 4 : tower.type === "frost" /* Frost */ ? 34 + tower.tier * 5 : 28 + tower.tier * 5;
  const dx = targetX - startX;
  const dy = targetY - startY;
  const dist = Math.hypot(dx, dy);
  const kind = tower.type === "mortar" /* Mortar */ ? "mortar" : tower.type === "frost" /* Frost */ ? "frost" : "arrow";
  const duration = kind === "mortar" ? Math.max(0.45, Math.min(1.05, dist / stats.projectileSpeed)) : Math.max(0.08, dist / stats.projectileSpeed);
  return {
    id,
    kind,
    sourceTowerId: tower.id,
    x: startX,
    y: startY,
    z: startZ,
    startX,
    startY,
    targetX,
    targetY,
    targetId,
    progress: 0,
    duration,
    speed: stats.projectileSpeed,
    arcHeight: kind === "mortar" ? 68 + Math.min(54, dist * 0.25) : kind === "frost" ? 14 : 8,
    damage: stats.damage,
    splashRadius: stats.splashRadius,
    slowFactor: stats.slowFactor,
    slowDuration: stats.slowDuration,
    angle: Math.atan2(dy, dx),
    active: true
  };
}

// src/shared/mpRules.ts
var MP_UNIT_CARDS = {
  ["swarmer" /* Swarmer */]: {
    type: "swarmer" /* Swarmer */,
    name: "Swarmer Pack",
    hotkey: "1",
    cost: 18,
    countPerSend: 2,
    spawnSpacing: 0.24,
    incomeGain: 1.4,
    rewardGold: 6,
    role: "2x fast swarm \xB7 +1.4/s",
    accentColor: "#ef4444"
  },
  ["raider" /* Raider */]: {
    type: "raider" /* Raider */,
    name: "Raider",
    hotkey: "2",
    cost: 30,
    countPerSend: 1,
    spawnSpacing: 0,
    incomeGain: 2.3,
    rewardGold: 11,
    role: "Balanced armor \xB7 +2.3/s",
    accentColor: "#f97316"
  },
  ["tank" /* Tank */]: {
    type: "tank" /* Tank */,
    name: "Iron Tank",
    hotkey: "3",
    cost: 66,
    countPerSend: 1,
    spawnSpacing: 0,
    incomeGain: 4.5,
    rewardGold: 24,
    role: "Heavy shield \xB7 +4.5/s",
    accentColor: "#64748b"
  },
  ["boss" /* Boss */]: {
    type: "boss" /* Boss */,
    name: "Dreadnought",
    hotkey: "4",
    cost: 180,
    countPerSend: 1,
    spawnSpacing: 0,
    incomeGain: 10.5,
    rewardGold: 85,
    role: "5-life boss \xB7 +10.5/s",
    accentColor: "#c026d3"
  }
};
var MP_UNIT_ORDER = [
  "swarmer" /* Swarmer */,
  "raider" /* Raider */,
  "tank" /* Tank */,
  "boss" /* Boss */
];
var MP_MATCH_DURATION = 240;
var MP_COUNTDOWN_DURATION = 3;
var MP_INITIAL_LIVES = 20;
var MP_INITIAL_DEFENDER_GOLD = 240;
var MP_INITIAL_DEFENDER_INCOME = 4.2;
var MP_INITIAL_ATTACKER_ESSENCE = 160;
var MP_INITIAL_ATTACKER_INCOME = 9.5;
var MP_MAX_ACTIVE_ENEMIES = 65;
var MP_SEND_QUEUE_MAX = 24;
var MP_BARRAGE_COST = 55;
var MP_BARRAGE_COOLDOWN = 16;
var MP_BARRAGE_RADIUS = 1.65;
var MP_BARRAGE_DAMAGE = 52;
var MP_HASTE_COST = 55;
var MP_HASTE_COOLDOWN = 16;
var MP_HASTE_DURATION = 4.5;
var MP_HASTE_MULTIPLIER = 1.48;
var MP_BREACH_ESSENCE_PER_LIFE = 20;
function getBreachEssenceReward(livesCost) {
  return Math.max(0, Math.round(livesCost * MP_BREACH_ESSENCE_PER_LIFE));
}
function getSiegePhase(elapsedSec) {
  if (elapsedSec < 45) {
    return { phase: 1, label: "Skirmish", hpScale: 1, defenderIncomeBonus: 0, attackerIncomeBonus: 0 };
  }
  if (elapsedSec < 105) {
    return { phase: 2, label: "Siege", hpScale: 1.22, defenderIncomeBonus: 2, attackerIncomeBonus: 2.5 };
  }
  if (elapsedSec < 170) {
    return { phase: 3, label: "Onslaught", hpScale: 1.5, defenderIncomeBonus: 4.5, attackerIncomeBonus: 5.5 };
  }
  return { phase: 4, label: "Sudden Death", hpScale: 1.85, defenderIncomeBonus: 8, attackerIncomeBonus: 9.5 };
}
function computeRoomCode(rng = Math.random) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 4; i++) {
    code += alphabet[Math.floor(rng() * alphabet.length)];
  }
  return code;
}
function sanitizeRoomCode(raw) {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4);
}
function sanitizePlayerName(raw, fallback) {
  const trimmed = raw.trim().replace(/\s+/g, " ").slice(0, 18);
  return trimmed.length > 0 ? trimmed : fallback;
}
function isValidTowerType(value) {
  return value === "archer" /* Archer */ || value === "mortar" /* Mortar */ || value === "frost" /* Frost */;
}
function isValidEnemyType(value) {
  return value === "swarmer" /* Swarmer */ || value === "raider" /* Raider */ || value === "tank" /* Tank */ || value === "boss" /* Boss */;
}
function clampWorldCoord(x, y) {
  const maxX = GRID_COLS * TILE_SIZE;
  const maxY = GRID_ROWS * TILE_SIZE;
  return {
    x: Math.max(0, Math.min(maxX, x)),
    y: Math.max(0, Math.min(maxY, y))
  };
}
var MP_EMOTES = {
  nice_maze: { id: "nice_maze", shortLabel: "Nice!", label: "Nice maze!" },
  hold_gate: { id: "hold_gate", shortLabel: "Hold!", label: "Hold the gate!" },
  incoming: { id: "incoming", shortLabel: "Push!", label: "Incoming wave!" },
  gg: { id: "gg", shortLabel: "GG!", label: "Good game!" }
};
var MP_EMOTE_COOLDOWN_MS = 1500;
function isValidEmoteId(value) {
  return value === "nice_maze" || value === "hold_gate" || value === "incoming" || value === "gg";
}
function swapSeriesScores(defenderWins, attackerWins, swapSides) {
  return swapSides ? { defenderWins: attackerWins, attackerWins: defenderWins } : { defenderWins, attackerWins };
}
function isValidMapId(value) {
  return value === "valley" || value === "twin_pillars" || value === "canyon" || value === "fortress_pass" || value === "crossroads";
}
function shouldStartMutualRematch(defenderVote, attackerVote) {
  if (!defenderVote || !attackerVote) {
    return { start: false, swapSides: false };
  }
  return {
    start: true,
    swapSides: defenderVote.swapSides && attackerVote.swapSides
  };
}

// src/world/grid.ts
function cellToWorld(col, row) {
  return {
    x: (col + 0.5) * TILE_SIZE,
    y: (row + 0.5) * TILE_SIZE
  };
}
function worldToCell(x, y) {
  return {
    col: Math.floor(x / TILE_SIZE),
    row: Math.floor(y / TILE_SIZE)
  };
}
function inBounds(col, row, cols = GRID_COLS, rows = GRID_ROWS) {
  return col >= 0 && col < cols && row >= 0 && row < rows;
}
function createRng(seed) {
  let s = seed | 0;
  return () => {
    s = s + 1831565813 | 0;
    let t = Math.imul(s ^ s >>> 15, 1 | s);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function addBaseRimProps(props, nextId, rng, biome) {
  const treeA = biome === "twin_pillars" || biome === "fortress_pass" ? "autumn_tree" : biome === "canyon" || biome === "crossroads" ? "pineSpruce" : "pineA";
  const treeB = biome === "twin_pillars" || biome === "fortress_pass" ? "cypress" : biome === "canyon" || biome === "crossroads" ? "pineB" : "pineB";
  const treeC = biome === "twin_pillars" || biome === "fortress_pass" ? "autumn_tree" : biome === "canyon" || biome === "crossroads" ? "pineSpruce" : "oak";
  const rimSpots = [
    // North forest border
    { col: 0, row: 1, kind: treeA, ox: -4, oy: -4, sc: 1.08 },
    { col: 1, row: 1, kind: treeB, ox: 6, oy: -10, sc: 0.96 },
    { col: 2, row: 1, kind: treeC, ox: 0, oy: -16, sc: 0.88 },
    { col: 3, row: 1, kind: treeA, ox: -6, oy: -12, sc: 0.82 },
    { col: 3, row: 1, kind: "shrub", ox: 14, oy: -8, sc: 0.84 },
    { col: 8, row: 1, kind: treeB, ox: 4, oy: -16, sc: 0.86 },
    { col: 10, row: 1, kind: treeC, ox: 0, oy: -18, sc: 0.9 },
    { col: 12, row: 1, kind: treeA, ox: -2, oy: -16, sc: 0.84 },
    { col: 17, row: 1, kind: treeB, ox: 8, oy: -14, sc: 0.88 },
    { col: 18, row: 1, kind: "shrub", ox: -12, oy: -10, sc: 0.86 },
    { col: 19, row: 1, kind: treeA, ox: 2, oy: -14, sc: 0.92 },
    { col: 20, row: 1, kind: treeC, ox: 4, oy: -10, sc: 0.98 },
    { col: 21, row: 1, kind: treeB, ox: 4, oy: -6, sc: 1.08 },
    // West & East border groves
    { col: 0, row: 2, kind: treeB, ox: -12, oy: -2, sc: 0.98 },
    { col: 0, row: 3, kind: treeA, ox: -14, oy: 0, sc: 0.88 },
    { col: 0, row: 3, kind: "shrub", ox: 6, oy: -8, sc: 0.82 },
    { col: 0, row: 7, kind: treeC, ox: -12, oy: 4, sc: 0.92 },
    { col: 0, row: 8, kind: "shrub", ox: 4, oy: 6, sc: 0.8 },
    { col: 0, row: 9, kind: treeA, ox: -10, oy: 4, sc: 0.98 },
    { col: 0, row: 10, kind: treeB, ox: -4, oy: 8, sc: 1.08 },
    { col: 21, row: 2, kind: treeA, ox: 12, oy: -2, sc: 0.98 },
    { col: 21, row: 3, kind: "shrub", ox: -6, oy: 6, sc: 0.82 },
    { col: 21, row: 4, kind: treeB, ox: 14, oy: 2, sc: 0.9 },
    { col: 21, row: 8, kind: treeC, ox: 12, oy: 4, sc: 0.94 },
    { col: 21, row: 9, kind: "shrub", ox: -4, oy: 8, sc: 0.84 },
    { col: 21, row: 10, kind: treeA, ox: 4, oy: 8, sc: 1.06 },
    // South forest border
    { col: 2, row: 10, kind: treeB, ox: -2, oy: 16, sc: 0.9 },
    { col: 3, row: 10, kind: "shrub", ox: 12, oy: 14, sc: 0.82 },
    { col: 4, row: 10, kind: "stump", ox: 2, oy: 18, sc: 0.92 },
    { col: 6, row: 10, kind: treeC, ox: 0, oy: 18, sc: 0.9 },
    { col: 14, row: 10, kind: treeA, ox: -4, oy: 18, sc: 0.9 },
    { col: 15, row: 10, kind: "log", ox: 6, oy: 17, sc: 0.88 },
    { col: 16, row: 10, kind: treeB, ox: 4, oy: 16, sc: 0.88 },
    { col: 18, row: 10, kind: treeC, ox: 0, oy: 16, sc: 0.94 },
    { col: 19, row: 10, kind: "shrub", ox: 8, oy: 14, sc: 0.88 }
  ];
  for (const s of rimSpots) {
    props.push({
      id: nextId(),
      kind: s.kind,
      col: s.col,
      row: s.row,
      offsetX: s.ox ?? 0,
      offsetY: s.oy ?? 0,
      rotation: rng() * Math.PI * 2,
      scale: s.sc ?? 1
    });
  }
}
function createValleyMap() {
  const cols = GRID_COLS;
  const rows = GRID_ROWS;
  const tiles = Array.from(
    { length: rows },
    () => Array.from({ length: cols }, () => 0 /* Grass */)
  );
  for (let c = 0; c < cols; c++) {
    tiles[0][c] = 2 /* Water */;
    if (c >= 4 && c <= 7 || c >= 13 && c <= 16) {
      tiles[1][c] = 2 /* Water */;
    }
  }
  for (let c = 0; c < cols; c++) {
    tiles[rows - 1][c] = 2 /* Water */;
    if (c >= 8 && c <= 12) {
      tiles[rows - 2][c] = 2 /* Water */;
    }
  }
  const rockCells = [
    { col: 7, row: 4 },
    { col: 14, row: 7 },
    { col: 11, row: 5 }
  ];
  for (const r of rockCells) {
    tiles[r.row][r.col] = 3 /* Rock */;
  }
  const spawn = { col: 1, row: 5 };
  const base = { col: 20, row: 6 };
  tiles[spawn.row][0] = 1 /* Path */;
  tiles[spawn.row][spawn.col] = 4 /* Spawn */;
  tiles[base.row][base.col] = 5 /* Base */;
  tiles[base.row][cols - 1] = 1 /* Path */;
  tiles[spawn.row][2] = 1 /* Path */;
  tiles[base.row][19] = 1 /* Path */;
  const rng = createRng(42077);
  const props = [];
  let propId = 1;
  const nextId = () => propId++;
  for (const r of rockCells) {
    props.push({
      id: nextId(),
      kind: "boulder",
      col: r.col,
      row: r.row,
      offsetX: 0,
      offsetY: 0,
      rotation: rng() * Math.PI * 2,
      scale: 1.04
    });
  }
  addBaseRimProps(props, nextId, rng, "valley");
  const extraProps = [
    { col: 1, row: 4, kind: "lantern", ox: 18, oy: 12, sc: 1 },
    { col: 1, row: 6, kind: "lantern", ox: 18, oy: -12, sc: 1 },
    { col: 0, row: 4, kind: "banner_red", ox: 18, oy: 14, sc: 1.02 },
    { col: 0, row: 6, kind: "banner_red", ox: 18, oy: -14, sc: 1.02 },
    { col: 20, row: 5, kind: "lantern", ox: -22, oy: 14, sc: 1 },
    { col: 20, row: 7, kind: "lantern", ox: -22, oy: -14, sc: 1 },
    { col: 21, row: 5, kind: "banner_blue", ox: -16, oy: 12, sc: 1.05 },
    { col: 21, row: 7, kind: "banner_blue", ox: -16, oy: -12, sc: 1.05 },
    { col: 4, row: 1, kind: "reeds", ox: -18, oy: 18, sc: 0.98 },
    { col: 6, row: 2, kind: "reeds", ox: 10, oy: -20, sc: 0.85 },
    { col: 7, row: 1, kind: "reeds", ox: 18, oy: 18, sc: 0.94 },
    { col: 13, row: 1, kind: "reeds", ox: -18, oy: 18, sc: 0.98 },
    { col: 15, row: 2, kind: "reeds", ox: -6, oy: -20, sc: 0.86 },
    { col: 16, row: 1, kind: "reeds", ox: 18, oy: 18, sc: 0.9 },
    { col: 8, row: 10, kind: "reeds", ox: -18, oy: -16, sc: 0.95 },
    { col: 10, row: 9, kind: "reeds", ox: 4, oy: 20, sc: 0.86 },
    { col: 12, row: 10, kind: "reeds", ox: 18, oy: -16, sc: 0.98 },
    { col: 5, row: 2, kind: "log", ox: -2, oy: -18, sc: 0.88 },
    { col: 17, row: 10, kind: "stump", ox: 8, oy: 14, sc: 0.82 },
    { col: 9, row: 1, kind: "oak", ox: -6, oy: -15, sc: 0.78 }
  ];
  for (const s of extraProps) {
    props.push({
      id: nextId(),
      kind: s.kind,
      col: s.col,
      row: s.row,
      offsetX: s.ox ?? 0,
      offsetY: s.oy ?? 0,
      rotation: rng() * Math.PI * 2,
      scale: s.sc ?? 1
    });
  }
  return { id: "valley", cols, rows, tiles, spawn, base, props };
}
function createTwinPillarsMap() {
  const cols = GRID_COLS;
  const rows = GRID_ROWS;
  const tiles = Array.from(
    { length: rows },
    () => Array.from({ length: cols }, () => 0 /* Grass */)
  );
  for (let c = 0; c < cols; c++) {
    tiles[0][c] = 2 /* Water */;
    tiles[rows - 1][c] = 2 /* Water */;
    if (c >= 9 && c <= 12) {
      tiles[1][c] = 2 /* Water */;
      tiles[rows - 2][c] = 2 /* Water */;
    }
  }
  const rockCells = [
    { col: 7, row: 3 },
    { col: 7, row: 8 },
    { col: 14, row: 3 },
    { col: 14, row: 8 },
    { col: 10, row: 5 },
    { col: 11, row: 6 }
  ];
  for (const r of rockCells) {
    tiles[r.row][r.col] = 3 /* Rock */;
  }
  const spawn = { col: 1, row: 6 };
  const base = { col: 20, row: 5 };
  tiles[spawn.row][0] = 1 /* Path */;
  tiles[spawn.row][spawn.col] = 4 /* Spawn */;
  tiles[spawn.row][2] = 1 /* Path */;
  tiles[base.row][base.col] = 5 /* Base */;
  tiles[base.row][cols - 1] = 1 /* Path */;
  tiles[base.row][19] = 1 /* Path */;
  const rng = createRng(88421);
  const props = [];
  let propId = 1;
  const nextId = () => propId++;
  for (const r of rockCells) {
    props.push({
      id: nextId(),
      kind: "pillar",
      col: r.col,
      row: r.row,
      offsetX: 0,
      offsetY: 0,
      rotation: 0,
      scale: r.col === 10 || r.col === 11 ? 1.06 : 0.98
    });
  }
  addBaseRimProps(props, nextId, rng, "twin_pillars");
  const extraProps = [
    { col: 1, row: 5, kind: "brazier", ox: 18, oy: 12, sc: 1 },
    { col: 1, row: 7, kind: "brazier", ox: 18, oy: -12, sc: 1 },
    { col: 0, row: 5, kind: "banner_red", ox: 18, oy: 14, sc: 1.04 },
    { col: 0, row: 7, kind: "banner_red", ox: 18, oy: -14, sc: 1.04 },
    { col: 20, row: 4, kind: "brazier", ox: -22, oy: 14, sc: 1 },
    { col: 20, row: 6, kind: "brazier", ox: -22, oy: -14, sc: 1 },
    { col: 21, row: 4, kind: "banner_blue", ox: -16, oy: 12, sc: 1.06 },
    { col: 21, row: 6, kind: "banner_blue", ox: -16, oy: -12, sc: 1.06 },
    { col: 9, row: 1, kind: "reeds", ox: -16, oy: 18, sc: 0.92 },
    { col: 12, row: 1, kind: "reeds", ox: 16, oy: 18, sc: 0.94 },
    { col: 9, row: 10, kind: "reeds", ox: -16, oy: -16, sc: 0.92 },
    { col: 12, row: 10, kind: "reeds", ox: 16, oy: -16, sc: 0.94 },
    { col: 6, row: 1, kind: "cypress", ox: 8, oy: -14, sc: 0.98 },
    { col: 15, row: 1, kind: "cypress", ox: -8, oy: -14, sc: 0.98 },
    { col: 5, row: 10, kind: "cypress", ox: 4, oy: 16, sc: 0.95 },
    { col: 17, row: 10, kind: "cypress", ox: -4, oy: 16, sc: 0.95 },
    { col: 8, row: 1, kind: "brazier", ox: -18, oy: -4, sc: 0.85 },
    { col: 13, row: 10, kind: "brazier", ox: 18, oy: 6, sc: 0.85 }
  ];
  for (const s of extraProps) {
    props.push({
      id: nextId(),
      kind: s.kind,
      col: s.col,
      row: s.row,
      offsetX: s.ox ?? 0,
      offsetY: s.oy ?? 0,
      rotation: rng() * Math.PI * 2,
      scale: s.sc ?? 1
    });
  }
  return { id: "twin_pillars", cols, rows, tiles, spawn, base, props };
}
function createCanyonMap() {
  const cols = GRID_COLS;
  const rows = GRID_ROWS;
  const tiles = Array.from(
    { length: rows },
    () => Array.from({ length: cols }, () => 0 /* Grass */)
  );
  for (let c = 0; c < cols; c++) {
    tiles[0][c] = 2 /* Water */;
    tiles[rows - 1][c] = 2 /* Water */;
  }
  for (let c = 9; c <= 12; c++) {
    tiles[4][c] = 2 /* Water */;
    tiles[5][c] = 2 /* Water */;
    tiles[6][c] = 2 /* Water */;
    tiles[7][c] = 2 /* Water */;
  }
  const rockCells = [
    { col: 5, row: 2 },
    { col: 5, row: 9 },
    { col: 16, row: 2 },
    { col: 16, row: 9 }
  ];
  for (const r of rockCells) {
    tiles[r.row][r.col] = 3 /* Rock */;
  }
  const spawn = { col: 1, row: 5 };
  const base = { col: 20, row: 5 };
  tiles[spawn.row][0] = 1 /* Path */;
  tiles[spawn.row][spawn.col] = 4 /* Spawn */;
  tiles[spawn.row][2] = 1 /* Path */;
  tiles[base.row][base.col] = 5 /* Base */;
  tiles[base.row][cols - 1] = 1 /* Path */;
  tiles[base.row][19] = 1 /* Path */;
  const rng = createRng(19307);
  const props = [];
  let propId = 1;
  const nextId = () => propId++;
  for (const r of rockCells) {
    props.push({
      id: nextId(),
      kind: "canyon_rock",
      col: r.col,
      row: r.row,
      offsetX: 0,
      offsetY: 0,
      rotation: rng() * Math.PI * 2,
      scale: 1.04
    });
  }
  addBaseRimProps(props, nextId, rng, "canyon");
  const extraProps = [
    { col: 1, row: 4, kind: "brazier", ox: 18, oy: 12, sc: 1 },
    { col: 1, row: 6, kind: "brazier", ox: 18, oy: -12, sc: 1 },
    { col: 0, row: 4, kind: "banner_red", ox: 18, oy: 14, sc: 1.02 },
    { col: 0, row: 6, kind: "banner_red", ox: 18, oy: -14, sc: 1.02 },
    { col: 20, row: 4, kind: "brazier", ox: -22, oy: 14, sc: 1 },
    { col: 20, row: 6, kind: "brazier", ox: -22, oy: -14, sc: 1 },
    { col: 21, row: 4, kind: "banner_blue", ox: -16, oy: 12, sc: 1.05 },
    { col: 21, row: 6, kind: "banner_blue", ox: -16, oy: -12, sc: 1.05 },
    // Lush reeds & lantern beacons hugging the central gorge basin edges (never blocking buildable cells)
    { col: 9, row: 4, kind: "reeds", ox: -14, oy: -16, sc: 1 },
    { col: 10, row: 4, kind: "reeds", ox: 4, oy: -18, sc: 0.92 },
    { col: 12, row: 4, kind: "reeds", ox: 16, oy: -14, sc: 0.96 },
    { col: 9, row: 7, kind: "reeds", ox: -14, oy: 16, sc: 0.98 },
    { col: 11, row: 7, kind: "reeds", ox: -2, oy: 18, sc: 0.92 },
    { col: 12, row: 7, kind: "reeds", ox: 16, oy: 16, sc: 1 },
    { col: 9, row: 5, kind: "reeds", ox: -20, oy: 8, sc: 0.88 },
    { col: 12, row: 6, kind: "reeds", ox: 20, oy: -8, sc: 0.9 },
    // Scenic gorge moss logs & border spruce accents
    { col: 4, row: 1, kind: "pineSpruce", ox: 4, oy: -16, sc: 0.88 },
    { col: 7, row: 1, kind: "log", ox: -8, oy: -14, sc: 0.9 },
    { col: 15, row: 1, kind: "pineSpruce", ox: 6, oy: -16, sc: 0.88 },
    { col: 11, row: 10, kind: "log", ox: -4, oy: 18, sc: 0.92 },
    { col: 8, row: 10, kind: "pineSpruce", ox: -2, oy: 18, sc: 0.86 }
  ];
  for (const s of extraProps) {
    props.push({
      id: nextId(),
      kind: s.kind,
      col: s.col,
      row: s.row,
      offsetX: s.ox ?? 0,
      offsetY: s.oy ?? 0,
      rotation: rng() * Math.PI * 2,
      scale: s.sc ?? 1
    });
  }
  return { id: "canyon", cols, rows, tiles, spawn, base, props };
}
function createFortressPassMap() {
  const cols = GRID_COLS;
  const rows = GRID_ROWS;
  const tiles = Array.from(
    { length: rows },
    () => Array.from({ length: cols }, () => 0 /* Grass */)
  );
  for (let c = 0; c < cols; c++) {
    tiles[0][c] = 2 /* Water */;
    tiles[rows - 1][c] = 2 /* Water */;
  }
  const rockCells = [
    // West canyon spur hanging from north bank
    { col: 6, row: 2 },
    { col: 6, row: 3 },
    { col: 6, row: 4 },
    { col: 6, row: 5 },
    { col: 6, row: 6 },
    // Center oasis rock island
    { col: 11, row: 5 },
    // East canyon spur rising from south bank
    { col: 15, row: 5 },
    { col: 15, row: 6 },
    { col: 15, row: 7 },
    { col: 15, row: 8 },
    { col: 15, row: 9 }
  ];
  for (const r of rockCells) {
    tiles[r.row][r.col] = 3 /* Rock */;
  }
  const spawn = { col: 1, row: 3 };
  const base = { col: 20, row: 8 };
  tiles[spawn.row][0] = 1 /* Path */;
  tiles[spawn.row][spawn.col] = 4 /* Spawn */;
  tiles[spawn.row][2] = 1 /* Path */;
  tiles[base.row][base.col] = 5 /* Base */;
  tiles[base.row][cols - 1] = 1 /* Path */;
  tiles[base.row][19] = 1 /* Path */;
  const rng = createRng(63109);
  const props = [];
  let propId = 1;
  const nextId = () => propId++;
  for (const r of rockCells) {
    props.push({
      id: nextId(),
      kind: r.col === 11 ? "pillar" : "boulder",
      col: r.col,
      row: r.row,
      offsetX: 0,
      offsetY: 0,
      rotation: r.col === 11 ? 0 : rng() * Math.PI * 2,
      scale: r.col === 11 ? 1.08 : 0.96
    });
  }
  addBaseRimProps(props, nextId, rng, "fortress_pass");
  const extraProps = [
    { col: 1, row: 2, kind: "brazier", ox: 18, oy: 12, sc: 1 },
    { col: 1, row: 4, kind: "brazier", ox: 18, oy: -12, sc: 1 },
    { col: 0, row: 2, kind: "banner_red", ox: 18, oy: 14, sc: 1.04 },
    { col: 0, row: 4, kind: "banner_red", ox: 18, oy: -14, sc: 1.04 },
    { col: 20, row: 7, kind: "brazier", ox: -22, oy: 14, sc: 1 },
    { col: 20, row: 9, kind: "brazier", ox: -22, oy: -14, sc: 1 },
    { col: 21, row: 7, kind: "banner_blue", ox: -16, oy: 12, sc: 1.06 },
    { col: 21, row: 9, kind: "banner_blue", ox: -16, oy: -12, sc: 1.06 },
    { col: 6, row: 7, kind: "brazier", ox: 0, oy: -12, sc: 0.86 },
    { col: 15, row: 4, kind: "brazier", ox: 0, oy: 12, sc: 0.86 },
    { col: 11, row: 1, kind: "cypress", ox: 0, oy: -14, sc: 0.94 },
    { col: 11, row: 10, kind: "cypress", ox: 0, oy: 16, sc: 0.94 }
  ];
  for (const s of extraProps) {
    props.push({
      id: nextId(),
      kind: s.kind,
      col: s.col,
      row: s.row,
      offsetX: s.ox ?? 0,
      offsetY: s.oy ?? 0,
      rotation: rng() * Math.PI * 2,
      scale: s.sc ?? 1
    });
  }
  return { id: "fortress_pass", cols, rows, tiles, spawn, base, props };
}
function createCrossroadsMap() {
  const cols = GRID_COLS;
  const rows = GRID_ROWS;
  const tiles = Array.from(
    { length: rows },
    () => Array.from({ length: cols }, () => 0 /* Grass */)
  );
  for (let c = 0; c < cols; c++) {
    tiles[0][c] = 2 /* Water */;
    tiles[rows - 1][c] = 2 /* Water */;
  }
  for (let c = 8; c <= 10; c++) {
    tiles[3][c] = 2 /* Water */;
    tiles[4][c] = 2 /* Water */;
  }
  for (let c = 11; c <= 13; c++) {
    tiles[7][c] = 2 /* Water */;
    tiles[8][c] = 2 /* Water */;
  }
  const rockCells = [
    { col: 5, row: 5 },
    { col: 10, row: 6 },
    { col: 11, row: 5 },
    { col: 16, row: 6 }
  ];
  for (const r of rockCells) {
    tiles[r.row][r.col] = 3 /* Rock */;
  }
  const spawn = { col: 1, row: 6 };
  const base = { col: 20, row: 5 };
  tiles[spawn.row][0] = 1 /* Path */;
  tiles[spawn.row][spawn.col] = 4 /* Spawn */;
  tiles[spawn.row][2] = 1 /* Path */;
  tiles[base.row][base.col] = 5 /* Base */;
  tiles[base.row][cols - 1] = 1 /* Path */;
  tiles[base.row][19] = 1 /* Path */;
  const rng = createRng(99527);
  const props = [];
  let propId = 1;
  const nextId = () => propId++;
  for (const r of rockCells) {
    props.push({
      id: nextId(),
      kind: "canyon_rock",
      col: r.col,
      row: r.row,
      offsetX: 0,
      offsetY: 0,
      rotation: rng() * Math.PI * 2,
      scale: r.col === 10 || r.col === 11 ? 1.06 : 1
    });
  }
  addBaseRimProps(props, nextId, rng, "crossroads");
  const extraProps = [
    { col: 1, row: 5, kind: "brazier", ox: 18, oy: 12, sc: 1.04 },
    { col: 1, row: 7, kind: "brazier", ox: 18, oy: -12, sc: 1.04 },
    { col: 0, row: 5, kind: "banner_red", ox: 18, oy: 14, sc: 1.04 },
    { col: 0, row: 7, kind: "banner_red", ox: 18, oy: -14, sc: 1.04 },
    { col: 20, row: 4, kind: "brazier", ox: -22, oy: 14, sc: 1.04 },
    { col: 20, row: 6, kind: "brazier", ox: -22, oy: -14, sc: 1.04 },
    { col: 21, row: 4, kind: "banner_blue", ox: -16, oy: 12, sc: 1.06 },
    { col: 21, row: 6, kind: "banner_blue", ox: -16, oy: -12, sc: 1.06 },
    { col: 7, row: 3, kind: "brazier", ox: 16, oy: -4, sc: 0.88 },
    { col: 14, row: 8, kind: "brazier", ox: -16, oy: 4, sc: 0.88 }
  ];
  for (const s of extraProps) {
    props.push({
      id: nextId(),
      kind: s.kind,
      col: s.col,
      row: s.row,
      offsetX: s.ox ?? 0,
      offsetY: s.oy ?? 0,
      rotation: rng() * Math.PI * 2,
      scale: s.sc ?? 1
    });
  }
  return { id: "crossroads", cols, rows, tiles, spawn, base, props };
}
function createMapById(mapId) {
  if (mapId === "twin_pillars") return createTwinPillarsMap();
  if (mapId === "canyon") return createCanyonMap();
  if (mapId === "fortress_pass") return createFortressPassMap();
  if (mapId === "crossroads") return createCrossroadsMap();
  return createValleyMap();
}

// src/world/pathfinding.ts
var DIRS = [
  { col: 1, row: 0 },
  { col: -1, row: 0 },
  { col: 0, row: 1 },
  { col: 0, row: -1 }
];
function cellKey(col, row) {
  return row * 1e3 + col;
}
function isBlockedCell(map, col, row, occupiedSet, extraBlocked) {
  if (!inBounds(col, row, map.cols, map.rows)) return true;
  if (extraBlocked && extraBlocked.col === col && extraBlocked.row === row) return true;
  const t = map.tiles[row][col];
  if (t === 2 /* Water */ || t === 3 /* Rock */) return true;
  if (t === 4 /* Spawn */ || t === 5 /* Base */) return false;
  return occupiedSet.has(cellKey(col, row));
}
function computeDistanceField(map, occupiedSet, extraBlocked) {
  const dist = Array.from(
    { length: map.rows },
    () => Array.from({ length: map.cols }, () => -1)
  );
  const queueCol = new Int16Array(map.cols * map.rows);
  const queueRow = new Int16Array(map.cols * map.rows);
  let head = 0;
  let tail = 0;
  const { col: bc, row: br } = map.base;
  if (extraBlocked && extraBlocked.col === bc && extraBlocked.row === br) {
    return dist;
  }
  dist[br][bc] = 0;
  queueCol[tail] = bc;
  queueRow[tail] = br;
  tail++;
  while (head < tail) {
    const c = queueCol[head];
    const r = queueRow[head];
    head++;
    const nextD = dist[r][c] + 1;
    for (let i = 0; i < 4; i++) {
      const nc = c + DIRS[i].col;
      const nr = r + DIRS[i].row;
      if (nc < 0 || nc >= map.cols || nr < 0 || nr >= map.rows) continue;
      if (dist[nr][nc] !== -1) continue;
      if (isBlockedCell(map, nc, nr, occupiedSet, extraBlocked)) continue;
      dist[nr][nc] = nextD;
      queueCol[tail] = nc;
      queueRow[tail] = nr;
      tail++;
    }
  }
  return dist;
}
function findPath(map, start, goal, occupiedSet, extraBlocked) {
  if (isBlockedCell(map, start.col, start.row, occupiedSet, extraBlocked)) return null;
  if (isBlockedCell(map, goal.col, goal.row, occupiedSet, extraBlocked)) return null;
  if (start.col === goal.col && start.row === goal.row) return [start];
  const size = map.cols * map.rows;
  const idx = (c, r) => r * map.cols + c;
  const gScore = new Float32Array(size);
  gScore.fill(Infinity);
  const fScore = new Float32Array(size);
  fScore.fill(Infinity);
  const cameFrom = new Int32Array(size);
  cameFrom.fill(-1);
  const closed = new Uint8Array(size);
  const inOpen = new Uint8Array(size);
  const open = [];
  const startIdx = idx(start.col, start.row);
  const goalIdx = idx(goal.col, goal.row);
  gScore[startIdx] = 0;
  fScore[startIdx] = Math.abs(goal.col - start.col) + Math.abs(goal.row - start.row);
  open.push(startIdx);
  inOpen[startIdx] = 1;
  while (open.length > 0) {
    let bestPos = 0;
    let bestIdx = open[0];
    let bestF = fScore[bestIdx];
    for (let i = 1; i < open.length; i++) {
      const candidate = open[i];
      if (fScore[candidate] < bestF) {
        bestF = fScore[candidate];
        bestIdx = candidate;
        bestPos = i;
      }
    }
    if (bestIdx === goalIdx) {
      const path2 = [];
      let cur = bestIdx;
      while (cur !== -1) {
        const c = cur % map.cols;
        const r = (cur - c) / map.cols;
        path2.push({ col: c, row: r });
        cur = cameFrom[cur];
      }
      path2.reverse();
      return path2;
    }
    open[bestPos] = open[open.length - 1];
    open.pop();
    inOpen[bestIdx] = 0;
    closed[bestIdx] = 1;
    const cc = bestIdx % map.cols;
    const cr = (bestIdx - cc) / map.cols;
    const prev = cameFrom[bestIdx];
    const prevDc = prev === -1 ? 1 : cc - prev % map.cols;
    const prevDr = prev === -1 ? 0 : cr - (prev - prev % map.cols) / map.cols;
    for (let i = 0; i < 4; i++) {
      const dc = DIRS[i].col;
      const dr = DIRS[i].row;
      const nc = cc + dc;
      const nr = cr + dr;
      if (nc < 0 || nc >= map.cols || nr < 0 || nr >= map.rows) continue;
      if (isBlockedCell(map, nc, nr, occupiedSet, extraBlocked)) continue;
      const nIdx = idx(nc, nr);
      if (closed[nIdx]) continue;
      const turnPenalty = dc === prevDc && dr === prevDr ? 0 : 0.01;
      const tentativeG = gScore[bestIdx] + 1 + turnPenalty;
      if (tentativeG < gScore[nIdx]) {
        cameFrom[nIdx] = bestIdx;
        gScore[nIdx] = tentativeG;
        const h = Math.abs(goal.col - nc) + Math.abs(goal.row - nr);
        fScore[nIdx] = tentativeG + h;
        if (!inOpen[nIdx]) {
          open.push(nIdx);
          inOpen[nIdx] = 1;
        }
      }
    }
  }
  return null;
}
function validateTowerPlacement(map, target, occupiedSet, enemyCells) {
  if (!inBounds(target.col, target.row, map.cols, map.rows)) {
    return { valid: false, reason: "out_of_bounds", previewPath: null };
  }
  if (target.col <= 1 || target.col >= map.cols - 2 || map.tiles[target.row][target.col] !== 0 /* Grass */) {
    return { valid: false, reason: "unbuildable", previewPath: null };
  }
  if (occupiedSet.has(cellKey(target.col, target.row))) {
    return { valid: false, reason: "occupied", previewPath: null };
  }
  for (const ec of enemyCells) {
    if (ec.col === target.col && ec.row === target.row) {
      return { valid: false, reason: "enemy_on_tile", previewPath: null };
    }
  }
  const distField = computeDistanceField(map, occupiedSet, target);
  if (distField[map.spawn.row][map.spawn.col] === -1) {
    return { valid: false, reason: "blocks_spawn", previewPath: null };
  }
  for (const ec of enemyCells) {
    if (!inBounds(ec.col, ec.row, map.cols, map.rows) || distField[ec.row][ec.col] === -1) {
      return { valid: false, reason: "blocks_enemy", previewPath: null };
    }
  }
  const previewPath = findPath(map, map.spawn, map.base, occupiedSet, target);
  if (!previewPath) {
    return { valid: false, reason: "blocks_spawn", previewPath: null };
  }
  return { valid: true, previewPath };
}

// src/server/rooms.ts
var SIM_HZ = 20;
var SIM_DT = 1 / SIM_HZ;
var DISCONNECT_GRACE_MS = 3e4;
var EMPTY_ROOM_TTL_MS = 12e4;
var RoomInstance = class {
  constructor(code) {
    this.mapId = "valley";
    this.phase = "lobby";
    this.countdown = 0;
    this.defender = null;
    this.attacker = null;
    this.spectators = /* @__PURE__ */ new Set();
    this.winner = null;
    this.winReason = null;
    this.matchNumber = 1;
    this.defenderWins = 0;
    this.attackerWins = 0;
    this.defenderRematchVote = null;
    this.attackerRematchVote = null;
    this.createdAt = Date.now();
    this.lastActivityAt = Date.now();
    // Authoritative match state
    this.map = createMapById("valley");
    this.tick = 0;
    this.elapsed = 0;
    this.siegePhase = 1;
    this.lives = MP_INITIAL_LIVES;
    this.defenderGold = MP_INITIAL_DEFENDER_GOLD;
    this.attackerEssence = MP_INITIAL_ATTACKER_ESSENCE;
    this.attackerBonusIncome = 0;
    this.barrageCooldown = 0;
    this.hasteCooldown = 0;
    this.hasteActiveTimer = 0;
    this.nextEntityId = 1;
    this.towers = [];
    this.occupiedCells = /* @__PURE__ */ new Set();
    this.enemies = [];
    this.projectiles = [];
    this.spawnQueue = [];
    this.currentPath = [];
    this.distanceField = [];
    this.pendingEvents = [];
    this.stats = {
      towersBuilt: 0,
      unitsSent: 0,
      enemiesDefeated: 0,
      totalDefenderGold: MP_INITIAL_DEFENDER_GOLD,
      totalAttackerEssence: MP_INITIAL_ATTACKER_ESSENCE,
      peakPathLength: 0
    };
    this.code = code;
    this.resetMatchWorld();
  }
  getSeat(role) {
    return role === "defender" ? this.defender : this.attacker;
  }
  setSeat(role, seat) {
    if (role === "defender") this.defender = seat;
    else this.attacker = seat;
  }
  getConnectedCount() {
    return (this.defender?.ws ? 1 : 0) + (this.attacker?.ws ? 1 : 0);
  }
  isOpenForQuickMatch() {
    return this.phase === "lobby" && (!this.defender || !this.attacker);
  }
  findSeatByToken(token) {
    if (this.defender?.token === token) return this.defender;
    if (this.attacker?.token === token) return this.attacker;
    return null;
  }
  toSummary() {
    const mapSeat = (seat) => seat ? {
      role: seat.role,
      name: seat.name,
      connected: seat.ws !== null,
      ready: seat.ready
    } : null;
    return {
      code: this.code,
      mapId: this.mapId,
      phase: this.phase,
      countdown: Math.max(0, this.countdown),
      defender: mapSeat(this.defender),
      attacker: mapSeat(this.attacker),
      spectatorCount: this.spectators.size,
      winner: this.winner,
      winReason: this.winReason,
      matchNumber: this.matchNumber,
      defenderWins: this.defenderWins,
      attackerWins: this.attackerWins,
      defenderRematchVote: this.defenderRematchVote,
      attackerRematchVote: this.attackerRematchVote
    };
  }
  toOpenListing() {
    const host = this.defender ?? this.attacker;
    if (!host || !host.ws) return null;
    const isJoinable = this.isOpenForQuickMatch();
    const isWatchable = this.phase === "playing" || this.phase === "countdown";
    if (!isJoinable && !isWatchable) return null;
    const playerNames = [];
    if (this.defender) playerNames.push(this.defender.name);
    if (this.attacker) playerNames.push(this.attacker.name);
    return {
      code: this.code,
      mapId: this.mapId,
      phase: this.phase,
      hostName: host.name,
      playerNames,
      openRole: isJoinable ? this.defender ? "attacker" : "defender" : null,
      spectatorCount: this.spectators.size,
      createdAt: this.createdAt
    };
  }
  setMap(mapId) {
    if (this.phase !== "lobby") return;
    if (this.mapId === mapId) return;
    this.mapId = mapId;
    this.resetMatchWorld();
    this.lastActivityAt = Date.now();
    this.broadcastRoom();
  }
  addSpectator(ws) {
    this.spectators.add(ws);
    this.lastActivityAt = Date.now();
    this.broadcastRoom();
  }
  removeSpectator(ws) {
    const removed = this.spectators.delete(ws);
    if (removed) {
      this.broadcastRoom();
    }
    return removed;
  }
  sendToSocket(ws, msg) {
    if (!ws || ws.readyState !== 1) return;
    try {
      ws.send(JSON.stringify(msg));
    } catch {
    }
  }
  sendTo(seat, msg) {
    this.sendToSocket(seat?.ws ?? null, msg);
  }
  broadcast(msg) {
    const payload = JSON.stringify(msg);
    if (this.defender?.ws && this.defender.ws.readyState === 1) {
      try {
        this.defender.ws.send(payload);
      } catch {
      }
    }
    if (this.attacker?.ws && this.attacker.ws.readyState === 1) {
      try {
        this.attacker.ws.send(payload);
      } catch {
      }
    }
    for (const spec of this.spectators) {
      if (spec.readyState === 1) {
        try {
          spec.send(payload);
        } catch {
        }
      }
    }
  }
  broadcastRoom() {
    this.broadcast({ type: "room_update", room: this.toSummary() });
  }
  assignSeat(ws, rawName, preferred) {
    let role;
    if (preferred === "defender" && !this.defender) role = "defender";
    else if (preferred === "attacker" && !this.attacker) role = "attacker";
    else if (!this.defender) role = "defender";
    else role = "attacker";
    const fallback = role === "defender" ? "Defender" : "Attacker";
    const seat = {
      token: crypto.randomBytes(12).toString("hex"),
      role,
      name: sanitizePlayerName(rawName, fallback),
      ready: false,
      ws,
      disconnectedAt: null,
      lastEmoteAt: 0
    };
    this.setSeat(role, seat);
    this.lastActivityAt = Date.now();
    return seat;
  }
  swapRole(role) {
    if (this.phase !== "lobby" && this.phase !== "ended") return;
    const mine = this.getSeat(role);
    if (!mine) return;
    const otherRole = role === "defender" ? "attacker" : "defender";
    const other = this.getSeat(otherRole);
    if (!other) {
      mine.role = otherRole;
      this.setSeat(otherRole, mine);
      this.setSeat(role, null);
    } else {
      mine.role = otherRole;
      other.role = role;
      this.setSeat(otherRole, mine);
      this.setSeat(role, other);
    }
    this.lastActivityAt = Date.now();
    this.broadcastRoom();
  }
  setReady(role, ready) {
    if (this.phase !== "lobby" && this.phase !== "countdown") return;
    const seat = this.getSeat(role);
    if (!seat) return;
    seat.ready = ready;
    this.lastActivityAt = Date.now();
    if (this.defender?.ready && this.attacker?.ready && this.defender.ws && this.attacker.ws) {
      if (this.phase === "lobby") {
        this.resetMatchWorld();
        this.phase = "countdown";
        this.countdown = MP_COUNTDOWN_DURATION;
      }
    } else if (this.phase === "countdown") {
      this.phase = "lobby";
      this.countdown = 0;
    }
    this.broadcastRoom();
  }
  voteRematch(role, swapSides) {
    if (this.phase !== "ended") return;
    if (!this.defender?.ws || !this.attacker?.ws) {
      this.phase = "lobby";
      this.defenderRematchVote = null;
      this.attackerRematchVote = null;
      this.broadcastRoom();
      return;
    }
    if (role === "defender") this.defenderRematchVote = { swapSides };
    else this.attackerRematchVote = { swapSides };
    this.lastActivityAt = Date.now();
    const check = shouldStartMutualRematch(this.defenderRematchVote, this.attackerRematchVote);
    if (!check.start) {
      this.broadcastRoom();
      return;
    }
    this.startRematch(check.swapSides);
  }
  startRematch(swapSides) {
    if (this.phase !== "ended") return;
    if (!this.defender?.ws || !this.attacker?.ws) {
      this.phase = "lobby";
      this.defenderRematchVote = null;
      this.attackerRematchVote = null;
      this.broadcastRoom();
      return;
    }
    if (swapSides) {
      const oldDef = this.defender;
      const oldAtk = this.attacker;
      oldDef.role = "attacker";
      oldAtk.role = "defender";
      this.defender = oldAtk;
      this.attacker = oldDef;
    }
    const swapped = swapSeriesScores(this.defenderWins, this.attackerWins, swapSides);
    this.defenderWins = swapped.defenderWins;
    this.attackerWins = swapped.attackerWins;
    this.matchNumber += 1;
    this.defenderRematchVote = null;
    this.attackerRematchVote = null;
    this.defender.ready = true;
    this.attacker.ready = true;
    this.winner = null;
    this.winReason = null;
    this.resetMatchWorld();
    this.phase = "countdown";
    this.countdown = MP_COUNTDOWN_DURATION;
    this.lastActivityAt = Date.now();
    this.sendTo(this.defender, {
      type: "joined",
      room: this.toSummary(),
      role: "defender",
      token: this.defender.token,
      snapshot: this.buildSnapshot()
    });
    this.sendTo(this.attacker, {
      type: "joined",
      room: this.toSummary(),
      role: "attacker",
      token: this.attacker.token,
      snapshot: this.buildSnapshot()
    });
    if (swapSides) {
      this.pendingEvents.push({
        kind: "toast",
        text: "Sides swapped! You are now Defender.",
        tone: "info",
        targetRole: "defender"
      });
      this.pendingEvents.push({
        kind: "toast",
        text: "Sides swapped! You are now Attacker.",
        tone: "info",
        targetRole: "attacker"
      });
    }
  }
  handleDisconnect(seat) {
    seat.ws = null;
    seat.disconnectedAt = Date.now();
    this.lastActivityAt = Date.now();
    if (this.phase === "countdown") {
      this.phase = "lobby";
      this.countdown = 0;
    }
    this.broadcastRoom();
  }
  handleLeave(seat) {
    if (this.phase === "playing" || this.phase === "countdown") {
      const otherRole = seat.role === "defender" ? "attacker" : "defender";
      this.setSeat(seat.role, null);
      if (this.getSeat(otherRole)) {
        this.endMatch(otherRole, "forfeit");
      } else {
        this.phase = "lobby";
      }
      return;
    }
    this.setSeat(seat.role, null);
    this.lastActivityAt = Date.now();
    this.broadcastRoom();
  }
  shouldCleanup(now) {
    if (this.getConnectedCount() === 0 && now - this.lastActivityAt > EMPTY_ROOM_TTL_MS) {
      return true;
    }
    return false;
  }
  resetMatchWorld() {
    this.map = createMapById(this.mapId);
    this.tick = 0;
    this.elapsed = 0;
    this.siegePhase = 1;
    this.lives = MP_INITIAL_LIVES;
    this.defenderGold = MP_INITIAL_DEFENDER_GOLD;
    this.attackerEssence = MP_INITIAL_ATTACKER_ESSENCE;
    this.attackerBonusIncome = 0;
    this.barrageCooldown = 0;
    this.hasteCooldown = 0;
    this.hasteActiveTimer = 0;
    this.nextEntityId = 1;
    this.towers = [];
    this.occupiedCells.clear();
    this.enemies = [];
    this.projectiles = [];
    this.spawnQueue = [];
    this.pendingEvents = [];
    this.winner = null;
    this.winReason = null;
    this.recomputeNavigation();
    this.stats = {
      towersBuilt: 0,
      unitsSent: 0,
      enemiesDefeated: 0,
      totalDefenderGold: MP_INITIAL_DEFENDER_GOLD,
      totalAttackerEssence: MP_INITIAL_ATTACKER_ESSENCE,
      peakPathLength: Math.max(0, this.currentPath.length - 1)
    };
  }
  getActiveEnemyCells() {
    const cells = [];
    for (const e of this.enemies) {
      if (e.dead || e.reachedBase) continue;
      cells.push(worldToCell(e.x, e.y));
    }
    return cells;
  }
  recomputeNavigation() {
    const p = findPath(this.map, this.map.spawn, this.map.base, this.occupiedCells);
    if (p) {
      this.currentPath = p;
      const len = Math.max(0, p.length - 1);
      if (len > this.stats.peakPathLength) this.stats.peakPathLength = len;
    }
    this.distanceField = computeDistanceField(this.map, this.occupiedCells);
    for (const e of this.enemies) {
      if (e.dead || e.reachedBase) continue;
      const cell = worldToCell(e.x, e.y);
      const np = findPath(this.map, cell, this.map.base, this.occupiedCells);
      if (np && np.length > 0) {
        e.path = np;
        e.pathIndex = np.length > 1 ? 1 : 0;
      }
    }
  }
  endMatch(winner, reason) {
    if (this.phase === "ended") return;
    this.phase = "ended";
    this.winner = winner;
    this.winReason = reason;
    this.defenderRematchVote = null;
    this.attackerRematchVote = null;
    if (winner === "defender") this.defenderWins += 1;
    else this.attackerWins += 1;
    if (this.defender) this.defender.ready = false;
    if (this.attacker) this.attacker.ready = false;
    this.broadcast({
      type: "match_ended",
      room: this.toSummary(),
      snapshot: this.buildSnapshot()
    });
  }
  // ── Authoritative Simulation Tick (20 Hz) ──
  step(now) {
    if (this.phase === "playing") {
      for (const role of ["defender", "attacker"]) {
        const seat = this.getSeat(role);
        if (seat && seat.ws === null && seat.disconnectedAt !== null) {
          if (now - seat.disconnectedAt > DISCONNECT_GRACE_MS) {
            this.endMatch(role === "defender" ? "attacker" : "defender", "forfeit");
            return;
          }
        }
      }
    }
    if (this.phase === "countdown") {
      this.countdown -= SIM_DT;
      if (this.countdown <= 0) {
        this.countdown = 0;
        this.phase = "playing";
        this.pendingEvents.push({
          kind: "toast",
          text: "Siege begun! Hold the keep for 4:00!",
          tone: "info",
          targetRole: "defender"
        });
        this.pendingEvents.push({
          kind: "toast",
          text: "Siege begun! Send units to grow income & breach!",
          tone: "info",
          targetRole: "attacker"
        });
        this.broadcastRoom();
        this.broadcast({
          type: "match_state",
          snapshot: this.buildSnapshot(),
          events: this.pendingEvents.splice(0)
        });
      } else if (this.tick % 5 === 0) {
        this.broadcastRoom();
      }
      this.tick++;
      return;
    }
    if (this.phase !== "playing") return;
    this.tick++;
    this.elapsed += SIM_DT;
    const phaseInfo = getSiegePhase(this.elapsed);
    if (phaseInfo.phase > this.siegePhase) {
      this.siegePhase = phaseInfo.phase;
      this.pendingEvents.push({
        kind: "phase",
        phase: phaseInfo.phase,
        label: phaseInfo.label
      });
      this.pendingEvents.push({
        kind: "toast",
        text: `Phase ${phaseInfo.phase}: ${phaseInfo.label}! Enemies stronger, income up!`,
        tone: phaseInfo.phase >= 4 ? "warn" : "info"
      });
    }
    const defInc = MP_INITIAL_DEFENDER_INCOME + phaseInfo.defenderIncomeBonus;
    const atkInc = MP_INITIAL_ATTACKER_INCOME + phaseInfo.attackerIncomeBonus + this.attackerBonusIncome;
    const goldGain = defInc * SIM_DT;
    const essGain = atkInc * SIM_DT;
    this.defenderGold += goldGain;
    this.stats.totalDefenderGold += goldGain;
    this.attackerEssence += essGain;
    this.stats.totalAttackerEssence += essGain;
    if (this.barrageCooldown > 0) this.barrageCooldown = Math.max(0, this.barrageCooldown - SIM_DT);
    if (this.hasteCooldown > 0) this.hasteCooldown = Math.max(0, this.hasteCooldown - SIM_DT);
    if (this.hasteActiveTimer > 0) this.hasteActiveTimer = Math.max(0, this.hasteActiveTimer - SIM_DT);
    for (let i = this.spawnQueue.length - 1; i >= 0; i--) {
      if (this.elapsed >= this.spawnQueue[i].spawnAt) {
        const queued = this.spawnQueue.splice(i, 1)[0];
        this.spawnEnemy(queued.type, phaseInfo.hpScale);
      }
    }
    this.updateEnemies(SIM_DT);
    this.updateTowers(SIM_DT);
    this.updateProjectiles(SIM_DT);
    if (this.lives <= 0) {
      this.lives = 0;
      this.endMatch("attacker", "breach");
      return;
    }
    if (this.elapsed >= MP_MATCH_DURATION) {
      this.endMatch("defender", "survived");
      return;
    }
    const shouldBroadcast = this.pendingEvents.length > 0 || this.tick % 2 === 0;
    if (shouldBroadcast) {
      this.broadcast({
        type: "match_state",
        snapshot: this.buildSnapshot(),
        events: this.pendingEvents.splice(0)
      });
    }
  }
  spawnEnemy(type, hpScale) {
    if (this.enemies.filter((e) => !e.dead && !e.reachedBase).length >= MP_MAX_ACTIVE_ENEMIES) {
      return;
    }
    const def = ENEMY_DEFS[type];
    const card = MP_UNIT_CARDS[type];
    const sp = cellToWorld(this.map.spawn.col, this.map.spawn.row);
    const maxHp = Math.round(def.maxHp * hpScale);
    const enemy = {
      id: this.nextEntityId++,
      type,
      x: sp.x + (Math.random() - 0.5) * 8,
      y: sp.y + (Math.random() - 0.5) * 8,
      angle: 0,
      hp: maxHp,
      maxHp,
      armor: def.armor,
      baseSpeed: def.speed,
      reward: card.rewardGold,
      livesCost: def.livesCost,
      slowTimer: 0,
      slowFactor: 0,
      slowResist: def.slowResist,
      hasteTimer: this.hasteActiveTimer > 0 ? this.hasteActiveTimer : 0,
      hitFlash: 0,
      walkPhase: Math.random() * Math.PI * 2,
      squash: 0,
      distToBase: this.currentPath.length * TILE_SIZE,
      pathIndex: this.currentPath.length > 1 ? 1 : 0,
      path: this.currentPath.slice(),
      dead: false,
      deathTimer: 0,
      deathAngle: 0,
      reachedBase: false
    };
    this.enemies.push(enemy);
    this.pendingEvents.push({ kind: "spawn", enemyType: type, x: sp.x, y: sp.y });
    if (type === "boss" /* Boss */) {
      this.pendingEvents.push({
        kind: "toast",
        text: "Dreadnought unleashed!",
        tone: "warn"
      });
    }
  }
  updateEnemies(dt) {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.dead || e.reachedBase) {
        this.enemies.splice(i, 1);
        continue;
      }
      if (e.slowTimer > 0) {
        e.slowTimer -= dt;
        if (e.slowTimer <= 0) {
          e.slowTimer = 0;
          e.slowFactor = 0;
        }
      }
      if (e.hasteTimer && e.hasteTimer > 0) {
        e.hasteTimer = Math.max(0, e.hasteTimer - dt);
      }
      const hasteMul = e.hasteTimer && e.hasteTimer > 0 || this.hasteActiveTimer > 0 ? MP_HASTE_MULTIPLIER : 1;
      const movePx = getEffectiveEnemySpeed(e) * hasteMul * TILE_SIZE * dt;
      let remaining = movePx;
      while (remaining > 0 && e.pathIndex < e.path.length) {
        const target = cellToWorld(e.path[e.pathIndex].col, e.path[e.pathIndex].row);
        const dx = target.x - e.x;
        const dy = target.y - e.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= remaining) {
          e.x = target.x;
          e.y = target.y;
          remaining -= dist;
          e.pathIndex++;
        } else {
          const ang = Math.atan2(dy, dx);
          e.x += Math.cos(ang) * remaining;
          e.y += Math.sin(ang) * remaining;
          e.angle = ang;
          remaining = 0;
        }
      }
      if (e.pathIndex >= e.path.length) {
        e.reachedBase = true;
        this.lives = Math.max(0, this.lives - e.livesCost);
        const breachEssence = getBreachEssenceReward(e.livesCost);
        this.attackerEssence += breachEssence;
        this.stats.totalAttackerEssence += breachEssence;
        const bp = cellToWorld(this.map.base.col, this.map.base.row);
        this.pendingEvents.push({
          kind: "breach",
          enemyId: e.id,
          x: bp.x,
          y: bp.y,
          livesCost: e.livesCost,
          breachEssence
        });
        this.enemies.splice(i, 1);
        continue;
      }
      const cell = worldToCell(e.x, e.y);
      const tileSteps = inBounds(cell.col, cell.row) ? this.distanceField[cell.row]?.[cell.col] ?? 999 : 999;
      const nextPos = cellToWorld(e.path[e.pathIndex].col, e.path[e.pathIndex].row);
      e.distToBase = tileSteps * TILE_SIZE + Math.hypot(nextPos.x - e.x, nextPos.y - e.y) * 0.5;
    }
  }
  updateTowers(dt) {
    for (const t of this.towers) {
      if (t.cooldown > 0) t.cooldown -= dt;
      const target = selectTargetEnemy(t, this.enemies);
      if (!target) continue;
      const aimAngle = Math.atan2(target.y - t.y, target.x - t.x);
      t.angle = rotateAngleToward(t.angle, aimAngle, 9.5 * dt);
      if (t.cooldown <= 0) {
        const stats = getTowerStats(t);
        t.cooldown = 1 / stats.fireRate;
        const proj = createProjectile(this.nextEntityId++, t, target.x, target.y, target.id);
        this.projectiles.push(proj);
        this.pendingEvents.push({
          kind: "shot",
          towerId: t.id,
          towerType: t.type,
          projectileId: proj.id,
          x: proj.startX,
          y: proj.startY,
          angle: t.angle
        });
      }
    }
  }
  updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      if (!p.active) {
        this.projectiles.splice(i, 1);
        continue;
      }
      if (p.kind !== "mortar" && p.targetId !== null) {
        const live = this.enemies.find((e) => e.id === p.targetId && !e.dead && !e.reachedBase);
        if (live) {
          p.targetX = live.x;
          p.targetY = live.y;
        }
      }
      p.progress += dt / Math.max(0.05, p.duration);
      const t = Math.min(1, p.progress);
      const nx = p.startX + (p.targetX - p.startX) * t;
      const ny = p.startY + (p.targetY - p.startY) * t;
      p.angle = Math.atan2(p.targetY - p.startY, p.targetX - p.startX);
      p.x = nx;
      p.y = ny;
      if (p.progress >= 1) {
        this.resolveProjectileHit(p);
        this.projectiles.splice(i, 1);
      }
    }
  }
  resolveProjectileHit(p) {
    const source = this.towers.find((t) => t.id === p.sourceTowerId) ?? null;
    const splashPx = p.splashRadius * TILE_SIZE;
    this.pendingEvents.push({
      kind: "impact",
      projectileKind: p.kind,
      x: p.targetX,
      y: p.targetY,
      splashPx
    });
    if (p.splashRadius > 0) {
      for (const e of this.enemies) {
        if (e.dead || e.reachedBase) continue;
        const dist = Math.hypot(e.x - p.targetX, e.y - p.targetY);
        if (dist <= splashPx + 8) {
          const falloff = p.kind === "mortar" ? 1 - dist / (splashPx + 14) * 0.4 : 1;
          this.damageEnemy(e, p.damage * falloff, source);
          if (p.slowFactor > 0) {
            applySlowDebuff(e, p.slowFactor, p.slowDuration);
          }
        }
      }
    } else {
      let target = p.targetId !== null ? this.enemies.find((e) => e.id === p.targetId && !e.dead) : void 0;
      if (!target) {
        target = this.enemies.find((e) => !e.dead && Math.hypot(e.x - p.targetX, e.y - p.targetY) < 24);
      }
      if (target) {
        this.damageEnemy(target, p.damage, source);
      }
    }
  }
  damageEnemy(enemy, rawDamage, source) {
    if (enemy.dead || enemy.reachedBase) return;
    const dealt = calculateMitigatedDamage(rawDamage, enemy.armor);
    enemy.hp -= dealt;
    if (source) source.damageDealt += dealt;
    if (enemy.hp <= 0) {
      enemy.dead = true;
      if (source) source.kills++;
      this.defenderGold += enemy.reward;
      this.stats.totalDefenderGold += enemy.reward;
      this.stats.enemiesDefeated++;
      this.pendingEvents.push({
        kind: "kill",
        enemyId: enemy.id,
        x: enemy.x,
        y: enemy.y,
        enemyType: enemy.type,
        reward: enemy.reward
      });
    }
  }
  // ── Validated Player Commands ──
  handleAction(seat, msg) {
    this.lastActivityAt = Date.now();
    if (msg.type === "cursor_ping") {
      const clamped = clampWorldCoord(msg.x, msg.y);
      this.pendingEvents.push({ kind: "ping", role: seat.role, x: clamped.x, y: clamped.y });
      return;
    }
    if (msg.type === "send_emote") {
      if (!isValidEmoteId(msg.emote)) return;
      const now = Date.now();
      if (now - seat.lastEmoteAt < MP_EMOTE_COOLDOWN_MS) return;
      seat.lastEmoteAt = now;
      this.pendingEvents.push({
        kind: "emote",
        role: seat.role,
        emote: msg.emote,
        label: MP_EMOTES[msg.emote].label,
        name: seat.name
      });
      return;
    }
    if (this.phase !== "playing") return;
    if (seat.role === "defender") {
      this.handleDefenderAction(seat, msg);
    } else {
      this.handleAttackerAction(seat, msg);
    }
  }
  handleDefenderAction(seat, msg) {
    if (msg.type === "place_tower") {
      if (!isValidTowerType(msg.towerType)) return;
      const col = Math.floor(msg.col);
      const row = Math.floor(msg.row);
      const def = TOWER_DEFS[msg.towerType];
      if (this.defenderGold < def.cost) {
        this.sendTo(seat, { type: "action_error", message: `Need ${def.cost}g for ${def.name}` });
        return;
      }
      const check = validateTowerPlacement(
        this.map,
        { col, row },
        this.occupiedCells,
        this.getActiveEnemyCells()
      );
      if (!check.valid) {
        this.sendTo(seat, {
          type: "action_error",
          message: check.reason === "blocks_spawn" || check.reason === "blocks_enemy" ? "Cannot seal off the path!" : "Cannot build on that tile"
        });
        return;
      }
      const pos = cellToWorld(col, row);
      const tower = {
        id: this.nextEntityId++,
        type: msg.towerType,
        col,
        row,
        x: pos.x,
        y: pos.y,
        tier: 0,
        angle: Math.PI,
        cooldown: 0.12,
        recoil: 0,
        targeting: "first" /* First */,
        totalInvested: def.cost,
        kills: 0,
        damageDealt: 0,
        placeAnim: 1,
        upgradeFlash: 0
      };
      this.defenderGold -= def.cost;
      this.towers.push(tower);
      this.occupiedCells.add(cellKey(col, row));
      this.stats.towersBuilt++;
      this.recomputeNavigation();
      this.pendingEvents.push({ kind: "place", towerId: tower.id, col, row, towerType: tower.type });
    } else if (msg.type === "upgrade_tower") {
      const tower = this.towers.find((t) => t.id === msg.towerId);
      if (!tower) return;
      if (!canUpgradeTower(tower, this.defenderGold)) {
        this.sendTo(seat, { type: "action_error", message: "Not enough gold to upgrade" });
        return;
      }
      const stats = getTowerStats(tower);
      this.defenderGold -= stats.upgradeCost;
      tower.totalInvested += stats.upgradeCost;
      tower.tier = tower.tier + 1;
      this.pendingEvents.push({ kind: "upgrade", towerId: tower.id, x: tower.x, y: tower.y, tier: tower.tier + 1 });
    } else if (msg.type === "sell_tower") {
      const idx = this.towers.findIndex((t) => t.id === msg.towerId);
      if (idx === -1) return;
      const tower = this.towers[idx];
      const refund = getSellRefund(tower);
      this.defenderGold += refund;
      this.stats.totalDefenderGold += refund;
      this.towers.splice(idx, 1);
      this.occupiedCells.delete(cellKey(tower.col, tower.row));
      this.recomputeNavigation();
      this.pendingEvents.push({ kind: "sell", towerId: tower.id, x: tower.x, y: tower.y, refund });
    } else if (msg.type === "set_targeting") {
      const tower = this.towers.find((t) => t.id === msg.towerId);
      if (!tower) return;
      if (msg.mode === "first" /* First */ || msg.mode === "closest" /* Closest */ || msg.mode === "strongest" /* Strongest */) {
        tower.targeting = msg.mode;
      }
    } else if (msg.type === "use_barrage") {
      if (this.barrageCooldown > 0) return;
      if (this.defenderGold < MP_BARRAGE_COST) {
        this.sendTo(seat, { type: "action_error", message: `Need ${MP_BARRAGE_COST}g for Arrow Rain` });
        return;
      }
      const pt = clampWorldCoord(msg.x, msg.y);
      const radiusPx = MP_BARRAGE_RADIUS * TILE_SIZE;
      this.defenderGold -= MP_BARRAGE_COST;
      this.barrageCooldown = MP_BARRAGE_COOLDOWN;
      for (const e of this.enemies) {
        if (e.dead || e.reachedBase) continue;
        if (Math.hypot(e.x - pt.x, e.y - pt.y) <= radiusPx + 10) {
          this.damageEnemy(e, MP_BARRAGE_DAMAGE, null);
        }
      }
      this.pendingEvents.push({ kind: "barrage", x: pt.x, y: pt.y, radiusPx });
    }
  }
  handleAttackerAction(seat, msg) {
    if (msg.type === "send_unit") {
      if (!isValidEnemyType(msg.enemyType)) return;
      const card = MP_UNIT_CARDS[msg.enemyType];
      if (this.attackerEssence < card.cost) {
        this.sendTo(seat, { type: "action_error", message: `Need ${card.cost} Essence` });
        return;
      }
      if (this.spawnQueue.length + card.countPerSend > MP_SEND_QUEUE_MAX) {
        this.sendTo(seat, { type: "action_error", message: "Portal queue full \u2014 wait a moment!" });
        return;
      }
      this.attackerEssence -= card.cost;
      this.attackerBonusIncome += card.incomeGain;
      this.stats.unitsSent += card.countPerSend;
      const lastSpawnAt = this.spawnQueue.length > 0 ? this.spawnQueue[this.spawnQueue.length - 1].spawnAt : this.elapsed;
      for (let i = 0; i < card.countPerSend; i++) {
        this.spawnQueue.push({
          type: msg.enemyType,
          spawnAt: Math.max(this.elapsed, lastSpawnAt + 0.14) + i * card.spawnSpacing
        });
      }
    } else if (msg.type === "use_haste") {
      if (this.hasteCooldown > 0) return;
      if (this.attackerEssence < MP_HASTE_COST) {
        this.sendTo(seat, { type: "action_error", message: `Need ${MP_HASTE_COST} Essence for Warhorn` });
        return;
      }
      this.attackerEssence -= MP_HASTE_COST;
      this.hasteCooldown = MP_HASTE_COOLDOWN;
      this.hasteActiveTimer = MP_HASTE_DURATION;
      for (const e of this.enemies) {
        if (!e.dead && !e.reachedBase) {
          e.hasteTimer = MP_HASTE_DURATION;
        }
      }
      this.pendingEvents.push({ kind: "haste", duration: MP_HASTE_DURATION });
      this.pendingEvents.push({
        kind: "toast",
        text: "Warhorn! Invaders surge forward!",
        tone: "warn"
      });
    }
  }
  buildSnapshot() {
    const phaseInfo = getSiegePhase(this.elapsed);
    const spawnQueueCounts = createEmptyEnemyCounts();
    for (const q of this.spawnQueue) {
      spawnQueueCounts[q.type]++;
    }
    return {
      tick: this.tick,
      elapsed: this.elapsed,
      timeRemaining: Math.max(0, MP_MATCH_DURATION - this.elapsed),
      siegePhase: phaseInfo.phase,
      siegeLabel: phaseInfo.label,
      lives: this.lives,
      maxLives: MP_INITIAL_LIVES,
      defenderGold: Math.round(this.defenderGold),
      defenderIncome: Number((MP_INITIAL_DEFENDER_INCOME + phaseInfo.defenderIncomeBonus).toFixed(1)),
      attackerEssence: Math.round(this.attackerEssence),
      attackerIncome: Number(
        (MP_INITIAL_ATTACKER_INCOME + phaseInfo.attackerIncomeBonus + this.attackerBonusIncome).toFixed(1)
      ),
      barrageCooldown: Number(this.barrageCooldown.toFixed(1)),
      hasteCooldown: Number(this.hasteCooldown.toFixed(1)),
      hasteActiveTimer: Number(this.hasteActiveTimer.toFixed(1)),
      activeEnemies: this.enemies.length + this.spawnQueue.length,
      spawnQueueCounts,
      path: this.currentPath,
      towers: this.towers.map((t) => ({
        id: t.id,
        type: t.type,
        col: t.col,
        row: t.row,
        tier: t.tier,
        angle: Number(t.angle.toFixed(3)),
        targeting: t.targeting,
        totalInvested: t.totalInvested,
        kills: t.kills,
        damageDealt: Math.round(t.damageDealt)
      })),
      enemies: this.enemies.map((e) => ({
        id: e.id,
        type: e.type,
        x: Math.round(e.x * 10) / 10,
        y: Math.round(e.y * 10) / 10,
        angle: Number(e.angle.toFixed(3)),
        hp: Math.round(e.hp),
        maxHp: e.maxHp,
        armor: e.armor,
        slowTimer: Number(e.slowTimer.toFixed(2)),
        hasteTimer: Number((e.hasteTimer ?? 0).toFixed(2)),
        distToBase: Math.round(e.distToBase)
      })),
      projectiles: this.projectiles.map((p) => ({
        id: p.id,
        kind: p.kind,
        startX: p.startX,
        startY: p.startY,
        targetX: p.targetX,
        targetY: p.targetY,
        targetId: p.targetId,
        progress: Number(p.progress.toFixed(3)),
        duration: p.duration,
        arcHeight: p.arcHeight,
        angle: Number(p.angle.toFixed(3))
      })),
      stats: {
        ...this.stats,
        totalDefenderGold: Math.round(this.stats.totalDefenderGold),
        totalAttackerEssence: Math.round(this.stats.totalAttackerEssence)
      }
    };
  }
};
var RoomManager = class {
  constructor() {
    this.rooms = /* @__PURE__ */ new Map();
    this.bindings = /* @__PURE__ */ new Map();
    this.loopTimer = setInterval(() => this.tickAll(), 1e3 / SIM_HZ);
  }
  dispose() {
    clearInterval(this.loopTimer);
  }
  getStats() {
    let players = 0;
    let openRooms = 0;
    for (const room of this.rooms.values()) {
      players += room.getConnectedCount();
      if (room.isOpenForQuickMatch()) openRooms++;
    }
    return { rooms: this.rooms.size, openRooms, players };
  }
  generateUniqueCode() {
    for (let i = 0; i < 40; i++) {
      const code = computeRoomCode();
      if (!this.rooms.has(code)) return code;
    }
    return computeRoomCode() + String(Math.floor(Math.random() * 9));
  }
  tickAll() {
    const now = Date.now();
    for (const [code, room] of this.rooms.entries()) {
      room.step(now);
      if (room.shouldCleanup(now)) {
        this.rooms.delete(code);
      }
    }
  }
  handleSocketClose(ws) {
    const binding = this.bindings.get(ws);
    if (!binding) return;
    this.bindings.delete(ws);
    const room = this.rooms.get(binding.roomCode);
    if (!room) return;
    if (room.removeSpectator(ws)) return;
    const seat = room.findSeatByToken(binding.token);
    if (seat && seat.ws === ws) {
      room.handleDisconnect(seat);
    }
  }
  detachSocket(ws, explicitLeave) {
    const binding = this.bindings.get(ws);
    if (!binding) return;
    this.bindings.delete(ws);
    const room = this.rooms.get(binding.roomCode);
    if (!room) return;
    if (room.removeSpectator(ws)) return;
    const seat = room.findSeatByToken(binding.token);
    if (seat && seat.ws === ws) {
      if (explicitLeave) room.handleLeave(seat);
      else room.handleDisconnect(seat);
    }
  }
  handleMessage(ws, raw) {
    let msg;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }
    if (!msg || typeof msg !== "object" || typeof msg.type !== "string") return;
    if (msg.type === "ping") {
      try {
        ws.send(JSON.stringify({ type: "pong", ts: msg.ts }));
      } catch {
      }
      return;
    }
    if (msg.type === "list_rooms") {
      const open = [];
      for (const room2 of this.rooms.values()) {
        const listing = room2.toOpenListing();
        if (listing) open.push(listing);
      }
      open.sort((a, b) => b.createdAt - a.createdAt);
      try {
        ws.send(JSON.stringify({ type: "rooms_list", rooms: open.slice(0, 12) }));
      } catch {
      }
      return;
    }
    if (msg.type === "create_room") {
      this.detachSocket(ws, true);
      const code = this.generateUniqueCode();
      const room2 = new RoomInstance(code);
      if (isValidMapId(msg.mapId)) {
        room2.setMap(msg.mapId);
      }
      this.rooms.set(code, room2);
      const seat2 = room2.assignSeat(ws, msg.name ?? "", msg.preferredRole ?? "any");
      this.bindings.set(ws, { roomCode: code, role: seat2.role, token: seat2.token });
      room2.sendTo(seat2, {
        type: "joined",
        room: room2.toSummary(),
        role: seat2.role,
        token: seat2.token
      });
      return;
    }
    if (msg.type === "quick_match") {
      this.detachSocket(ws, true);
      const pref = msg.preferredRole ?? "any";
      let target = null;
      for (const room2 of this.rooms.values()) {
        if (!room2.isOpenForQuickMatch()) continue;
        if (pref === "defender" && room2.defender) continue;
        if (pref === "attacker" && room2.attacker) continue;
        target = room2;
        break;
      }
      if (!target) {
        const code = this.generateUniqueCode();
        target = new RoomInstance(code);
        if (isValidMapId(msg.mapId)) {
          target.setMap(msg.mapId);
        }
        this.rooms.set(code, target);
      }
      const seat2 = target.assignSeat(ws, msg.name ?? "", pref);
      this.bindings.set(ws, { roomCode: target.code, role: seat2.role, token: seat2.token });
      target.sendTo(seat2, {
        type: "joined",
        room: target.toSummary(),
        role: seat2.role,
        token: seat2.token
      });
      target.broadcastRoom();
      return;
    }
    if (msg.type === "join_room") {
      const code = sanitizeRoomCode(msg.code ?? "");
      const room2 = this.rooms.get(code);
      if (!room2) {
        ws.send(JSON.stringify({ type: "action_error", message: `Room ${code || "?"} not found` }));
        return;
      }
      this.detachSocket(ws, false);
      if (msg.token) {
        const existing = room2.findSeatByToken(msg.token);
        if (existing) {
          existing.ws = ws;
          existing.disconnectedAt = null;
          this.bindings.set(ws, { roomCode: code, role: existing.role, token: existing.token });
          room2.sendTo(existing, {
            type: "joined",
            room: room2.toSummary(),
            role: existing.role,
            token: existing.token,
            snapshot: room2.phase === "playing" || room2.phase === "ended" ? room2.buildSnapshot() : void 0
          });
          room2.broadcastRoom();
          return;
        }
      }
      if (room2.defender && room2.attacker) {
        ws.send(JSON.stringify({ type: "action_error", message: `Room ${code} is already full` }));
        return;
      }
      const seat2 = room2.assignSeat(ws, msg.name ?? "", "any");
      this.bindings.set(ws, { roomCode: code, role: seat2.role, token: seat2.token });
      room2.sendTo(seat2, {
        type: "joined",
        room: room2.toSummary(),
        role: seat2.role,
        token: seat2.token,
        snapshot: room2.phase === "playing" ? room2.buildSnapshot() : void 0
      });
      room2.broadcastRoom();
      return;
    }
    if (msg.type === "spectate_room") {
      const code = sanitizeRoomCode(msg.code ?? "");
      const room2 = this.rooms.get(code);
      if (!room2) {
        ws.send(JSON.stringify({ type: "action_error", message: `Room ${code || "?"} not found` }));
        return;
      }
      this.detachSocket(ws, true);
      const specToken = `spec_${crypto.randomBytes(6).toString("hex")}`;
      this.bindings.set(ws, { roomCode: code, role: "defender", token: specToken });
      room2.addSpectator(ws);
      room2.sendToSocket(ws, {
        type: "joined",
        room: room2.toSummary(),
        role: "spectator",
        token: specToken,
        snapshot: room2.phase === "playing" || room2.phase === "ended" ? room2.buildSnapshot() : void 0
      });
      return;
    }
    if (msg.type === "leave_room") {
      this.detachSocket(ws, true);
      return;
    }
    const binding = this.bindings.get(ws);
    if (!binding) return;
    const room = this.rooms.get(binding.roomCode);
    if (!room) return;
    const seat = room.findSeatByToken(binding.token);
    if (!seat) return;
    if (msg.type === "set_map") {
      if (isValidMapId(msg.mapId)) {
        room.setMap(msg.mapId);
      }
      return;
    }
    if (msg.type === "swap_role") {
      room.swapRole(seat.role);
      const updated = room.findSeatByToken(binding.token);
      if (updated) {
        binding.role = updated.role;
        room.sendTo(room.defender, {
          type: "joined",
          room: room.toSummary(),
          role: "defender",
          token: room.defender.token
        });
        room.sendTo(room.attacker, {
          type: "joined",
          room: room.toSummary(),
          role: "attacker",
          token: room.attacker.token
        });
      }
      return;
    }
    if (msg.type === "set_ready") {
      room.setReady(seat.role, Boolean(msg.ready));
      return;
    }
    if (msg.type === "rematch") {
      room.voteRematch(seat.role, Boolean(msg.swapSides));
      return;
    }
    room.handleAction(seat, msg);
  }
};

// server.ts
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
var PORT = Number(process.env.PORT || 3e3);
var isProduction = process.env.NODE_ENV === "production";
async function startServer() {
  const app = express();
  app.use(express.json());
  const roomManager = new RoomManager();
  app.get("/api/rooms/stats", (_req, res) => {
    res.json(roomManager.getStats());
  });
  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: "/ws" });
  wss.on("connection", (ws) => {
    ws.on("message", (data) => {
      roomManager.handleMessage(ws, data.toString());
    });
    ws.on("close", () => {
      roomManager.handleSocketClose(ws);
    });
    ws.on("error", () => {
      roomManager.handleSocketClose(ws);
    });
  });
  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== "true"
      },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  }
  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Stackfort server listening on http://localhost:${PORT} (${isProduction ? "prod" : "dev"})`);
  });
  const shutdown = () => {
    roomManager.dispose();
    wss.close();
    server.close(() => process.exit(0));
  };
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}
startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
