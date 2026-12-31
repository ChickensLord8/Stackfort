import { EnemyType, GRID_COLS, GRID_ROWS, TILE_SIZE, TowerType } from '../types';

export type PlayerRole = 'defender' | 'attacker';
export type GameMode = 'solo' | 'multiplayer';
export type RoomPhase = 'lobby' | 'countdown' | 'playing' | 'ended';

export interface UnitSendCard {
  type: EnemyType;
  name: string;
  hotkey: string;
  cost: number;
  countPerSend: number;
  spawnSpacing: number; // seconds between units in a single send
  incomeGain: number; // permanent Essence/sec increase per send
  rewardGold: number; // gold bounty to defender per unit killed
  role: string;
  accentColor: string;
}

export type MpUnitType =
  | EnemyType.Swarmer
  | EnemyType.Raider
  | EnemyType.Tank
  | EnemyType.Boss;

export const MP_UNIT_CARDS: Record<MpUnitType, UnitSendCard> = {
  [EnemyType.Swarmer]: {
    type: EnemyType.Swarmer,
    name: 'Swarmer Pack',
    hotkey: '1',
    cost: 18,
    countPerSend: 2,
    spawnSpacing: 0.24,
    incomeGain: 1.4,
    rewardGold: 6,
    role: '2x fast swarm · +1.4/s',
    accentColor: '#ef4444',
  },
  [EnemyType.Raider]: {
    type: EnemyType.Raider,
    name: 'Raider',
    hotkey: '2',
    cost: 30,
    countPerSend: 1,
    spawnSpacing: 0,
    incomeGain: 2.3,
    rewardGold: 11,
    role: 'Balanced armor · +2.3/s',
    accentColor: '#f97316',
  },
  [EnemyType.Tank]: {
    type: EnemyType.Tank,
    name: 'Iron Tank',
    hotkey: '3',
    cost: 66,
    countPerSend: 1,
    spawnSpacing: 0,
    incomeGain: 4.5,
    rewardGold: 24,
    role: 'Heavy shield · +4.5/s',
    accentColor: '#64748b',
  },
  [EnemyType.Boss]: {
    type: EnemyType.Boss,
    name: 'Dreadnought',
    hotkey: '4',
    cost: 180,
    countPerSend: 1,
    spawnSpacing: 0,
    incomeGain: 10.5,
    rewardGold: 85,
    role: '5-life boss · +10.5/s',
    accentColor: '#c026d3',
  },
};

export const MP_UNIT_ORDER: MpUnitType[] = [
  EnemyType.Swarmer,
  EnemyType.Raider,
  EnemyType.Tank,
  EnemyType.Boss,
];

// Core 1v1 match tuning (fast, tense, explosive 2–4 min matches)
export const MP_MATCH_DURATION = 240; // 4:00 siege timer — defender wins if castle survives
export const MP_COUNTDOWN_DURATION = 3; // seconds before match begins once both players are in
export const MP_INITIAL_LIVES = 20;
export const MP_INITIAL_DEFENDER_GOLD = 240;
export const MP_INITIAL_DEFENDER_INCOME = 4.2; // passive gold/sec
export const MP_INITIAL_ATTACKER_ESSENCE = 160;
export const MP_INITIAL_ATTACKER_INCOME = 9.5; // base essence/sec

export const MP_MAX_ACTIVE_ENEMIES = 65; // fairness + smooth 60fps cap
export const MP_SEND_QUEUE_MAX = 24;

// Active tactical abilities (Hotkey Q)
export const MP_BARRAGE_COST = 55;
export const MP_BARRAGE_COOLDOWN = 16;
export const MP_BARRAGE_RADIUS = 1.65; // tiles
export const MP_BARRAGE_DAMAGE = 52;

export const MP_HASTE_COST = 55;
export const MP_HASTE_COOLDOWN = 16;
export const MP_HASTE_DURATION = 4.5;
export const MP_HASTE_MULTIPLIER = 1.48; // +48% speed surge

export const MP_BREACH_ESSENCE_PER_LIFE = 20;

export function getBreachEssenceReward(livesCost: number): number {
  return Math.max(0, Math.round(livesCost * MP_BREACH_ESSENCE_PER_LIFE));
}

export interface SiegePhaseInfo {
  phase: number; // 1..4
  label: string;
  hpScale: number;
  defenderIncomeBonus: number;
  attackerIncomeBonus: number;
}

export function getSiegePhase(elapsedSec: number): SiegePhaseInfo {
  if (elapsedSec < 45) {
    return { phase: 1, label: 'Skirmish', hpScale: 1.0, defenderIncomeBonus: 0, attackerIncomeBonus: 0 };
  }
  if (elapsedSec < 105) {
    return { phase: 2, label: 'Siege', hpScale: 1.22, defenderIncomeBonus: 2.0, attackerIncomeBonus: 2.5 };
  }
  if (elapsedSec < 170) {
    return { phase: 3, label: 'Onslaught', hpScale: 1.5, defenderIncomeBonus: 4.5, attackerIncomeBonus: 5.5 };
  }
  return { phase: 4, label: 'Sudden Death', hpScale: 1.85, defenderIncomeBonus: 8.0, attackerIncomeBonus: 9.5 };
}

export function computeRoomCode(rng: () => number = Math.random): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += alphabet[Math.floor(rng() * alphabet.length)];
  }
  return code;
}

export function sanitizeRoomCode(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 4);
}

export function sanitizePlayerName(raw: string, fallback: string): string {
  const trimmed = raw.trim().replace(/\s+/g, ' ').slice(0, 18);
  return trimmed.length > 0 ? trimmed : fallback;
}

