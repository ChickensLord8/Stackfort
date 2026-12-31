import {
  EnemyEntity,
  SELL_REFUND_RATIO,
  TargetingMode,
  TILE_SIZE,
  TowerDefinition,
  TowerEntity,
  TowerTierStats,
  TowerType,
} from '../types';

export const TOWER_DEFS: Record<TowerType, TowerDefinition> = {
  [TowerType.Archer]: {
    type: TowerType.Archer,
    name: 'Archer',
    role: 'Rapid single-target',
    hotkey: '1',
    cost: 40,
    accentColor: '#e2a84b',
    tiers: [
      {
        damage: 12,
        range: 3.1,
        fireRate: 2.2,
        splashRadius: 0,
        slowFactor: 0,
        slowDuration: 0,
        projectileSpeed: 540,
        upgradeCost: 55,
      },
      {
        damage: 21,
        range: 3.5,
        fireRate: 2.7,
        splashRadius: 0,
        slowFactor: 0,
        slowDuration: 0,
        projectileSpeed: 600,
        upgradeCost: 95,
      },
      {
        damage: 35,
        range: 4.0,
        fireRate: 3.3,
        splashRadius: 0,
        slowFactor: 0,
        slowDuration: 0,
        projectileSpeed: 660,
        upgradeCost: 0,
      },
    ],
  },
  [TowerType.Mortar]: {
    type: TowerType.Mortar,
    name: 'Mortar',
    role: 'Heavy AoE splash',
    hotkey: '2',
    cost: 85,
    accentColor: '#d96c43',
    tiers: [
      {
        damage: 40,
        range: 3.9,
        fireRate: 0.52,
        splashRadius: 1.2,
        slowFactor: 0,
        slowDuration: 0,
        projectileSpeed: 230,
        upgradeCost: 105,
      },
      {
        damage: 68,
        range: 4.3,
        fireRate: 0.62,
        splashRadius: 1.42,
        slowFactor: 0,
        slowDuration: 0,
        projectileSpeed: 250,
        upgradeCost: 165,
      },
      {
        damage: 112,
        range: 4.8,
        fireRate: 0.72,
        splashRadius: 1.7,
        slowFactor: 0,
        slowDuration: 0,
        projectileSpeed: 270,
        upgradeCost: 0,
      },
    ],
  },
  [TowerType.Frost]: {
    type: TowerType.Frost,
    name: 'Frost',
    role: 'Slow + Shatter combo',
    hotkey: '3',
    cost: 60,
    accentColor: '#5ec4e8',
    tiers: [
      {
        damage: 9,
        range: 2.95,
        fireRate: 1.05,
        splashRadius: 0.9,
        slowFactor: 0.38,
        slowDuration: 2.4,
        projectileSpeed: 390,
        upgradeCost: 75,
      },
      {
        damage: 16,
        range: 3.35,
        fireRate: 1.25,
        splashRadius: 1.08,
        slowFactor: 0.48,
        slowDuration: 3.0,
        projectileSpeed: 430,
        upgradeCost: 125,
      },
      {
        damage: 27,
        range: 3.75,
        fireRate: 1.45,
        splashRadius: 1.25,
        slowFactor: 0.58,
        slowDuration: 3.6,
        projectileSpeed: 470,
        upgradeCost: 0,
      },
    ],
  },
  [TowerType.Arc]: {
    type: TowerType.Arc,
    name: 'Tesla',
    role: 'Chain lightning · pierces armor',
    hotkey: '4',
    cost: 105,
    accentColor: '#a78bfa',
    tiers: [
      {
        damage: 22,
        range: 3.15,
        fireRate: 1.0,
        splashRadius: 0,
        slowFactor: 0,
        slowDuration: 0,
        projectileSpeed: 9999,
        upgradeCost: 125,
        chainCount: 3,
        armorPierce: 0.5,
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
        armorPierce: 0.65,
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
        armorPierce: 0.8,
      },
    ],
  },
};

export const TOWER_ORDER: TowerType[] = [
  TowerType.Archer,
  TowerType.Mortar,
  TowerType.Frost,
  TowerType.Arc,
];

export const MP_TOWER_ORDER: TowerType[] = [
  TowerType.Archer,
  TowerType.Mortar,
  TowerType.Frost,
];

/** Finds chained enemy targets starting from `primary`, jumping to nearest unhit neighbor within `jumpRadiusPx`. */
export function findChainTargets(
  primary: EnemyEntity,
  allEnemies: EnemyEntity[],
  maxCount: number,
  jumpRadiusPx = 2.35 * TILE_SIZE,
): EnemyEntity[] {
  const result: EnemyEntity[] = [primary];
  const visited = new Set<number>([primary.id]);
  const maxDistSq = jumpRadiusPx * jumpRadiusPx;

  let current = primary;
  while (result.length < maxCount) {
    let next: EnemyEntity | null = null;
    let bestSq = maxDistSq;
    for (let i = 0; i < allEnemies.length; i++) {
      const candidate = allEnemies[i];
      if (candidate.dead || candidate.reachedBase || visited.has(candidate.id)) continue;
      const dx = candidate.x - current.x;
      const dy = candidate.y - current.y;
      const dSq = dx * dx + dy * dy;
      if (dSq <= bestSq) {
        bestSq = dSq;
        next = candidate;
      }
    }
    if (!next) break;
    visited.add(next.id);
    result.push(next);
    current = next;
  }

  return result;
}

export function getTowerStats(tower: TowerEntity): TowerTierStats {
  return TOWER_DEFS[tower.type].tiers[tower.tier];
}

export function getSellRefund(tower: TowerEntity): number {
  return Math.round(tower.totalInvested * SELL_REFUND_RATIO);
}

export function canUpgradeTower(tower: TowerEntity, currentGold: number): boolean {
  if (tower.tier >= 2) return false;
  const cost = getTowerStats(tower).upgradeCost;
  return cost > 0 && currentGold >= cost;
}

export function selectTargetEnemy(
  tower: TowerEntity,
  enemies: EnemyEntity[],
): EnemyEntity | null {
  const stats = getTowerStats(tower);
  const maxDist = stats.range * TILE_SIZE;
  const maxDistSq = maxDist * maxDist;

  let best: EnemyEntity | null = null;
  let bestScore = -Infinity;

  for (let i = 0; i < enemies.length; i++) {
    const enemy = enemies[i];
    if (enemy.dead || enemy.reachedBase) continue;

    const dx = enemy.x - tower.x;
    const dy = enemy.y - tower.y;
    const dSq = dx * dx + dy * dy;
    if (dSq > maxDistSq) continue;

    let score: number;
    switch (tower.targeting) {
      case TargetingMode.First:
        // Smallest distance to base wins
        score = -enemy.distToBase;
        break;
      case TargetingMode.Closest:
        score = -dSq;
        break;
      case TargetingMode.Strongest:
        // Prioritize highest current HP, tie-break by closest to base
        score = enemy.hp * 1000 - enemy.distToBase * 0.01;
        break;
    }

    if (score > bestScore) {
      bestScore = score;
      best = enemy;
    }
  }

  return best;
}

/** Smoothly rotates `current` angle toward `target` by at most `maxStep` radians. */
export function rotateAngleToward(current: number, target: number, maxStep: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  if (Math.abs(diff) <= maxStep) return target;
  return current + Math.sign(diff) * maxStep;
}
