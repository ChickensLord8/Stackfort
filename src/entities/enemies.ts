import { EnemyDefinition, EnemyEntity, EnemyType } from '../types';

export const ENEMY_DEFS: Record<EnemyType, EnemyDefinition> = {
  [EnemyType.Swarmer]: {
    type: EnemyType.Swarmer,
    name: 'Swarmer',
    maxHp: 34,
    armor: 0,
    speed: 2.35,
    reward: 7,
    livesCost: 1,
    radius: 10,
    slowResist: 0,
    accentColor: '#d94d3b',
  },
  [EnemyType.Raider]: {
    type: EnemyType.Raider,
    name: 'Raider',
    maxHp: 78,
    armor: 2,
    speed: 1.55,
    reward: 11,
    livesCost: 1,
    radius: 12,
    slowResist: 0.1,
    accentColor: '#c95c34',
  },
  [EnemyType.Sprinter]: {
    type: EnemyType.Sprinter,
    name: 'Windrunner',
    maxHp: 58,
    armor: 0,
    speed: 2.95,
    reward: 13,
    livesCost: 1,
    radius: 11,
    slowResist: 0.15,
    accentColor: '#10b981',
  },
  [EnemyType.Brute]: {
    type: EnemyType.Brute,
    name: 'War Brute',
    maxHp: 150,
    armor: 5,
    speed: 1.24,
    reward: 18,
    livesCost: 2,
    radius: 14,
    slowResist: 0.2,
    accentColor: '#b45309',
  },
  [EnemyType.Shaman]: {
    type: EnemyType.Shaman,
    name: 'Runepriest',
    maxHp: 115,
    armor: 2,
    speed: 1.18,
    reward: 22,
    livesCost: 2,
    radius: 13,
    slowResist: 0.22,
    accentColor: '#14b8a6',
    healRadius: 1.9,
    healRatio: 0.085,
    healInterval: 2.4,
  },
  [EnemyType.Tank]: {
    type: EnemyType.Tank,
    name: 'Iron Tank',
    maxHp: 215,
    armor: 8,
    speed: 0.92,
    reward: 24,
    livesCost: 2,
    radius: 16,
    slowResist: 0.3,
    accentColor: '#5c6670',
  },
  [EnemyType.Boss]: {
    type: EnemyType.Boss,
    name: 'Dreadnought',
    maxHp: 960,
    armor: 12,
    speed: 0.64,
    reward: 95,
    livesCost: 5,
    radius: 22,
    slowResist: 0.45,
    accentColor: '#7a2c54',
  },
  [EnemyType.Titan]: {
    type: EnemyType.Titan,
    name: 'Siege Colossus',
    maxHp: 2050,
    armor: 16,
    speed: 0.56,
    reward: 195,
    livesCost: 8,
    radius: 25,
    slowResist: 0.58,
    accentColor: '#ea580c',
  },
};

export function isBossEnemy(type: EnemyType): boolean {
  return type === EnemyType.Boss || type === EnemyType.Titan;
}

export function createEmptyEnemyCounts(): Record<EnemyType, number> {
  return {
    [EnemyType.Swarmer]: 0,
    [EnemyType.Raider]: 0,
    [EnemyType.Sprinter]: 0,
    [EnemyType.Brute]: 0,
    [EnemyType.Shaman]: 0,
    [EnemyType.Tank]: 0,
    [EnemyType.Boss]: 0,
    [EnemyType.Titan]: 0,
  };
}

/**
 * Calculates damage dealt after armor mitigation.
 * Guarantees at least 20% of raw damage gets through so high-armor tanks remain killable.
 */
export function calculateMitigatedDamage(rawDamage: number, armor: number): number {
  if (rawDamage <= 0) return 0;
  const minThrough = rawDamage * 0.2;
  return Math.max(minThrough, rawDamage - armor);
}

/**
 * Applies a frost slow debuff respecting enemy resistance.
 * Refreshes duration if stronger or equal potency.
 */
export function applySlowDebuff(
  enemy: EnemyEntity,
  slowFactor: number,
  duration: number,
): void {
  if (slowFactor <= 0 || duration <= 0) return;
  const effectiveFactor = Math.min(0.68, slowFactor * (1 - enemy.slowResist * 0.6));
  const effectiveDuration = duration * (1 - enemy.slowResist * 0.35);

  if (effectiveFactor >= enemy.slowFactor || enemy.slowTimer <= 0.1) {
    enemy.slowFactor = effectiveFactor;
    enemy.slowTimer = Math.max(enemy.slowTimer, effectiveDuration);
  }
}

export function getEffectiveEnemySpeed(enemy: EnemyEntity): number {
  const multiplier = enemy.slowTimer > 0 ? 1 - enemy.slowFactor : 1;
  return enemy.baseSpeed * Math.max(0.28, multiplier);
}
