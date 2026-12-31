import type { MapId } from './shared/mpRules';

export enum GamePhase {
  Title = 'title',
  Playing = 'playing',
  Paused = 'paused',
  Victory = 'victory',
  GameOver = 'gameover',
}

export enum TileType {
  Grass = 0,
  Path = 1,
  Water = 2,
  Rock = 3,
  Spawn = 4,
  Base = 5,
  Bridge = 6,
}

export enum TowerType {
  Archer = 'archer',
  Mortar = 'mortar',
  Frost = 'frost',
}

export enum TargetingMode {
  First = 'first',
  Closest = 'closest',
  Strongest = 'strongest',
}

export enum EnemyType {
  Swarmer = 'swarmer',
  Raider = 'raider',
  Sprinter = 'sprinter',
  Brute = 'brute',
  Shaman = 'shaman',
  Tank = 'tank',
  Boss = 'boss',
  Titan = 'titan',
}

export interface GridCoord {
  col: number;
  row: number;
}

export interface SceneryProp {
  id: number;
  kind:
    | 'pineA'
    | 'pineB'
    | 'pineSpruce'
    | 'oak'
    | 'autumn_tree'
    | 'cypress'
    | 'boulder'
    | 'pillar'
    | 'canyon_rock'
    | 'lantern'
    | 'brazier'
    | 'banner_blue'
    | 'banner_red'
    | 'reeds'
    | 'shrub'
    | 'log'
    | 'stump';
  col: number;
  row: number;
  offsetX: number;
  offsetY: number;
  rotation: number;
  scale: number;
}

export interface TowerTierStats {
  damage: number;
  range: number; // in tiles
  fireRate: number; // shots per second
  splashRadius: number; // in tiles (0 = single target)
  slowFactor: number; // 0 = no slow, e.g. 0.45 means 45% speed reduction
  slowDuration: number; // seconds
  projectileSpeed: number; // world units per second
  upgradeCost: number; // cost to upgrade FROM this tier (0 if max tier)
}

export interface TowerDefinition {
  type: TowerType;
  name: string;
  role: string;
  hotkey: string;
  cost: number;
  accentColor: string;
  tiers: [TowerTierStats, TowerTierStats, TowerTierStats];
}

export interface TowerEntity {
  id: number;
  type: TowerType;
  col: number;
  row: number;
  x: number;
  y: number;
  tier: 0 | 1 | 2; // 0 = Tier 1, 1 = Tier 2, 2 = Tier 3
  angle: number; // turret rotation in radians
  cooldown: number;
  recoil: number; // 0..1 visual recoil bounce
  targeting: TargetingMode;
  totalInvested: number;
  kills: number;
  damageDealt: number;
  placeAnim: number; // 0..1 spawn/upgrade squash pop
  upgradeFlash: number; // 0..1 gold flash on upgrade
}

export interface EnemyDefinition {
  type: EnemyType;
  name: string;
  maxHp: number;
  armor: number; // flat damage reduction fraction or flat value (we use flat value with min 15%)
  speed: number; // tiles per second
  reward: number; // gold
  livesCost: number;
  radius: number; // world collision/bar scale
  slowResist: number; // 0 = full slow, 0.5 = half duration/potency
  accentColor: string;
  healRadius?: number; // tiles
  healRatio?: number; // fraction of ally maxHp restored per pulse
  healInterval?: number; // seconds between pulses
}

export interface EnemyEntity {
  id: number;
  type: EnemyType;
  x: number;
  y: number;
  angle: number;
  hp: number;
  maxHp: number;
  armor: number;
  baseSpeed: number;
  reward: number;
  livesCost: number;
  slowTimer: number;
  slowFactor: number;
  slowResist: number;
  hasteTimer?: number;
  healTimer?: number;
  hitFlash: number;
  walkPhase: number;
  squash: number;
  distToBase: number; // updated continuously for First targeting
  pathIndex: number;
  path: GridCoord[];
  dead: boolean;
  deathTimer: number; // >0 while playing KO topple animation
  deathAngle: number;
  reachedBase: boolean;
}

export interface ProjectileEntity {
  id: number;
  kind: 'arrow' | 'mortar' | 'frost';
  sourceTowerId: number;
  x: number;
  y: number;
  z: number; // height above ground
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  targetId: number | null;
  progress: number; // 0..1 for arcing mortar
  duration: number;
  speed: number;
  arcHeight: number;
  damage: number;
  splashRadius: number;
  slowFactor: number;
  slowDuration: number;
  angle: number;
  active: boolean;
}

export interface WaveGroup {
  type: EnemyType;
  count: number;
  interval: number; // seconds between spawns
  delayBefore: number; // seconds before group starts (relative to cursor unless startAt is set)
  startAt?: number; // optional absolute wave time offset for overlapping concurrent streams
}

export interface WaveDefinition {
  waveNumber: number;
  title: string;
  groups: WaveGroup[];
  clearBonus: number;
}

export interface SelectedTowerSnapshot {
  id: number;
  type: TowerType;
  name: string;
  tier: number; // 1..3
  maxTier: number;
  damage: number;
  range: number;
  fireRate: number;
  splashRadius: number;
  slowPercent: number;
  targeting: TargetingMode;
  upgradeCost: number;
  sellRefund: number;
  kills: number;
  damageDealt: number;
  canAffordUpgrade: boolean;
  nextTierDamage: number | null;
  nextTierRange: number | null;
  nextTierFireRate: number | null;
  nextTierSplash: number | null;
  nextTierSlowPercent: number | null;
}

export interface HudSnapshot {
  phase: GamePhase;
  mapId: MapId;
  lives: number;
  maxLives: number;
  gold: number;
  wave: number;
  totalWaves: number;
  waveActive: boolean;
  autoWave: boolean;
  betweenWaveTimer: number;
  earlySendBonus: number;
  enemiesRemaining: number;
  waveTotalEnemies: number;
  speed: 1 | 2;
  muted: boolean;
  selectedBuildTower: TowerType | null;
  selectedTower: SelectedTowerSnapshot | null;
  pathLength: number;
  enemiesDefeated: number;
  totalGoldEarned: number;
  elapsedTime: number;
  bestWave: number;
  isVictory: boolean;
  toast: string | null;
  toastTone: 'info' | 'warn' | 'good';
  nextWaveTitle: string;
  nextWaveSummary: string;
  nextWaveIsBoss: boolean;
}

export const GRID_COLS = 22;
export const GRID_ROWS = 12;
export const TILE_SIZE = 54;
export const WORLD_WIDTH = GRID_COLS * TILE_SIZE;
export const WORLD_HEIGHT = GRID_ROWS * TILE_SIZE;

export const INITIAL_LIVES = 20;
export const INITIAL_GOLD = 240;
export const SELL_REFUND_RATIO = 0.72;
export const BETWEEN_WAVE_DURATION = 16;
