import { createEmptyEnemyCounts } from '../entities/enemies';
import { EnemyType, WaveDefinition } from '../types';

/**
 * 25-wave handcrafted campaign organized across 4 escalating acts:
 * - Act I (1–6): Frontier Skirmish (introduces Raider, Swarmer, Windrunner, War Brute, Dreadnought)
 * - Act II (7–13): The Iron Siege (introduces Iron Tank, Runepriest Shaman healers, overlapping flanks)
 * - Act III (14–19): Crimson Onslaught (high-density combined arms + first Siege Colossus Titan)
 * - Act IV (20–25): Citadel Reckoning (multi-boss sieges culminating in Wave 25 finale)
 */
export const WAVES: WaveDefinition[] = [
  // ── ACT I: FRONTIER SKIRMISH ──
  {
    waveNumber: 1,
    title: 'Scout Vanguard',
    clearBonus: 35,
    groups: [
      { type: EnemyType.Raider, count: 8, interval: 0.95, delayBefore: 0 },
    ],
  },
  {
    waveNumber: 2,
    title: 'Crimson Swarm',
    clearBonus: 42,
    groups: [
      { type: EnemyType.Swarmer, count: 14, interval: 0.45, delayBefore: 0 },
      { type: EnemyType.Raider, count: 6, interval: 0.85, delayBefore: 0.8 },
    ],
  },
  {
    waveNumber: 3,
    title: 'Windrunner Scouts',
    clearBonus: 48,
    groups: [
      { type: EnemyType.Raider, count: 8, interval: 0.78, delayBefore: 0 },
      { type: EnemyType.Sprinter, count: 6, interval: 0.62, delayBefore: 0.8, startAt: 2.2 },
    ],
  },
  {
    waveNumber: 4,
    title: 'Swift Pack',
    clearBonus: 55,
    groups: [
      { type: EnemyType.Swarmer, count: 22, interval: 0.34, delayBefore: 0 },
      { type: EnemyType.Sprinter, count: 8, interval: 0.55, delayBefore: 0.6, startAt: 3.4 },
    ],
  },
  {
    waveNumber: 5,
    title: 'Bronze Shieldwall',
    clearBonus: 65,
    groups: [
      { type: EnemyType.Brute, count: 5, interval: 1.45, delayBefore: 0 },
      { type: EnemyType.Raider, count: 10, interval: 0.62, delayBefore: 0.8, startAt: 1.8 },
      { type: EnemyType.Swarmer, count: 12, interval: 0.34, delayBefore: 0.8 },
    ],
  },
  {
    waveNumber: 6,
    title: 'Stonebreaker Boss',
    clearBonus: 105,
    groups: [
      { type: EnemyType.Raider, count: 8, interval: 0.65, delayBefore: 0 },
      { type: EnemyType.Boss, count: 1, interval: 3.0, delayBefore: 1.0 },
      { type: EnemyType.Swarmer, count: 14, interval: 0.36, delayBefore: 0, startAt: 3.6 },
    ],
  },

  // ── ACT II: THE IRON SIEGE ──
  {
    waveNumber: 7,
    title: 'Iron Escort',
    clearBonus: 78,
    groups: [
      { type: EnemyType.Tank, count: 3, interval: 1.9, delayBefore: 0 },
      { type: EnemyType.Brute, count: 6, interval: 1.25, delayBefore: 0, startAt: 1.6 },
      { type: EnemyType.Sprinter, count: 8, interval: 0.5, delayBefore: 0.8 },
    ],
  },
  {
    waveNumber: 8,
    title: 'Emerald Menders',
    clearBonus: 88,
    groups: [
      { type: EnemyType.Tank, count: 3, interval: 1.65, delayBefore: 0 },
      { type: EnemyType.Shaman, count: 3, interval: 2.1, delayBefore: 0, startAt: 1.2 },
      { type: EnemyType.Raider, count: 12, interval: 0.52, delayBefore: 0, startAt: 2.6 },
    ],
  },
  {
    waveNumber: 9,
    title: 'Blade Stampede',
    clearBonus: 96,
    groups: [
      { type: EnemyType.Sprinter, count: 18, interval: 0.38, delayBefore: 0 },
      { type: EnemyType.Swarmer, count: 28, interval: 0.26, delayBefore: 0, startAt: 2.4 },
      { type: EnemyType.Brute, count: 5, interval: 1.2, delayBefore: 0.8 },
    ],
  },
  {
    waveNumber: 10,
    title: 'Twin Dreadnoughts',
    clearBonus: 145,
    groups: [
      { type: EnemyType.Boss, count: 1, interval: 2.5, delayBefore: 0 },
      { type: EnemyType.Shaman, count: 2, interval: 2.2, delayBefore: 0, startAt: 1.4 },
      { type: EnemyType.Swarmer, count: 20, interval: 0.28, delayBefore: 0, startAt: 2.5 },
      { type: EnemyType.Boss, count: 1, interval: 2.5, delayBefore: 1.8 },
    ],
  },
  {
    waveNumber: 11,
    title: 'Armored Phalanx',
    clearBonus: 112,
    groups: [
      { type: EnemyType.Tank, count: 7, interval: 1.4, delayBefore: 0 },
      { type: EnemyType.Brute, count: 10, interval: 0.95, delayBefore: 0, startAt: 2.0 },
      { type: EnemyType.Shaman, count: 4, interval: 2.0, delayBefore: 0, startAt: 3.2 },
    ],
  },
  {
    waveNumber: 12,
    title: 'Gale Blitz',
    clearBonus: 118,
    groups: [
      { type: EnemyType.Sprinter, count: 24, interval: 0.32, delayBefore: 0 },
      { type: EnemyType.Raider, count: 18, interval: 0.44, delayBefore: 0, startAt: 1.8 },
      { type: EnemyType.Tank, count: 4, interval: 1.5, delayBefore: 0, startAt: 4.5 },
    ],
  },
  {
    waveNumber: 13,
    title: 'Warband Ascendant',
    clearBonus: 155,
    groups: [
      { type: EnemyType.Brute, count: 8, interval: 1.0, delayBefore: 0 },
      { type: EnemyType.Boss, count: 1, interval: 3.0, delayBefore: 0, startAt: 2.0 },
      { type: EnemyType.Shaman, count: 4, interval: 1.8, delayBefore: 0, startAt: 2.8 },
      { type: EnemyType.Sprinter, count: 14, interval: 0.42, delayBefore: 0.8 },
    ],
  },

  // ── ACT III: CRIMSON ONSLAUGHT ──
  {
    waveNumber: 14,
    title: 'Endless Chitin',
    clearBonus: 135,
    groups: [
      { type: EnemyType.Swarmer, count: 44, interval: 0.2, delayBefore: 0 },
      { type: EnemyType.Sprinter, count: 16, interval: 0.4, delayBefore: 0, startAt: 2.5 },
      { type: EnemyType.Brute, count: 10, interval: 0.9, delayBefore: 0, startAt: 4.0 },
      { type: EnemyType.Shaman, count: 4, interval: 1.8, delayBefore: 0, startAt: 5.0 },
    ],
  },
  {
    waveNumber: 15,
    title: 'Siege Colossus',
    clearBonus: 210,
    groups: [
      { type: EnemyType.Tank, count: 5, interval: 1.3, delayBefore: 0 },
      { type: EnemyType.Titan, count: 1, interval: 3.5, delayBefore: 0, startAt: 2.4 },
      { type: EnemyType.Shaman, count: 4, interval: 1.9, delayBefore: 0, startAt: 3.6 },
      { type: EnemyType.Swarmer, count: 24, interval: 0.26, delayBefore: 0.5 },
    ],
  },
  {
    waveNumber: 16,
    title: 'Steel Avalanche',
    clearBonus: 165,
    groups: [
      { type: EnemyType.Tank, count: 11, interval: 1.15, delayBefore: 0 },
      { type: EnemyType.Brute, count: 14, interval: 0.72, delayBefore: 0, startAt: 1.6 },
      { type: EnemyType.Shaman, count: 5, interval: 1.65, delayBefore: 0, startAt: 3.0 },
    ],
  },
  {
    waveNumber: 17,
    title: 'Phantom Surge',
    clearBonus: 175,
    groups: [
      { type: EnemyType.Sprinter, count: 32, interval: 0.26, delayBefore: 0 },
      { type: EnemyType.Swarmer, count: 36, interval: 0.2, delayBefore: 0, startAt: 1.5 },
      { type: EnemyType.Raider, count: 20, interval: 0.4, delayBefore: 0, startAt: 3.2 },
    ],
  },
  {
    waveNumber: 18,
    title: 'Dread Trio',
    clearBonus: 225,
    groups: [
      { type: EnemyType.Boss, count: 1, interval: 2.5, delayBefore: 0 },
      { type: EnemyType.Tank, count: 8, interval: 1.1, delayBefore: 0, startAt: 1.2 },
      { type: EnemyType.Boss, count: 2, interval: 3.8, delayBefore: 0, startAt: 4.5 },
      { type: EnemyType.Shaman, count: 5, interval: 1.6, delayBefore: 0, startAt: 3.8 },
    ],
  },
  {
    waveNumber: 19,
    title: 'Crucible March',
    clearBonus: 195,
    groups: [
      { type: EnemyType.Brute, count: 18, interval: 0.62, delayBefore: 0 },
      { type: EnemyType.Tank, count: 10, interval: 1.1, delayBefore: 0, startAt: 2.0 },
      { type: EnemyType.Sprinter, count: 22, interval: 0.3, delayBefore: 0, startAt: 4.2 },
      { type: EnemyType.Shaman, count: 6, interval: 1.5, delayBefore: 0, startAt: 2.8 },
    ],
  },

  // ── ACT IV: CITADEL RECKONING ──
  {
    waveNumber: 20,
    title: 'Crownbreaker Host',
    clearBonus: 265,
    groups: [
      { type: EnemyType.Titan, count: 1, interval: 4.0, delayBefore: 0 },
      { type: EnemyType.Boss, count: 2, interval: 3.6, delayBefore: 0, startAt: 2.5 },
      { type: EnemyType.Shaman, count: 6, interval: 1.6, delayBefore: 0, startAt: 1.8 },
      { type: EnemyType.Swarmer, count: 32, interval: 0.22, delayBefore: 0, startAt: 4.0 },
    ],
  },
  {
    waveNumber: 21,
    title: 'Iron Tempest',
    clearBonus: 220,
    groups: [
      { type: EnemyType.Tank, count: 14, interval: 0.95, delayBefore: 0 },
      { type: EnemyType.Sprinter, count: 28, interval: 0.28, delayBefore: 0, startAt: 1.8 },
      { type: EnemyType.Brute, count: 16, interval: 0.62, delayBefore: 0, startAt: 3.5 },
      { type: EnemyType.Shaman, count: 6, interval: 1.5, delayBefore: 0, startAt: 4.2 },
    ],
  },
  {
    waveNumber: 22,
    title: 'Verdant Choir',
    clearBonus: 240,
    groups: [
      { type: EnemyType.Shaman, count: 10, interval: 1.25, delayBefore: 0 },
      { type: EnemyType.Tank, count: 12, interval: 1.0, delayBefore: 0, startAt: 0.8 },
      { type: EnemyType.Boss, count: 2, interval: 3.5, delayBefore: 0, startAt: 3.5 },
      { type: EnemyType.Raider, count: 24, interval: 0.34, delayBefore: 0, startAt: 5.0 },
    ],
  },
  {
    waveNumber: 23,
    title: 'Red Tide',
    clearBonus: 255,
    groups: [
      { type: EnemyType.Swarmer, count: 60, interval: 0.16, delayBefore: 0 },
      { type: EnemyType.Sprinter, count: 36, interval: 0.24, delayBefore: 0, startAt: 1.6 },
      { type: EnemyType.Brute, count: 18, interval: 0.56, delayBefore: 0, startAt: 3.2 },
      { type: EnemyType.Boss, count: 2, interval: 3.2, delayBefore: 0, startAt: 5.5 },
    ],
  },
  {
    waveNumber: 24,
    title: 'Twin Colossi',
    clearBonus: 310,
    groups: [
      { type: EnemyType.Titan, count: 2, interval: 5.2, delayBefore: 0 },
      { type: EnemyType.Shaman, count: 8, interval: 1.4, delayBefore: 0, startAt: 1.4 },
      { type: EnemyType.Tank, count: 12, interval: 0.9, delayBefore: 0, startAt: 2.2 },
      { type: EnemyType.Sprinter, count: 24, interval: 0.28, delayBefore: 0, startAt: 6.5 },
    ],
  },
  {
    waveNumber: 25,
    title: 'Grand Citadel Reckoning',
    clearBonus: 420,
    groups: [
      { type: EnemyType.Tank, count: 12, interval: 0.88, delayBefore: 0 },
      { type: EnemyType.Brute, count: 16, interval: 0.55, delayBefore: 0, startAt: 1.2 },
      { type: EnemyType.Boss, count: 3, interval: 3.4, delayBefore: 0, startAt: 2.0 },
      { type: EnemyType.Shaman, count: 8, interval: 1.35, delayBefore: 0, startAt: 3.0 },
      { type: EnemyType.Titan, count: 2, interval: 4.8, delayBefore: 0, startAt: 5.8 },
      { type: EnemyType.Swarmer, count: 40, interval: 0.18, delayBefore: 0, startAt: 7.0 },
    ],
  },
];

