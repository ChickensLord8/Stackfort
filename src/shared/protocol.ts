import { EnemyType, GridCoord, TargetingMode, TowerType } from '../types';
import { MapId, MpEmoteId, PlayerRole, RematchVote, RoomPhase } from './mpRules';

export interface LobbyPlayerInfo {
  role: PlayerRole;
  name: string;
  connected: boolean;
  ready: boolean;
}

export interface RoomSummary {
  code: string;
  mapId: MapId;
  phase: RoomPhase;
  countdown: number;
  defender: LobbyPlayerInfo | null;
  attacker: LobbyPlayerInfo | null;
  spectatorCount: number;
  winner: PlayerRole | null;
  winReason: 'breach' | 'survived' | 'forfeit' | null;
  matchNumber: number;
  defenderWins: number;
  attackerWins: number;
  defenderRematchVote: RematchVote | null;
  attackerRematchVote: RematchVote | null;
}

export interface OpenRoomListing {
  code: string;
  mapId: MapId;
  phase: RoomPhase;
  hostName: string;
  playerNames: string[];
  openRole: PlayerRole | null;
  spectatorCount: number;
  createdAt: number;
}

export interface NetTower {
  id: number;
  type: TowerType;
  col: number;
  row: number;
  tier: 0 | 1 | 2;
  angle: number;
  targeting: TargetingMode;
  totalInvested: number;
  kills: number;
  damageDealt: number;
}

export interface NetEnemy {
  id: number;
  type: EnemyType;
  x: number;
  y: number;
  angle: number;
  hp: number;
  maxHp: number;
  armor: number;
  slowTimer: number;
  hasteTimer: number;
  distToBase: number;
}

export interface NetProjectile {
  id: number;
  kind: 'arrow' | 'mortar' | 'frost';
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  targetId: number | null;
  progress: number;
  duration: number;
  arcHeight: number;
  angle: number;
}

export interface MatchSnapshot {
  tick: number;
  elapsed: number;
  timeRemaining: number;
  siegePhase: number;
  siegeLabel: string;
  lives: number;
  maxLives: number;
  defenderGold: number;
  defenderIncome: number;
  attackerEssence: number;
  attackerIncome: number;
  barrageCooldown: number;
  hasteCooldown: number;
  hasteActiveTimer: number;
  activeEnemies: number;
  spawnQueueCounts: Record<EnemyType, number>;
  path: GridCoord[];
  towers: NetTower[];
  enemies: NetEnemy[];
  projectiles: NetProjectile[];
  stats: {
    towersBuilt: number;
    unitsSent: number;
    enemiesDefeated: number;
    totalDefenderGold: number;
    totalAttackerEssence: number;
    peakPathLength: number;
  };
}

export type NetEvent =
  | { kind: 'shot'; towerId: number; towerType: TowerType; projectileId: number; x: number; y: number; angle: number }
  | { kind: 'impact'; projectileKind: 'arrow' | 'mortar' | 'frost'; x: number; y: number; splashPx: number }
  | { kind: 'kill'; enemyId: number; x: number; y: number; enemyType: EnemyType; reward: number }
  | { kind: 'breach'; enemyId: number; x: number; y: number; livesCost: number; breachEssence: number }
  | { kind: 'place'; towerId: number; col: number; row: number; towerType: TowerType }
  | { kind: 'upgrade'; towerId: number; x: number; y: number; tier: number }
  | { kind: 'sell'; towerId: number; x: number; y: number; refund: number }
  | { kind: 'spawn'; enemyType: EnemyType; x: number; y: number }
  | { kind: 'barrage'; x: number; y: number; radiusPx: number }
  | { kind: 'haste'; duration: number }
  | { kind: 'phase'; phase: number; label: string }
  | { kind: 'toast'; text: string; tone: 'info' | 'warn' | 'good'; targetRole?: PlayerRole }
  | { kind: 'ping'; role: PlayerRole; x: number; y: number }
  | { kind: 'emote'; role: PlayerRole; emote: MpEmoteId; label: string; name: string };

// ── Client -> Server Messages ──
export type ClientMessage =
  | { type: 'list_rooms' }
  | { type: 'quick_match'; name: string; preferredRole?: PlayerRole | 'any'; mapId?: MapId }
  | { type: 'create_room'; name: string; preferredRole?: PlayerRole | 'any'; mapId?: MapId }
  | { type: 'join_room'; code: string; name: string; token?: string }
  | { type: 'spectate_room'; code: string }
  | { type: 'set_map'; mapId: MapId }
  | { type: 'swap_role' }
  | { type: 'set_ready'; ready: boolean }
  | { type: 'leave_room' }
  | { type: 'place_tower'; towerType: TowerType; col: number; row: number }
  | { type: 'upgrade_tower'; towerId: number }
  | { type: 'sell_tower'; towerId: number }
  | { type: 'set_targeting'; towerId: number; mode: TargetingMode }
  | { type: 'use_barrage'; x: number; y: number }
  | { type: 'send_unit'; enemyType: EnemyType }
  | { type: 'use_haste' }
  | { type: 'rematch'; swapSides: boolean }
  | { type: 'cursor_ping'; x: number; y: number }
  | { type: 'send_emote'; emote: MpEmoteId }
  | { type: 'ping'; ts: number };

// ── Server -> Client Messages ──
export type ServerMessage =
  | { type: 'rooms_list'; rooms: OpenRoomListing[] }
  | { type: 'joined'; room: RoomSummary; role: PlayerRole | 'spectator'; token: string; snapshot?: MatchSnapshot }
  | { type: 'room_update'; room: RoomSummary }
  | { type: 'match_state'; snapshot: MatchSnapshot; events: NetEvent[] }
  | { type: 'match_ended'; room: RoomSummary; snapshot: MatchSnapshot }
  | { type: 'action_error'; message: string }
  | { type: 'pong'; ts: number };
