import { createEmptyEnemyCounts } from '../entities/enemies';
import { EnemyType, WaveDefinition, WaveModifier } from '../types';

export const WAVE_MODIFIER_LABELS: Record<WaveModifier, string> = {
  standard: '',
  haste: 'Swift',
  armored: 'Armored',
  swarm: 'Swarm',
  bounty: 'Bounty +50%',
  regen: 'Regen',
};

export function getWaveModifierLabel(modifier: WaveModifier | undefined): string {
  if (!modifier || modifier === 'standard') return '';
  return WAVE_MODIFIER_LABELS[modifier];
}

/**
 * 35-wave handcrafted campaign organized across 5 escalating acts, followed by
 * infinite procedural Endless Mode waves via `generateEndlessWave`:
 * - Act I (1–6): Frontier Skirmish (Raider, Swarmer, Windrunner, War Brute, Dreadnought)
 * - Act II (7–13): The Iron Siege (Iron Tank, Runepriest, Broodmother)
 * - Act III (14–20): Spectral Rift (Phantom, Shieldbearer, Siege Colossus)
 * - Act IV (21–27): Warlord's March (Warlord haste champion, wave modifiers intensify)
 * - Act V (28–35): Citadel Reckoning (multi-colossus sieges culminating in Wave 35 finale)
 */
