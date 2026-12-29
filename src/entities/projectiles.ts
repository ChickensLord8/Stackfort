import { ProjectileEntity, TowerEntity, TowerType } from '../types';
import { getTowerStats } from './towers';

export function createProjectile(
  id: number,
  tower: TowerEntity,
  targetX: number,
  targetY: number,
  targetId: number | null,
): ProjectileEntity {
  const stats = getTowerStats(tower);
  const muzzleOffset = tower.type === TowerType.Mortar ? 14 : 18;
  const startX = tower.x + Math.cos(tower.angle) * muzzleOffset;
  const startY = tower.y + Math.sin(tower.angle) * muzzleOffset;
  const startZ = tower.type === TowerType.Mortar ? 30 + tower.tier * 4 : tower.type === TowerType.Frost ? 34 + tower.tier * 5 : 28 + tower.tier * 5;

  const dx = targetX - startX;
  const dy = targetY - startY;
  const dist = Math.hypot(dx, dy);

  const kind: ProjectileEntity['kind'] =
    tower.type === TowerType.Mortar ? 'mortar' : tower.type === TowerType.Frost ? 'frost' : 'arrow';

  const duration =
    kind === 'mortar'
      ? Math.max(0.45, Math.min(1.05, dist / stats.projectileSpeed))
      : Math.max(0.08, dist / stats.projectileSpeed);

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
    arcHeight: kind === 'mortar' ? 68 + Math.min(54, dist * 0.25) : kind === 'frost' ? 14 : 8,
    damage: stats.damage,
    splashRadius: stats.splashRadius,
    slowFactor: stats.slowFactor,
    slowDuration: stats.slowDuration,
    angle: Math.atan2(dy, dx),
    active: true,
  };
}
