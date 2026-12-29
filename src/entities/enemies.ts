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
};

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