export const WAVES: WaveDefinition[] = [
  // ── ACT I: FRONTIER SKIRMISH ──
  {
    waveNumber: 1,
    title: 'Scout Vanguard',
    clearBonus: 35,
    groups: [{ type: EnemyType.Raider, count: 8, interval: 0.95, delayBefore: 0 }],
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
    modifier: 'haste',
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
    clearBonus: 110,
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
    clearBonus: 82,
    groups: [
      { type: EnemyType.Tank, count: 3, interval: 1.9, delayBefore: 0 },
      { type: EnemyType.Brute, count: 6, interval: 1.25, delayBefore: 0, startAt: 1.6 },
      { type: EnemyType.Sprinter, count: 8, interval: 0.5, delayBefore: 0.8 },
    ],
  },
  {
    waveNumber: 8,
    title: 'Brood Nest',
    clearBonus: 92,
    modifier: 'swarm',
    groups: [
      { type: EnemyType.Splitter, count: 6, interval: 1.35, delayBefore: 0 },
      { type: EnemyType.Raider, count: 10, interval: 0.6, delayBefore: 0, startAt: 2.0 },
      { type: EnemyType.Swarmer, count: 16, interval: 0.3, delayBefore: 0.6 },
    ],
  },
  {
    waveNumber: 9,
    title: 'Emerald Menders',
    clearBonus: 98,
    groups: [
      { type: EnemyType.Tank, count: 4, interval: 1.65, delayBefore: 0 },
      { type: EnemyType.Shaman, count: 3, interval: 2.1, delayBefore: 0, startAt: 1.2 },
      { type: EnemyType.Splitter, count: 5, interval: 1.45, delayBefore: 0, startAt: 2.6 },
    ],
  },
  {
    waveNumber: 10,
    title: 'Golden Caravan',
    clearBonus: 118,
    modifier: 'bounty',
    groups: [
      { type: EnemyType.Sprinter, count: 18, interval: 0.36, delayBefore: 0 },
      { type: EnemyType.Swarmer, count: 28, interval: 0.25, delayBefore: 0, startAt: 2.0 },
      { type: EnemyType.Brute, count: 7, interval: 1.1, delayBefore: 0.8 },
    ],
  },
  {
    waveNumber: 11,
    title: 'Twin Dreadnoughts',
    clearBonus: 155,
    groups: [
      { type: EnemyType.Boss, count: 1, interval: 2.5, delayBefore: 0 },
      { type: EnemyType.Shaman, count: 3, interval: 2.0, delayBefore: 0, startAt: 1.4 },
      { type: EnemyType.Splitter, count: 6, interval: 1.25, delayBefore: 0, startAt: 2.2 },
      { type: EnemyType.Boss, count: 1, interval: 2.5, delayBefore: 1.8 },
    ],
  },
  {
    waveNumber: 12,
    title: 'Armored Phalanx',
    clearBonus: 124,
    modifier: 'armored',
    groups: [
      { type: EnemyType.Tank, count: 7, interval: 1.35, delayBefore: 0 },
      { type: EnemyType.Brute, count: 10, interval: 0.9, delayBefore: 0, startAt: 2.0 },
      { type: EnemyType.Shaman, count: 4, interval: 1.9, delayBefore: 0, startAt: 3.0 },
    ],
  },
  {
    waveNumber: 13,
    title: 'Gale Blitz',
    clearBonus: 130,
    modifier: 'haste',
    groups: [
      { type: EnemyType.Sprinter, count: 22, interval: 0.32, delayBefore: 0 },
      { type: EnemyType.Splitter, count: 7, interval: 1.15, delayBefore: 0, startAt: 1.8 },
      { type: EnemyType.Tank, count: 4, interval: 1.45, delayBefore: 0, startAt: 4.5 },
    ],
  },

  // ── ACT III: SPECTRAL RIFT ──
  {
    waveNumber: 14,
    title: 'Spectral Scouts',
    clearBonus: 138,
    groups: [
      { type: EnemyType.Wraith, count: 10, interval: 0.78, delayBefore: 0 },
      { type: EnemyType.Raider, count: 14, interval: 0.5, delayBefore: 0, startAt: 1.8 },
      { type: EnemyType.Splitter, count: 6, interval: 1.2, delayBefore: 0, startAt: 3.2 },
    ],
  },
  {
    waveNumber: 15,
    title: 'Shieldwall Bastion',
    clearBonus: 148,
    groups: [
      { type: EnemyType.Bulwark, count: 6, interval: 1.4, delayBefore: 0 },
      { type: EnemyType.Shaman, count: 4, interval: 1.9, delayBefore: 0, startAt: 1.5 },
      { type: EnemyType.Wraith, count: 8, interval: 0.7, delayBefore: 0, startAt: 3.0 },
    ],
  },
  {
    waveNumber: 16,
    title: 'Siege Colossus',
    clearBonus: 225,
    groups: [
      { type: EnemyType.Bulwark, count: 5, interval: 1.35, delayBefore: 0 },
      { type: EnemyType.Titan, count: 1, interval: 3.5, delayBefore: 0, startAt: 2.2 },
      { type: EnemyType.Shaman, count: 4, interval: 1.9, delayBefore: 0, startAt: 3.6 },
      { type: EnemyType.Wraith, count: 10, interval: 0.62, delayBefore: 0.5 },
    ],
  },
  {
    waveNumber: 17,
    title: 'Endless Chitin',
    clearBonus: 158,
    modifier: 'swarm',
    groups: [
      { type: EnemyType.Splitter, count: 12, interval: 0.88, delayBefore: 0 },
      { type: EnemyType.Swarmer, count: 38, interval: 0.2, delayBefore: 0, startAt: 1.5 },
      { type: EnemyType.Sprinter, count: 16, interval: 0.36, delayBefore: 0, startAt: 3.0 },
    ],
  },
  {
    waveNumber: 18,
    title: 'Phantom Surge',
    clearBonus: 170,
    modifier: 'haste',
    groups: [
      { type: EnemyType.Wraith, count: 20, interval: 0.45, delayBefore: 0 },
      { type: EnemyType.Sprinter, count: 24, interval: 0.28, delayBefore: 0, startAt: 1.8 },
      { type: EnemyType.Bulwark, count: 5, interval: 1.3, delayBefore: 0, startAt: 4.0 },
    ],
  },
  {
    waveNumber: 19,
    title: 'Aegis Line',
    clearBonus: 182,
    modifier: 'regen',
    groups: [
      { type: EnemyType.Bulwark, count: 10, interval: 1.15, delayBefore: 0 },
      { type: EnemyType.Tank, count: 8, interval: 1.15, delayBefore: 0, startAt: 1.6 },
      { type: EnemyType.Shaman, count: 6, interval: 1.55, delayBefore: 0, startAt: 2.8 },
    ],
  },
  {
    waveNumber: 20,
    title: 'Dread Trio',
    clearBonus: 240,
    groups: [
      { type: EnemyType.Boss, count: 1, interval: 2.5, delayBefore: 0 },
      { type: EnemyType.Bulwark, count: 7, interval: 1.1, delayBefore: 0, startAt: 1.2 },
      { type: EnemyType.Boss, count: 2, interval: 3.6, delayBefore: 0, startAt: 4.2 },
      { type: EnemyType.Wraith, count: 12, interval: 0.55, delayBefore: 0, startAt: 3.6 },
    ],
  },

  // ── ACT IV: WARLORD'S MARCH ──
  {
    waveNumber: 21,
    title: 'Warhorn Vanguard',
    clearBonus: 195,
    groups: [
      { type: EnemyType.Warlord, count: 3, interval: 3.2, delayBefore: 0 },
      { type: EnemyType.Brute, count: 14, interval: 0.65, delayBefore: 0, startAt: 0.8 },
      { type: EnemyType.Wraith, count: 12, interval: 0.55, delayBefore: 0, startAt: 3.0 },
    ],
  },
  {
    waveNumber: 22,
    title: 'Treasure Horde',
    clearBonus: 210,
    modifier: 'bounty',
    groups: [
      { type: EnemyType.Splitter, count: 14, interval: 0.72, delayBefore: 0 },
      { type: EnemyType.Bulwark, count: 8, interval: 1.15, delayBefore: 0, startAt: 1.6 },
      { type: EnemyType.Warlord, count: 2, interval: 3.4, delayBefore: 0, startAt: 3.2 },
    ],
  },
  {
    waveNumber: 23,
    title: 'Iron Tempest',
    clearBonus: 222,
    modifier: 'armored',
    groups: [
      { type: EnemyType.Tank, count: 12, interval: 0.92, delayBefore: 0 },
      { type: EnemyType.Bulwark, count: 10, interval: 0.95, delayBefore: 0, startAt: 1.5 },
      { type: EnemyType.Warlord, count: 3, interval: 3.0, delayBefore: 0, startAt: 2.5 },
    ],
  },
  {
    waveNumber: 24,
    title: 'Shadow Stampede',
    clearBonus: 232,
    modifier: 'haste',
    groups: [
      { type: EnemyType.Wraith, count: 24, interval: 0.36, delayBefore: 0 },
      { type: EnemyType.Sprinter, count: 28, interval: 0.25, delayBefore: 0, startAt: 1.5 },
      { type: EnemyType.Warlord, count: 4, interval: 2.6, delayBefore: 0, startAt: 2.2 },
    ],
  },
  {
    waveNumber: 25,
    title: 'Crownbreaker Host',
    clearBonus: 290,
    groups: [
      { type: EnemyType.Titan, count: 1, interval: 4.0, delayBefore: 0 },
      { type: EnemyType.Warlord, count: 4, interval: 2.8, delayBefore: 0, startAt: 1.2 },
      { type: EnemyType.Boss, count: 2, interval: 3.4, delayBefore: 0, startAt: 2.4 },
      { type: EnemyType.Bulwark, count: 8, interval: 1.0, delayBefore: 0, startAt: 3.6 },
    ],
  },
  {
    waveNumber: 26,
    title: 'Verdant Choir',
    clearBonus: 245,
    modifier: 'regen',
    groups: [
      { type: EnemyType.Shaman, count: 10, interval: 1.2, delayBefore: 0 },
      { type: EnemyType.Bulwark, count: 12, interval: 0.9, delayBefore: 0, startAt: 0.8 },
      { type: EnemyType.Splitter, count: 12, interval: 0.72, delayBefore: 0, startAt: 2.8 },
    ],
  },
  {
    waveNumber: 27,
    title: 'Red Tide',
    clearBonus: 265,
    modifier: 'swarm',
    groups: [
      { type: EnemyType.Swarmer, count: 55, interval: 0.16, delayBefore: 0 },
      { type: EnemyType.Splitter, count: 16, interval: 0.56, delayBefore: 0, startAt: 1.2 },
      { type: EnemyType.Warlord, count: 5, interval: 2.4, delayBefore: 0, startAt: 2.4 },
    ],
  },

  // ── ACT V: CITADEL RECKONING ──
  {
    waveNumber: 28,
    title: 'Bastion Breakers',
    clearBonus: 280,
    modifier: 'armored',
    groups: [
      { type: EnemyType.Bulwark, count: 14, interval: 0.82, delayBefore: 0 },
      { type: EnemyType.Tank, count: 14, interval: 0.84, delayBefore: 0, startAt: 1.2 },
      { type: EnemyType.Warlord, count: 5, interval: 2.3, delayBefore: 0, startAt: 2.4 },
      { type: EnemyType.Boss, count: 2, interval: 3.2, delayBefore: 0, startAt: 5.0 },
    ],
  },
  {
    waveNumber: 29,
    title: 'Ghost Legion',
    clearBonus: 290,
    modifier: 'haste',
    groups: [
      { type: EnemyType.Wraith, count: 32, interval: 0.3, delayBefore: 0 },
      { type: EnemyType.Warlord, count: 6, interval: 2.1, delayBefore: 0, startAt: 1.0 },
      { type: EnemyType.Sprinter, count: 30, interval: 0.22, delayBefore: 0, startAt: 3.0 },
    ],
  },
  {
    waveNumber: 30,
    title: 'Twin Colossi',
    clearBonus: 340,
    groups: [
      { type: EnemyType.Titan, count: 2, interval: 4.8, delayBefore: 0 },
      { type: EnemyType.Shaman, count: 8, interval: 1.3, delayBefore: 0, startAt: 1.4 },
      { type: EnemyType.Bulwark, count: 12, interval: 0.82, delayBefore: 0, startAt: 2.2 },
      { type: EnemyType.Warlord, count: 4, interval: 2.5, delayBefore: 0, startAt: 4.2 },
    ],
  },
  {
    waveNumber: 31,
    title: 'Plunder Storm',
    clearBonus: 315,
    modifier: 'bounty',
    groups: [
      { type: EnemyType.Splitter, count: 22, interval: 0.45, delayBefore: 0 },
      { type: EnemyType.Wraith, count: 22, interval: 0.36, delayBefore: 0, startAt: 1.4 },
      { type: EnemyType.Boss, count: 3, interval: 2.8, delayBefore: 0, startAt: 3.0 },
    ],
  },
  {
    waveNumber: 32,
    title: 'Immortal Bulwark',
    clearBonus: 330,
    modifier: 'regen',
    groups: [
      { type: EnemyType.Bulwark, count: 18, interval: 0.72, delayBefore: 0 },
      { type: EnemyType.Shaman, count: 10, interval: 1.15, delayBefore: 0, startAt: 1.2 },
      { type: EnemyType.Warlord, count: 6, interval: 2.0, delayBefore: 0, startAt: 2.4 },
      { type: EnemyType.Titan, count: 1, interval: 4.0, delayBefore: 0, startAt: 5.0 },
    ],
  },
  {
    waveNumber: 33,
    title: 'Obsidian Stampede',
    clearBonus: 350,
    modifier: 'haste',
    groups: [
      { type: EnemyType.Wraith, count: 34, interval: 0.28, delayBefore: 0 },
      { type: EnemyType.Tank, count: 16, interval: 0.7, delayBefore: 0, startAt: 1.0 },
      { type: EnemyType.Warlord, count: 8, interval: 1.85, delayBefore: 0, startAt: 1.8 },
      { type: EnemyType.Boss, count: 3, interval: 2.8, delayBefore: 0, startAt: 4.2 },
    ],
  },
  {
    waveNumber: 34,
    title: 'Sovereign Vanguard',
    clearBonus: 390,
    modifier: 'armored',
    groups: [
      { type: EnemyType.Titan, count: 2, interval: 4.2, delayBefore: 0 },
      { type: EnemyType.Bulwark, count: 16, interval: 0.72, delayBefore: 0, startAt: 1.0 },
      { type: EnemyType.Splitter, count: 18, interval: 0.52, delayBefore: 0, startAt: 2.4 },
      { type: EnemyType.Warlord, count: 6, interval: 2.0, delayBefore: 0, startAt: 3.4 },
    ],
  },
  {
    waveNumber: 35,
    title: 'Grand Citadel Reckoning',
    clearBonus: 540,
    groups: [
      { type: EnemyType.Bulwark, count: 14, interval: 0.75, delayBefore: 0 },
      { type: EnemyType.Warlord, count: 8, interval: 1.8, delayBefore: 0, startAt: 0.8 },
      { type: EnemyType.Boss, count: 4, interval: 2.9, delayBefore: 0, startAt: 1.8 },
      { type: EnemyType.Shaman, count: 10, interval: 1.2, delayBefore: 0, startAt: 2.6 },
      { type: EnemyType.Titan, count: 3, interval: 4.4, delayBefore: 0, startAt: 4.8 },
      { type: EnemyType.Wraith, count: 28, interval: 0.3, delayBefore: 0, startAt: 6.0 },
    ],
  },
];

