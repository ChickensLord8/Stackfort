import { EnemyType, WaveDefinition } from '../types';

export const WAVES: WaveDefinition[] = [
  {
    waveNumber: 1,
    title: 'Scout Vanguard',
    clearBonus: 35,
    groups: [
      { type: EnemyType.Raider, count: 6, interval: 1.05, delayBefore: 0 },
    ],
  },
  {
    waveNumber: 2,
    title: 'Crimson Swarm',
    clearBonus: 40,
    groups: [
      { type: EnemyType.Swarmer, count: 10, interval: 0.52, delayBefore: 0 },
      { type: EnemyType.Raider, count: 4, interval: 0.9, delayBefore: 1.2 },
    ],
  },
  {
    waveNumber: 3,
    title: 'Iron Escort',
    clearBonus: 50,
    groups: [
      { type: EnemyType.Tank, count: 2, interval: 2.2, delayBefore: 0 },
      { type: EnemyType.Raider, count: 8, interval: 0.78, delayBefore: 1.0 },
    ],
  },
  {
    waveNumber: 4,
    title: 'Swift Pack',
    clearBonus: 55,
    groups: [
      { type: EnemyType.Swarmer, count: 18, interval: 0.36, delayBefore: 0 },
      { type: EnemyType.Tank, count: 2, interval: 2.0, delayBefore: 1.2 },
    ],
  },
  {
    waveNumber: 5,
    title: 'Siege Column',
    clearBonus: 70,
    groups: [
      { type: EnemyType.Tank, count: 5, interval: 1.75, delayBefore: 0 },
      { type: EnemyType.Swarmer, count: 12, interval: 0.38, delayBefore: 0.8 },
    ],
  },
  {
    waveNumber: 6,
    title: 'Stonebreaker Boss',
    clearBonus: 95,
    groups: [
      { type: EnemyType.Raider, count: 6, interval: 0.7, delayBefore: 0 },
      { type: EnemyType.Boss, count: 1, interval: 3.0, delayBefore: 1.5 },
      { type: EnemyType.Swarmer, count: 10, interval: 0.4, delayBefore: 1.0 },
    ],
  },
  {
    waveNumber: 7,
    title: 'Skirmish Flood',
    clearBonus: 80,
    groups: [
      { type: EnemyType.Swarmer, count: 24, interval: 0.3, delayBefore: 0 },
      { type: EnemyType.Raider, count: 12, interval: 0.55, delayBefore: 1.0 },
    ],
  },
  {
    waveNumber: 8,
    title: 'Armored Phalanx',
    clearBonus: 95,
    groups: [
      { type: EnemyType.Tank, count: 7, interval: 1.45, delayBefore: 0 },
      { type: EnemyType.Raider, count: 10, interval: 0.55, delayBefore: 0.8 },
      { type: EnemyType.Tank, count: 3, interval: 1.35, delayBefore: 1.2 },
    ],
  },
  {
    waveNumber: 9,
    title: 'Twin Dreadnoughts',
    clearBonus: 125,
    groups: [
      { type: EnemyType.Boss, count: 1, interval: 2.5, delayBefore: 0 },
      { type: EnemyType.Swarmer, count: 16, interval: 0.32, delayBefore: 1.0 },
      { type: EnemyType.Boss, count: 1, interval: 2.5, delayBefore: 2.0 },
    ],
  },
  {
    waveNumber: 10,
    title: 'Grand Citadel Assault',
    clearBonus: 160,
    groups: [
      { type: EnemyType.Tank, count: 6, interval: 1.2, delayBefore: 0 },
      { type: EnemyType.Swarmer, count: 24, interval: 0.25, delayBefore: 0.6 },
      { type: EnemyType.Boss, count: 2, interval: 4.0, delayBefore: 1.5 },
      { type: EnemyType.Raider, count: 10, interval: 0.45, delayBefore: 1.0 },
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

/**
 * Bonus gold awarded for calling the next wave early.
 * Scales linearly from 0 up to 25 (plus wave * 3) depending on remaining wait time.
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
  // Smooth escalating HP curve across the 10 waves
  return 1 + (waveNumber - 1) * 0.22 + Math.max(0, waveNumber - 5) * 0.08;
}

export interface SpawnEvent {
  timeOffset: number;
  type: EnemyType;
}

export function buildSpawnSchedule(wave: WaveDefinition): SpawnEvent[] {
  const events: SpawnEvent[] = [];
  let cursor = 0;
  for (const group of wave.groups) {
    cursor += group.delayBefore;
    for (let i = 0; i < group.count; i++) {
      events.push({ timeOffset: cursor, type: group.type });
      cursor += group.interval;
    }
  }
  return events;
}