export function isValidTowerType(value: unknown): value is TowerType {
  return value === TowerType.Archer || value === TowerType.Mortar || value === TowerType.Frost;
}

export function isValidEnemyType(value: unknown): value is MpUnitType {
  return (
    value === EnemyType.Swarmer ||
    value === EnemyType.Raider ||
    value === EnemyType.Tank ||
    value === EnemyType.Boss
  );
}

export function clampWorldCoord(x: number, y: number): { x: number; y: number } {
  const maxX = GRID_COLS * TILE_SIZE;
  const maxY = GRID_ROWS * TILE_SIZE;
  return {
    x: Math.max(0, Math.min(maxX, x)),
    y: Math.max(0, Math.min(maxY, y)),
  };
}

export type MpEmoteId = 'nice_maze' | 'hold_gate' | 'incoming' | 'gg';

export interface MpEmoteDef {
  id: MpEmoteId;
  shortLabel: string;
  label: string;
}

export const MP_EMOTES: Record<MpEmoteId, MpEmoteDef> = {
  nice_maze: { id: 'nice_maze', shortLabel: 'Nice!', label: 'Nice maze!' },
  hold_gate: { id: 'hold_gate', shortLabel: 'Hold!', label: 'Hold the gate!' },
  incoming: { id: 'incoming', shortLabel: 'Push!', label: 'Incoming wave!' },
  gg: { id: 'gg', shortLabel: 'GG!', label: 'Good game!' },
};

export const MP_EMOTE_ORDER: MpEmoteId[] = ['nice_maze', 'hold_gate', 'incoming', 'gg'];
export const MP_EMOTE_COOLDOWN_MS = 1500;

export function isValidEmoteId(value: unknown): value is MpEmoteId {
  return (
    value === 'nice_maze' ||
    value === 'hold_gate' ||
    value === 'incoming' ||
    value === 'gg'
  );
}

export interface SiegeSegmentProgress {
  phase: number;
  label: string;
  widthPct: number;
  fillPct: number;
  active: boolean;
}

const SIEGE_BOUNDS: Array<{ phase: number; label: string; start: number; end: number }> = [
  { phase: 1, label: 'Skirmish', start: 0, end: 45 },
  { phase: 2, label: 'Siege', start: 45, end: 105 },
  { phase: 3, label: 'Onslaught', start: 105, end: 170 },
  { phase: 4, label: 'Sudden Death', start: 170, end: MP_MATCH_DURATION },
];

export function getSiegePhaseSegments(elapsedSec: number): SiegeSegmentProgress[] {
  const clamped = Math.max(0, Math.min(MP_MATCH_DURATION, elapsedSec));
  return SIEGE_BOUNDS.map((b) => {
    const dur = Math.max(1, b.end - b.start);
    const fill = Math.max(0, Math.min(1, (clamped - b.start) / dur));
    const active = clamped >= b.start && (clamped < b.end || b.phase === 4);
    return {
      phase: b.phase,
      label: b.label,
      widthPct: (dur / MP_MATCH_DURATION) * 100,
      fillPct: Math.round(fill * 100),
      active,
    };
  });
}

export function swapSeriesScores(
  defenderWins: number,
  attackerWins: number,
  swapSides: boolean,
): { defenderWins: number; attackerWins: number } {
  return swapSides
    ? { defenderWins: attackerWins, attackerWins: defenderWins }
    : { defenderWins, attackerWins };
}

export type MapId = 'valley' | 'twin_pillars' | 'canyon' | 'fortress_pass' | 'crossroads';

export interface ArenaMapDef {
  id: MapId;
  name: string;
  shortName: string;
  tagline: string;
}

export const ARENA_MAPS: Record<MapId, ArenaMapDef> = {
  valley: {
    id: 'valley',
    name: 'Alpine Valley',
    shortName: 'Valley',
    tagline: 'Open meadow with three stone anchors for long maze loops',
  },
  twin_pillars: {
    id: 'twin_pillars',
    name: 'Twin Bastions',
    shortName: 'Bastions',
    tagline: 'Dual ruins split the center into tight ambush lanes',
  },
  canyon: {
    id: 'canyon',
    name: 'River Gorge',
    shortName: 'Gorge',
    tagline: 'Narrow river crossings create sharp double choke points',
  },
  fortress_pass: {
    id: 'fortress_pass',
    name: 'Serpent Pass',
    shortName: 'Serpent',
    tagline: 'Sunlit sandstone mesas carve a winding desert S-curve',
  },
  crossroads: {
    id: 'crossroads',
    name: 'Ashen Crossroads',
    shortName: 'Crossroads',
    tagline: 'Twin lava pools and obsidian pillars form three lanes',
  },
};

export const ARENA_MAP_ORDER: MapId[] = [
  'valley',
  'twin_pillars',
  'canyon',
  'fortress_pass',
  'crossroads',
];

export function isValidMapId(value: unknown): value is MapId {
  return (
    value === 'valley' ||
    value === 'twin_pillars' ||
    value === 'canyon' ||
    value === 'fortress_pass' ||
    value === 'crossroads'
  );
}

export interface RematchVote {
  swapSides: boolean;
}

export function shouldStartMutualRematch(
  defenderVote: RematchVote | null,
  attackerVote: RematchVote | null,
): { start: boolean; swapSides: boolean } {
  if (!defenderVote || !attackerVote) {
    return { start: false, swapSides: false };
  }
  // Start immediately when both agreed; swap sides only when both request a swap.
  return {
    start: true,
    swapSides: defenderVote.swapSides && attackerVote.swapSides,
  };
}