const ENDLESS_MODIFIERS: WaveModifier[] = ['standard', 'haste', 'armored', 'swarm', 'bounty', 'regen'];

/** Generates escalating procedural waves beyond Wave 35 for Endless Mode. */
export function generateEndlessWave(waveNumber: number): WaveDefinition {
  const depth = Math.max(1, waveNumber - WAVES.length);
  const modifier = ENDLESS_MODIFIERS[(waveNumber - 1) % ENDLESS_MODIFIERS.length];
  const isMilestone = waveNumber % 5 === 0;
  const titans = isMilestone ? Math.min(8, 2 + Math.floor(depth / 3)) : Math.min(5, Math.floor(depth / 2));
  const bosses = 2 + Math.min(6, Math.floor(depth / 2));
  const warlords = 4 + Math.min(10, Math.floor(depth * 0.8));
  const bulwarks = 10 + Math.min(18, depth * 2);
  const wraiths = 16 + Math.min(28, depth * 2);
  const splitters = 10 + Math.min(20, depth * 2);
  const shamans = 6 + Math.min(12, Math.floor(depth * 0.9));

  const groups: WaveDefinition['groups'] = [
    { type: EnemyType.Bulwark, count: bulwarks, interval: Math.max(0.45, 0.78 - depth * 0.02), delayBefore: 0 },
    { type: EnemyType.Warlord, count: warlords, interval: Math.max(1.2, 2.0 - depth * 0.05), delayBefore: 0, startAt: 1.0 },
    { type: EnemyType.Splitter, count: splitters, interval: Math.max(0.35, 0.6 - depth * 0.02), delayBefore: 0, startAt: 2.2 },
    { type: EnemyType.Wraith, count: wraiths, interval: Math.max(0.22, 0.36 - depth * 0.015), delayBefore: 0, startAt: 3.0 },
    { type: EnemyType.Shaman, count: shamans, interval: Math.max(0.85, 1.25 - depth * 0.03), delayBefore: 0, startAt: 1.8 },
    { type: EnemyType.Boss, count: bosses, interval: Math.max(2.0, 2.9 - depth * 0.06), delayBefore: 0, startAt: 2.4 },
  ];
  if (titans > 0) {
    groups.push({
      type: EnemyType.Titan,
      count: titans,
      interval: Math.max(3.2, 4.4 - depth * 0.08),
      delayBefore: 0,
      startAt: 4.5,
    });
  }

  return {
    waveNumber,
    title: isMilestone ? `Endless Siege ${waveNumber}` : `Endless Surge ${waveNumber}`,
    clearBonus: 360 + depth * 45,
    modifier,
    groups,
  };
}