export function getWaveDefinition(waveNumber: number): WaveDefinition | null {
  if (waveNumber < 1 || waveNumber > WAVES.length) return null;
  return WAVES[waveNumber - 1];
}

export function getTotalWaveEnemies(wave: WaveDefinition): number {
  return wave.groups.reduce((sum, g) => sum + g.count, 0);
}

export function getWaveEnemyCounts(wave: WaveDefinition): Record<EnemyType, number> {
  const counts = createEmptyEnemyCounts();
  for (const g of wave.groups) {
    counts[g.type] += g.count;
  }
  return counts;
}

export function formatWaveSummary(wave: WaveDefinition): string {
  const counts = getWaveEnemyCounts(wave);
  const parts: string[] = [];
  if (counts[EnemyType.Titan] > 0) parts.push(`${counts[EnemyType.Titan]}× Titan`);
  if (counts[EnemyType.Boss] > 0) parts.push(`${counts[EnemyType.Boss]}× Boss`);
  if (counts[EnemyType.Tank] > 0) parts.push(`${counts[EnemyType.Tank]}× Tank`);
  if (counts[EnemyType.Shaman] > 0) parts.push(`${counts[EnemyType.Shaman]}× Shaman`);
  if (counts[EnemyType.Brute] > 0) parts.push(`${counts[EnemyType.Brute]}× Brute`);
  if (counts[EnemyType.Sprinter] > 0) parts.push(`${counts[EnemyType.Sprinter]}× Runner`);
  if (counts[EnemyType.Raider] > 0) parts.push(`${counts[EnemyType.Raider]}× Raider`);
  if (counts[EnemyType.Swarmer] > 0) parts.push(`${counts[EnemyType.Swarmer]}× Swarm`);
  return parts.join(' · ');
}

export function getActLabel(waveNumber: number): string {
  if (waveNumber <= 6) return 'Act I';
  if (waveNumber <= 13) return 'Act II';
  if (waveNumber <= 19) return 'Act III';
  return 'Act IV';
}

/**
 * Bonus gold awarded for calling the next wave early.
 * Scales linearly depending on remaining wait time and wave number.
 */
export function calculateEarlySendBonus(
  secondsRemaining: number,
  maxWaitSeconds: number,
  nextWaveNumber: number,
): number {
  if (secondsRemaining <= 0.5 || maxWaitSeconds <= 0) return 0;
  const ratio = Math.min(1, secondsRemaining / maxWaitSeconds);
  const maxBonus = 15 + nextWaveNumber * 4;
  return Math.max(0, Math.round(maxBonus * ratio));
}

export function getEnemyHpScale(waveNumber: number): number {
  // Smooth escalating HP curve calibrated across all 25 waves:
  // W1: 1.00x | W6: 1.80x | W10: 2.56x | W15: 3.66x | W20: 5.00x | W25: 6.28x
  return (
    1 +
    (waveNumber - 1) * 0.16 +
    Math.max(0, waveNumber - 8) * 0.06 +
    Math.max(0, waveNumber - 16) * 0.08
  );
}

export interface SpawnEvent {
  timeOffset: number;
  type: EnemyType;
}

/**
 * Builds the sorted spawn timeline for a wave.
 * Groups with `startAt` spawn concurrently relative to wave start (for multi-stream flanks);
 * groups without `startAt` chain sequentially after the rolling cursor.
 */
export function buildSpawnSchedule(wave: WaveDefinition): SpawnEvent[] {
  const events: SpawnEvent[] = [];
  let cursor = 0;
  for (const group of wave.groups) {
    let groupTime = group.startAt !== undefined ? group.startAt + group.delayBefore : cursor + group.delayBefore;
    for (let i = 0; i < group.count; i++) {
      events.push({ timeOffset: groupTime, type: group.type });
      groupTime += group.interval;
    }
    if (group.startAt === undefined) {
      cursor = groupTime;
    } else if (groupTime > cursor) {
      // Advance cursor slightly only if an overlapping group stretches well past
      cursor = Math.max(cursor, group.startAt + group.delayBefore + group.interval * Math.min(2, group.count));
    }
  }
  events.sort((a, b) => a.timeOffset - b.timeOffset);
  return events;
}