export function getWaveDefinition(waveNumber: number, allowEndless = false): WaveDefinition | null {
  if (waveNumber < 1) return null;
  if (waveNumber <= WAVES.length) return WAVES[waveNumber - 1];
  return allowEndless ? generateEndlessWave(waveNumber) : null;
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
  if (counts[EnemyType.Warlord] > 0) parts.push(`${counts[EnemyType.Warlord]}× Warlord`);
  if (counts[EnemyType.Bulwark] > 0) parts.push(`${counts[EnemyType.Bulwark]}× Shield`);
  if (counts[EnemyType.Tank] > 0) parts.push(`${counts[EnemyType.Tank]}× Tank`);
  if (counts[EnemyType.Shaman] > 0) parts.push(`${counts[EnemyType.Shaman]}× Shaman`);
  if (counts[EnemyType.Splitter] > 0) parts.push(`${counts[EnemyType.Splitter]}× Brood`);
  if (counts[EnemyType.Wraith] > 0) parts.push(`${counts[EnemyType.Wraith]}× Phantom`);
  if (counts[EnemyType.Brute] > 0) parts.push(`${counts[EnemyType.Brute]}× Brute`);
  if (counts[EnemyType.Sprinter] > 0) parts.push(`${counts[EnemyType.Sprinter]}× Runner`);
  if (counts[EnemyType.Raider] > 0) parts.push(`${counts[EnemyType.Raider]}× Raider`);
  if (counts[EnemyType.Swarmer] > 0) parts.push(`${counts[EnemyType.Swarmer]}× Swarm`);
  return parts.join(' · ');
}

export function getActLabel(waveNumber: number): string {
  if (waveNumber > WAVES.length) return 'Endless';
  if (waveNumber <= 6) return 'Act I';
  if (waveNumber <= 13) return 'Act II';
  if (waveNumber <= 20) return 'Act III';
  if (waveNumber <= 27) return 'Act IV';
  return 'Act V';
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
  // Smooth escalating HP curve across 35 campaign waves + steep Endless scaling:
  const base =
    1 +
    (waveNumber - 1) * 0.14 +
    Math.max(0, waveNumber - 8) * 0.05 +
    Math.max(0, waveNumber - 18) * 0.07 +
    Math.max(0, waveNumber - 27) * 0.09;
  const endlessDepth = Math.max(0, waveNumber - WAVES.length);
  return endlessDepth > 0 ? base * Math.pow(1.09, endlessDepth) : base;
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
