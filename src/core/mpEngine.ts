import { createEmptyEnemyCounts } from '../entities/enemies';
import { getTowerStats, TOWER_DEFS } from '../entities/towers';
import { ParticleSystem } from '../rendering/particles';
import { GameRenderer } from '../rendering/renderer';
import {
  MapId,
  MP_BARRAGE_COST,
  MP_BARRAGE_RADIUS,
  MP_HASTE_COST,
  MP_UNIT_CARDS,
  MpEmoteId,
  MpUnitType,
  PlayerRole,
} from '../shared/mpRules';
import {
  MatchSnapshot,
  NetEnemy,
  NetEvent,
  NetProjectile,
  OpenRoomListing,
  RoomSummary,
  ServerMessage,
} from '../shared/protocol';
import {
  EnemyEntity,
  EnemyType,
  GamePhase,
  GridCoord,
  ProjectileEntity,
  SelectedTowerSnapshot,
  TargetingMode,
  TILE_SIZE,
  TowerEntity,
  TowerType,
} from '../types';
import { cellToWorld, createMapById, inBounds, WorldMap, worldToCell } from '../world/grid';
import { cellKey, PlacementCheckResult, validateTowerPlacement } from '../world/pathfinding';
import { SoundEngine } from './audio';
import { CameraTransform, InputManager } from './input';
import { ConnectionState, NetClient } from './netClient';

export interface MpHudState {
  connection: ConnectionState;
  room: RoomSummary | null;
  role: PlayerRole | 'spectator' | null;
  playerName: string;
  errorMessage: string | null;
  match: {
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
    pathLength: number;
    spawnQueueCounts: Record<EnemyType, number>;
    stats: MatchSnapshot['stats'];
  } | null;
  selectedBuildTower: TowerType | null;
  barrageAiming: boolean;
  selectedTower: SelectedTowerSnapshot | null;
  selectedTowerReadOnly: boolean;
  muted: boolean;
  toast: string | null;
  toastTone: 'info' | 'warn' | 'good';
  rttMs: number | null;
  openRooms: OpenRoomListing[];
  activeEmote: { id: number; role: PlayerRole; label: string; name: string } | null;
}

interface InterpEnemy extends EnemyEntity {
  targetX: number;
  targetY: number;
  targetAngle: number;
  seenTick: number;
}

interface InterpProjectile extends ProjectileEntity {
  seenTick: number;
}

export class MpGameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private renderer: GameRenderer;
  private particles: ParticleSystem;
  private sound: SoundEngine;
  private input: InputManager;
  private net: NetClient;
  private onStateUpdate: (state: MpHudState) => void;

  private map: WorldMap = createMapById('valley');
  private connection: ConnectionState = 'disconnected';
  private room: RoomSummary | null = null;
  private role: PlayerRole | 'spectator' | null = null;
  private playerName = 'Commander';
  private errorMessage: string | null = null;
  private latestSnapshot: MatchSnapshot | null = null;

  private towers = new Map<number, TowerEntity>();
  private occupiedCells = new Set<number>();
  private enemies = new Map<number, InterpEnemy>();
  private projectiles = new Map<number, InterpProjectile>();
  private currentPath: GridCoord[] = [];
  private latestTick = 0;

  private selectedBuildTower: TowerType | null = null;
  private barrageAiming = false;
  private selectedTowerId: number | null = null;
  private hoverCell: GridCoord | null = null;
  private lastHoverKey = -1;
  private hoverValidation: PlacementCheckResult | null = null;

  private time = 0;
  private trauma = 0;
  private baseHitFlash = 0;
  private toast: string | null = null;
  private toastTone: 'info' | 'warn' | 'good' = 'info';
  private toastTimer = 0;
  private rttMs: number | null = null;
  private openRooms: OpenRoomListing[] = [];
  private activeEmote: { id: number; role: PlayerRole; label: string; name: string } | null = null;
  private emoteTimer = 0;
  private emoteSeq = 0;
  private lastPingSentAt = 0;
  private lastPathMilestone = 0;
  private barrageWaves: Array<{ x: number; y: number; radiusPx: number; timer: number; count: number }> = [];
  private projTrailAccum = 0;
  private dirty = true;
  private lastPush = 0;
  private rafId = 0;
  private lastFrameTime = 0;
  private resizeObserver: ResizeObserver | null = null;
  private camera: CameraTransform = { offsetX: 0, offsetY: 0, scale: 1, cssWidth: 1280, cssHeight: 720 };

  constructor(canvas: HTMLCanvasElement, renderer: GameRenderer, onStateUpdate: (state: MpHudState) => void) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.renderer = renderer;
    this.particles = new ParticleSystem();
    this.sound = new SoundEngine();
    this.onStateUpdate = onStateUpdate;

    this.net = new NetClient({
      onMessage: (msg) => this.handleServerMessage(msg),
      onStatusChange: (status) => {
        this.connection = status;
        this.dirty = true;
        this.pushState(true);
      },
      onRttChange: (rttMs) => {
        this.rttMs = rttMs;
        this.dirty = true;
        this.pushState(false);
      },
    });

    this.input = new InputManager(
      canvas,
      () => this.camera,
      (wx, wy, btn, shiftKey) => this.handleCanvasClick(wx, wy, btn, shiftKey),
      () => this.cancelSelection(),
    );

    this.updateCanvasSize();
    const parent = this.canvas.parentElement ?? document.body;
    this.resizeObserver = new ResizeObserver(() => this.updateCanvasSize());
    this.resizeObserver.observe(parent);
    window.addEventListener('resize', this.handleWindowResize);

    this.lastFrameTime = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private handleWindowResize = () => this.updateCanvasSize();

  public dispose(): void {
    cancelAnimationFrame(this.rafId);
    this.input.dispose();
    this.net.dispose();
    window.removeEventListener('resize', this.handleWindowResize);
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
  }

  private updateCanvasSize(): void {
    const rect = this.canvas.parentElement?.getBoundingClientRect() ?? {
      width: window.innerWidth,
      height: window.innerHeight,
    };
    const cssWidth = Math.max(1, Math.floor(rect.width));
    const cssHeight = Math.max(1, Math.floor(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(cssWidth * dpr);
    this.canvas.height = Math.floor(cssHeight * dpr);
    this.canvas.style.width = `${cssWidth}px`;
    this.canvas.style.height = `${cssHeight}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const visualPhase = this.room?.phase === 'playing' || this.room?.phase === 'ended' ? GamePhase.Playing : GamePhase.Title;
    this.camera = this.renderer.computeCamera(cssWidth, cssHeight, visualPhase, this.time);
  }

  private showToast(text: string, tone: 'info' | 'warn' | 'good' = 'info', duration = 2.4): void {
    this.toast = text;
    this.toastTone = tone;
    this.toastTimer = duration;
    this.dirty = true;
  }

  // ── Public Lobby Actions ──
  public createRoom(name: string, preferredRole: PlayerRole | 'any', mapId: MapId = 'valley'): void {
    this.sound.unlock();
    this.playerName = name.trim() || 'Commander';
    this.errorMessage = null;
    this.net.send({ type: 'create_room', name: this.playerName, preferredRole, mapId });
    this.dirty = true;
    this.pushState(true);
  }

  public quickMatch(name: string, preferredRole: PlayerRole | 'any', mapId: MapId = 'valley'): void {
    this.sound.unlock();
    this.playerName = name.trim() || 'Commander';
    this.errorMessage = null;
    this.net.send({ type: 'quick_match', name: this.playerName, preferredRole, mapId });
    this.dirty = true;
    this.pushState(true);
  }

  public joinRoom(code: string, name: string): void {
    this.sound.unlock();
    this.playerName = name.trim() || 'Commander';
    this.errorMessage = null;
    const cleaned = code.trim().toUpperCase();
    const token = this.net.loadStoredToken(cleaned);
    this.net.send({ type: 'join_room', code: cleaned, name: this.playerName, token });
    this.dirty = true;
    this.pushState(true);
  }

  public spectateRoom(code: string, name: string): void {
    this.sound.unlock();
    this.playerName = name.trim() || 'Spectator';
    this.errorMessage = null;
    const cleaned = code.trim().toUpperCase();
    this.net.send({ type: 'spectate_room', code: cleaned });
    this.dirty = true;
    this.pushState(true);
  }

  public setMap(mapId: MapId): void {
    this.sound.unlock();
    this.net.send({ type: 'set_map', mapId });
  }

  public swapRole(): void {
    this.sound.unlock();
    this.net.send({ type: 'swap_role' });
  }

  public setReady(ready: boolean): void {
    this.sound.unlock();
    this.net.send({ type: 'set_ready', ready });
  }

  public leaveRoom(): void {
    this.net.send({ type: 'leave_room' });
    this.net.clearSession();
    this.room = null;
    this.role = null;
    this.latestSnapshot = null;
    this.clearWorldEntities();
    this.errorMessage = null;
    this.updateCanvasSize();
    this.dirty = true;
    this.pushState(true);
  }

  public requestRematch(swapSides: boolean): void {
    this.sound.unlock();
    this.net.send({ type: 'rematch', swapSides });
  }

  public requestRoomsList(): void {
    this.net.send({ type: 'list_rooms' });
  }

  public sendEmote(emote: MpEmoteId): void {
    this.sound.unlock();
    if (!this.room || this.room.phase !== 'playing' || this.role === 'spectator') return;
    this.net.send({ type: 'send_emote', emote });
  }

  public toggleMute(): void {
    this.sound.unlock();
    this.sound.toggleMute();
    this.dirty = true;
    this.pushState(true);
  }

  // ── Public Match Actions ──
  public selectBuildTower(type: TowerType | null): void {
    this.sound.unlock();
    if (this.role !== 'defender' || this.room?.phase !== 'playing') return;
    this.barrageAiming = false;
    if (this.selectedBuildTower === type) {
      this.selectedBuildTower = null;
    } else {
      this.selectedBuildTower = type;
      this.selectedTowerId = null;
    }
    this.lastHoverKey = -1;
    this.dirty = true;
    this.pushState(true);
  }

  public toggleBarrageAim(): void {
    this.sound.unlock();
    if (this.role !== 'defender' || this.room?.phase !== 'playing') return;
    if (!this.latestSnapshot) return;
    if (this.latestSnapshot.barrageCooldown > 0) {
      this.showToast('Arrow Rain recharging', 'warn', 1.4);
      return;
    }
    if (this.latestSnapshot.defenderGold < MP_BARRAGE_COST) {
      this.showToast(`Need ${MP_BARRAGE_COST}g for Arrow Rain`, 'warn', 1.6);
      return;
    }
    this.barrageAiming = !this.barrageAiming;
    if (this.barrageAiming) {
      this.selectedBuildTower = null;
      this.selectedTowerId = null;
      this.showToast('Click the valley to unleash Arrow Rain!', 'info', 2.0);
    }
    this.dirty = true;
    this.pushState(true);
  }

  public upgradeSelectedTower(): void {
    this.sound.unlock();
    if (this.role !== 'defender' || this.selectedTowerId === null) return;
    this.net.send({ type: 'upgrade_tower', towerId: this.selectedTowerId });
  }

  public sellSelectedTower(): void {
    this.sound.unlock();
    if (this.role !== 'defender' || this.selectedTowerId === null) return;
    this.net.send({ type: 'sell_tower', towerId: this.selectedTowerId });
    this.selectedTowerId = null;
    this.dirty = true;
    this.pushState(true);
  }

  public setSelectedTowerTargeting(mode: TargetingMode): void {
    if (this.role !== 'defender' || this.selectedTowerId === null) return;
    this.net.send({ type: 'set_targeting', towerId: this.selectedTowerId, mode });
  }

  public sendUnit(type: MpUnitType): void {
    this.sound.unlock();
    if (this.role !== 'attacker' || this.room?.phase !== 'playing') return;
    const card = MP_UNIT_CARDS[type];
    if (this.latestSnapshot && this.latestSnapshot.attackerEssence < card.cost) {
      this.sound.playInvalid();
      this.showToast(`Need ${card.cost} Essence for ${card.name}`, 'warn', 1.5);
      return;
    }
    this.sound.playSpawnUnit();
    this.net.send({ type: 'send_unit', enemyType: type });
  }

  public triggerHaste(): void {
    this.sound.unlock();
    if (this.role !== 'attacker' || this.room?.phase !== 'playing') return;
    if (this.latestSnapshot && this.latestSnapshot.hasteCooldown > 0) {
      this.showToast('Warhorn recharging', 'warn', 1.4);
      return;
    }
    if (this.latestSnapshot && this.latestSnapshot.attackerEssence < MP_HASTE_COST) {
      this.sound.playInvalid();
      this.showToast(`Need ${MP_HASTE_COST} Essence for Warhorn`, 'warn', 1.6);
      return;
    }
    this.net.send({ type: 'use_haste' });
  }

  public cancelSelection(): void {
    this.selectedBuildTower = null;
    this.barrageAiming = false;
    this.selectedTowerId = null;
    this.lastHoverKey = -1;
    this.dirty = true;
    this.pushState(true);
  }

  // ── Server Message Handling (Idempotent!) ──
  private clearWorldEntities(): void {
    this.towers.clear();
    this.occupiedCells.clear();
    this.enemies.clear();
    this.projectiles.clear();
    this.currentPath = [];
    this.selectedTowerId = null;
    this.selectedBuildTower = null;
    this.barrageAiming = false;
    this.barrageWaves = [];
    this.lastPathMilestone = 0;
    this.particles.clear();
  }

  private syncMapFromRoom(room: RoomSummary): void {
    if (this.map.id !== room.mapId) {
      this.map = createMapById(room.mapId);
      this.lastHoverKey = -1;
      this.hoverValidation = null;
      this.dirty = true;
    }
  }

  private handleServerMessage(msg: ServerMessage): void {
    if (msg.type === 'rooms_list') {
      this.openRooms = msg.rooms;
      this.dirty = true;
      this.pushState(true);
      return;
    }

    if (msg.type === 'action_error') {
      this.errorMessage = msg.message;
      this.sound.playInvalid();
      this.showToast(msg.message, 'warn', 2.4);
      this.dirty = true;
      this.pushState(true);
      return;
    }

    if (msg.type === 'joined') {
      const prevPhase = this.room?.phase;
      this.room = msg.room;
      this.role = msg.role;
      this.errorMessage = null;
      this.syncMapFromRoom(msg.room);
      if (msg.role !== 'spectator') {
        this.net.saveSession(msg.room.code, msg.token, this.playerName);
      }
      if (msg.snapshot) {
        this.applySnapshot(msg.snapshot);
      } else if (msg.room.phase === 'lobby' || msg.room.phase === 'countdown') {
        this.clearWorldEntities();
        this.latestSnapshot = null;
      }
      if (prevPhase !== msg.room.phase) {
        this.updateCanvasSize();
      }
      if (msg.role === 'defender' && msg.room.phase === 'playing' && !this.selectedBuildTower) {
        this.selectedBuildTower = TowerType.Archer;
      } else if (msg.role === 'spectator') {
        this.selectedBuildTower = null;
        this.barrageAiming = false;
      }
      document.body.dataset.state =
        msg.room.phase === 'playing' ? 'playing' : msg.room.phase === 'ended' ? 'gameover' : 'title';
      this.dirty = true;
      this.pushState(true);
      return;
    }

    if (msg.type === 'room_update') {
      const prevPhase = this.room?.phase;
      this.room = msg.room;
      this.syncMapFromRoom(msg.room);
      if (prevPhase !== 'playing' && msg.room.phase === 'playing') {
        this.clearWorldEntities();
        this.sound.playWaveHorn();
        if (this.role === 'defender') {
          this.selectedBuildTower = TowerType.Archer;
        }
        this.updateCanvasSize();
        document.body.dataset.state = 'playing';
      }
      this.dirty = true;
      this.pushState(true);
      return;
    }

    if (msg.type === 'match_state') {
      this.applySnapshot(msg.snapshot);
      for (const ev of msg.events) {
        this.applyEvent(ev);
      }
      this.dirty = true;
      return;
    }

    if (msg.type === 'match_ended') {
      this.room = msg.room;
      this.syncMapFromRoom(msg.room);
      this.applySnapshot(msg.snapshot);
      if (this.role === 'spectator') {
        this.sound.playVictory();
      } else {
        const won = msg.room.winner === this.role;
        if (won) this.sound.playVictory();
        else this.sound.playDefeat();
      }
      document.body.dataset.state = 'gameover';
      this.dirty = true;
      this.pushState(true);
    }
  }

  private applySnapshot(snap: MatchSnapshot): void {
    this.latestSnapshot = snap;
    this.latestTick = snap.tick;
    this.currentPath = snap.path;

    // Idempotent tower sync
    const liveTowerIds = new Set<number>();
    const newOccupied = new Set<number>();
    for (const nt of snap.towers) {
      liveTowerIds.add(nt.id);
      newOccupied.add(cellKey(nt.col, nt.row));
      const existing = this.towers.get(nt.id);
      if (existing) {
        existing.tier = nt.tier;
        existing.angle = nt.angle;
        existing.targeting = nt.targeting;
        existing.totalInvested = nt.totalInvested;
        existing.kills = nt.kills;
        existing.damageDealt = nt.damageDealt;
      } else {
        const pos = cellToWorld(nt.col, nt.row);
        this.towers.set(nt.id, {
          id: nt.id,
          type: nt.type,
          col: nt.col,
          row: nt.row,
          x: pos.x,
          y: pos.y,
          tier: nt.tier,
          angle: nt.angle,
          cooldown: 0,
          recoil: 0,
          targeting: nt.targeting,
          totalInvested: nt.totalInvested,
          kills: nt.kills,
          damageDealt: nt.damageDealt,
          placeAnim: 1,
          upgradeFlash: 0,
        });
      }
    }
    for (const id of this.towers.keys()) {
      if (!liveTowerIds.has(id)) {
        this.towers.delete(id);
        if (this.selectedTowerId === id) this.selectedTowerId = null;
      }
    }
    this.occupiedCells = newOccupied;

    // Auto-clear barrage aim mode if defender can no longer afford it
    if (this.barrageAiming && (snap.defenderGold < MP_BARRAGE_COST || snap.barrageCooldown > 0)) {
      this.barrageAiming = false;
      this.dirty = true;
    }

    // Idempotent enemy sync with smooth interpolation targets
    for (const ne of snap.enemies) {
      this.syncEnemy(ne, snap.tick);
    }
    for (const [id, e] of this.enemies.entries()) {
      if (e.seenTick !== snap.tick && !e.dead) {
        // Removed on server (breached or died before kill event synced)
        this.enemies.delete(id);
      }
    }

    // Idempotent projectile sync
    for (const np of snap.projectiles) {
      this.syncProjectile(np, snap.tick);
    }
    for (const [id, p] of this.projectiles.entries()) {
      if (p.seenTick !== snap.tick) {
        this.projectiles.delete(id);
      }
    }
  }

  private syncEnemy(ne: NetEnemy, tick: number): void {
    const existing = this.enemies.get(ne.id);
    if (existing) {
      if (ne.hp < existing.hp) {
        existing.hitFlash = 1;
        existing.squash = 0.75;
      }
      existing.hp = ne.hp;
      existing.maxHp = ne.maxHp;
      existing.armor = ne.armor;
      existing.slowTimer = ne.slowTimer;
      existing.hasteTimer = ne.hasteTimer;
      existing.distToBase = ne.distToBase;
      existing.targetX = ne.x;
      existing.targetY = ne.y;
      existing.targetAngle = ne.angle;
      existing.seenTick = tick;
      return;
    }
    this.enemies.set(ne.id, {
      id: ne.id,
      type: ne.type,
      x: ne.x,
      y: ne.y,
      targetX: ne.x,
      targetY: ne.y,
      angle: ne.angle,
      targetAngle: ne.angle,
      hp: ne.hp,
      maxHp: ne.maxHp,
      armor: ne.armor,
      baseSpeed: 1,
      reward: 0,
      livesCost: 1,
      slowTimer: ne.slowTimer,
      slowFactor: ne.slowTimer > 0 ? 0.4 : 0,
      slowResist: 0,
      hasteTimer: ne.hasteTimer,
      hitFlash: 0,
      walkPhase: Math.random() * Math.PI * 2,
      squash: 0,
      distToBase: ne.distToBase,
      pathIndex: 0,
      path: [],
      dead: false,
      deathTimer: 0,
      deathAngle: 0,
      reachedBase: false,
      seenTick: tick,
    });
  }

  private syncProjectile(np: NetProjectile, tick: number): void {
    const t = Math.min(1, np.progress);
    const zArc = np.arcHeight * 4 * t * (1 - t);
    const x = np.startX + (np.targetX - np.startX) * t;
    const y = np.startY + (np.targetY - np.startY) * t;
    const existing = this.projectiles.get(np.id);
    if (existing) {
      existing.targetX = np.targetX;
      existing.targetY = np.targetY;
      existing.progress = np.progress;
      existing.x = x;
      existing.y = y;
      existing.z = 22 * (1 - t) + zArc;
      existing.angle = np.angle;
      existing.seenTick = tick;
      return;
    }
    this.projectiles.set(np.id, {
      id: np.id,
      kind: np.kind,
      sourceTowerId: 0,
      x,
      y,
      z: 24 + zArc,
      startX: np.startX,
      startY: np.startY,
      targetX: np.targetX,
      targetY: np.targetY,
      targetId: np.targetId,
      progress: np.progress,
      duration: np.duration,
      speed: 300,
      arcHeight: np.arcHeight,
      damage: 0,
      splashRadius: 0,
      slowFactor: 0,
      slowDuration: 0,
      angle: np.angle,
      active: true,
      seenTick: tick,
    });
  }

  private applyEvent(ev: NetEvent): void {
    if (ev.kind === 'shot') {
      const t = this.towers.get(ev.towerId);
      if (t) t.recoil = 1;
      if (ev.towerType === TowerType.Mortar) this.sound.playMortarFire();
      else if (ev.towerType === TowerType.Frost) this.sound.playFrost();
      else if (ev.towerType === TowerType.Arc) this.sound.playLightning();
      else this.sound.playArrow();
      return;
    }
    if (ev.kind === 'impact') {
      if (ev.projectileKind === 'mortar') {
        this.sound.playExplosion(false);
        this.particles.burst(ev.x, ev.y, 4, 18, ['#fb923c', '#fde047', '#57534e'], 125, 220, 4.5);
        this.particles.spawnShockwave(ev.x, ev.y, ev.splashPx || 64, '#fb923c', 0.36);
        this.trauma = Math.min(1, this.trauma + 0.14);
      } else if (ev.projectileKind === 'frost') {
        this.particles.burst(ev.x, ev.y, 6, 10, ['#e0f7ff', '#38bdf8', '#7dd3fc'], 85, 160, 3.4);
        this.particles.spawnShockwave(ev.x, ev.y, ev.splashPx || 48, '#7dd3fc', 0.3);
      } else {
        this.particles.burst(ev.x, ev.y, 10, 4, ['#fde68a', '#f8fafc'], 65, 150, 2.4);
      }
      return;
    }
    if (ev.kind === 'kill') {
      const isBoss = ev.enemyType === EnemyType.Boss;
      const existing = this.enemies.get(ev.enemyId);
      if (existing) {
        existing.dead = true;
        existing.deathTimer = isBoss ? 0.55 : 0.36;
        existing.deathAngle = existing.angle;
        existing.hp = 0;
      }
      this.sound.playEnemyKill(isBoss);
      this.particles.burst(
        ev.x,
        ev.y,
        12,
        isBoss ? 30 : 12,
        isBoss ? ['#fde047', '#fb923c', '#e879f9', '#f8fafc'] : ['#f87171', '#fca5a5', '#fde047'],
        isBoss ? 175 : 95,
        210,
        isBoss ? 5.2 : 3.4,
      );
      if (this.role === 'defender') {
        this.particles.spawnPopup(ev.x, ev.y - 6, `+${ev.reward}g`, '#fde047', isBoss ? 1.3 : 0.92);
      }
      if (isBoss) {
        this.trauma = Math.min(1, this.trauma + 0.5);
        this.particles.spawnShockwave(ev.x, ev.y, 76, '#fde047', 0.45);
      }
      return;
    }
    if (ev.kind === 'breach') {
      this.sound.playBaseHit();
      this.baseHitFlash = 1;
      this.trauma = Math.min(1, this.trauma + 0.4);
      this.particles.burst(ev.x, ev.y, 14, 16, ['#ef4444', '#fca5a5', '#fde047'], 120, 210, 4.2);
      if (this.role === 'attacker' && ev.breachEssence > 0) {
        this.particles.spawnPopup(ev.x, ev.y - 26, `+${ev.breachEssence} Ess!`, '#fdba74', 1.25);
      } else {
        this.particles.spawnPopup(ev.x, ev.y - 26, `-${ev.livesCost} ♥`, '#f87171', 1.25);
      }
      return;
    }
    if (ev.kind === 'place') {
      const pos = cellToWorld(ev.col, ev.row);
      this.sound.playPlace();
      this.particles.burst(pos.x, pos.y, 4, 12, ['#b89f72', '#d6c5a7', '#7b9c54'], 85, 180, 3.6);
      this.lastHoverKey = -1;
      if (this.role === 'defender') {
        const pathLen = Math.max(0, (this.latestSnapshot?.path.length ?? 1) - 1);
        const milestone = pathLen >= 40 ? 40 : pathLen >= 30 ? 30 : 0;
        if (milestone > this.lastPathMilestone) {
          this.lastPathMilestone = milestone;
          this.particles.spawnPopup(pos.x, pos.y - 28, `${milestone}-tile maze!`, '#7dd3fc', 1.15);
          this.showToast(`Maze reached ${milestone} tiles!`, 'good', 2.0);
        }
      }
      return;
    }
    if (ev.kind === 'upgrade') {
      const t = this.towers.get(ev.towerId);
      if (t) {
        t.placeAnim = 1;
        t.upgradeFlash = 1;
      }
      this.sound.playUpgrade();
      this.particles.burst(ev.x, ev.y, 18, 16, ['#fde047', '#f59e0b', '#fffbeb'], 110, 185, 3.8);
      this.particles.spawnShockwave(ev.x, ev.y, 38, '#fde047', 0.35);
      this.particles.spawnPopup(ev.x, ev.y - 14, `Tier ${ev.tier}!`, '#fde047', 1.12);
      return;
    }
    if (ev.kind === 'sell') {
      this.sound.playSell();
      this.particles.burst(ev.x, ev.y, 10, 12, ['#d6c5a7', '#facc15'], 95, 185, 3.4);
      this.particles.spawnPopup(ev.x, ev.y - 10, `+${ev.refund}g`, '#fde047', 1.05);
      this.lastHoverKey = -1;
      return;
    }
    if (ev.kind === 'spawn') {
      if (ev.enemyType === EnemyType.Boss) {
        this.sound.playWaveHorn();
        this.trauma = Math.min(1, this.trauma + 0.28);
        this.particles.spawnShockwave(ev.x, ev.y, 92, '#e879f9', 0.65);
        this.particles.burst(ev.x, ev.y, 12, 22, ['#e879f9', '#fb923c', '#fde047'], 135, 160, 4.2);
        if (this.role === 'defender') {
          this.showToast('Dreadnought Boss incoming!', 'warn', 3.0);
        }
      } else {
        this.particles.burst(ev.x, ev.y, 8, 6, ['#fb923c', '#f59e0b'], 55, 120, 2.8);
      }
      return;
    }
    if (ev.kind === 'barrage') {
      this.sound.playBarrage();
      this.particles.burst(ev.x, ev.y, 28, 22, ['#fb923c', '#fde047', '#ef4444', '#fffbeb'], 155, 250, 4.4);
      this.particles.spawnShockwave(ev.x, ev.y, ev.radiusPx, '#fb923c', 0.45);
      this.barrageWaves.push({ x: ev.x, y: ev.y, radiusPx: ev.radiusPx, timer: 0.06, count: 4 });
      this.trauma = Math.min(1, this.trauma + 0.38);
      return;
    }
    if (ev.kind === 'haste') {
      this.sound.playWarhorn();
      this.trauma = Math.min(1, this.trauma + 0.22);
      const sp = cellToWorld(this.map.spawn.col, this.map.spawn.row);
      this.particles.spawnShockwave(sp.x, sp.y, 120, '#fb923c', 0.55);
      return;
    }
    if (ev.kind === 'phase') {
      this.sound.playWaveHorn();
      return;
    }
    if (ev.kind === 'toast') {
      if (!ev.targetRole || ev.targetRole === this.role) {
        this.showToast(ev.text, ev.tone, 2.8);
      }
      return;
    }
    if (ev.kind === 'ping') {
      this.sound.playPing();
      this.particles.spawnShockwave(ev.x, ev.y, 44, ev.role === 'defender' ? '#60a5fa' : '#fb923c', 0.65);
      this.particles.spawnPopup(ev.x, ev.y - 14, ev.role === 'defender' ? 'DEF PING' : 'ATK PING', ev.role === 'defender' ? '#93c5fd' : '#fdba74', 0.9);
      return;
    }
    if (ev.kind === 'emote') {
      this.sound.playEmote();
      this.emoteSeq += 1;
      this.activeEmote = { id: this.emoteSeq, role: ev.role, label: ev.label, name: ev.name };
      this.emoteTimer = 2.8;
      this.dirty = true;
    }
  }

  private handleCanvasClick(worldX: number, worldY: number, button: number, shiftKey = false): void {
    this.sound.unlock();
    if (this.room?.phase !== 'playing') return;
    if (button === 2) {
      this.cancelSelection();
      return;
    }

    // Shift+Click or Middle-Click sends a tactical map ping to both players (disabled for spectators)
    if (shiftKey || button === 1) {
      if (this.role === 'spectator') return;
      const now = performance.now();
      if (now - this.lastPingSentAt >= 650) {
        this.lastPingSentAt = now;
        this.net.send({ type: 'cursor_ping', x: worldX, y: worldY });
      }
      return;
    }

    // Defender Arrow Rain barrage click
    if (this.role === 'defender' && this.barrageAiming) {
      this.net.send({ type: 'use_barrage', x: worldX, y: worldY });
      this.barrageAiming = false;
      this.dirty = true;
      this.pushState(true);
      return;
    }

    const cell = worldToCell(worldX, worldY);
    if (!inBounds(cell.col, cell.row)) {
      this.selectedTowerId = null;
      this.dirty = true;
      this.pushState(true);
      return;
    }

    // Both sides can click any placed tower to inspect its stats & range (Attacker scouts!)
    for (const t of this.towers.values()) {
      if (t.col === cell.col && t.row === cell.row) {
        this.selectedTowerId = t.id;
        this.selectedBuildTower = null;
        this.dirty = true;
        this.pushState(true);
        return;
      }
    }

    // Defender placing a selected tower
    if (this.role === 'defender' && this.selectedBuildTower) {
      const def = TOWER_DEFS[this.selectedBuildTower];
      if ((this.latestSnapshot?.defenderGold ?? 0) < def.cost) {
        this.sound.playInvalid();
        this.showToast(`Need ${def.cost}g for ${def.name}`, 'warn', 1.6);
        return;
      }
      this.net.send({
        type: 'place_tower',
        towerType: this.selectedBuildTower,
        col: cell.col,
        row: cell.row,
      });
    } else {
      this.selectedTowerId = null;
      this.dirty = true;
      this.pushState(true);
    }
  }

  private handleHotkeys(): void {
    if (this.input.consumeKey('KeyM')) {
      this.toggleMute();
    }
    if (this.room?.phase !== 'playing') return;

    if (this.input.consumeKey('Escape')) {
      this.cancelSelection();
      return;
    }

    if (this.role === 'defender') {
      if (this.input.consumeKey('Digit1')) this.selectBuildTower(TowerType.Archer);
      if (this.input.consumeKey('Digit2')) this.selectBuildTower(TowerType.Mortar);
      if (this.input.consumeKey('Digit3')) this.selectBuildTower(TowerType.Frost);
      if (this.input.consumeKey('KeyQ')) this.toggleBarrageAim();
      if (this.input.consumeKey('KeyX') && this.selectedTowerId !== null) this.sellSelectedTower();
      if (this.input.consumeKey('KeyU') && this.selectedTowerId !== null) this.upgradeSelectedTower();
    } else if (this.role === 'attacker') {
      if (this.input.consumeKey('Digit1')) this.sendUnit(EnemyType.Swarmer);
      if (this.input.consumeKey('Digit2')) this.sendUnit(EnemyType.Raider);
      if (this.input.consumeKey('Digit3')) this.sendUnit(EnemyType.Tank);
      if (this.input.consumeKey('Digit4')) this.sendUnit(EnemyType.Boss);
      if (this.input.consumeKey('KeyQ')) this.triggerHaste();
    }
  }

  private updateHoverState(): void {
    if (!this.input.pointerInside) {
      this.hoverCell = null;
      this.hoverValidation = null;
      this.lastHoverKey = -1;
      return;
    }
    const cell = worldToCell(this.input.worldX, this.input.worldY);
    if (!inBounds(cell.col, cell.row)) {
      this.hoverCell = null;
      this.hoverValidation = null;
      this.lastHoverKey = -1;
      return;
    }
    this.hoverCell = cell;

    if (this.role === 'defender' && this.selectedBuildTower) {
      const k = cellKey(cell.col, cell.row);
      if (k !== this.lastHoverKey || this.enemies.size > 0) {
        this.lastHoverKey = k;
        const enemyCells: GridCoord[] = [];
        for (const e of this.enemies.values()) {
          enemyCells.push(worldToCell(e.x, e.y));
        }
        this.hoverValidation = validateTowerPlacement(this.map, cell, this.occupiedCells, enemyCells);
      }
    } else {
      this.hoverValidation = null;
      this.lastHoverKey = -1;
    }
  }

  private loop = (now: number): void => {
    const rawDt = (now - this.lastFrameTime) / 1000;
    this.lastFrameTime = now;
    const dt = Math.min(Math.max(rawDt, 0), 0.05);

    this.time += dt;
    this.handleHotkeys();
    this.input.clearFrameEdges();

    const isPlaying = this.room?.phase === 'playing';
    if (!isPlaying) {
      this.camera = this.renderer.computeCamera(
        this.camera.cssWidth,
        this.camera.cssHeight,
        GamePhase.Title,
        this.time,
      );
    } else {
      this.updateHoverState();
    }

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) {
        this.toast = null;
        this.errorMessage = null;
        this.dirty = true;
      }
    }

    if (this.emoteTimer > 0) {
      this.emoteTimer -= dt;
      if (this.emoteTimer <= 0) {
        this.activeEmote = null;
        this.dirty = true;
      }
    }

    // Staggered Arrow Rain volley bursts across the target radius
    for (let i = this.barrageWaves.length - 1; i >= 0; i--) {
      const bw = this.barrageWaves[i];
      bw.timer -= dt;
      if (bw.timer <= 0) {
        bw.count -= 1;
        bw.timer = 0.085;
        for (let k = 0; k < 4; k++) {
          const a = Math.random() * Math.PI * 2;
          const dist = Math.random() * bw.radiusPx * 0.85;
          const px = bw.x + Math.cos(a) * dist;
          const py = bw.y + Math.sin(a) * dist;
          this.particles.spawn({
            x: px - 12,
            y: py - 10,
            z: 68 + Math.random() * 24,
            vx: 48,
            vy: 42,
            vz: -290,
            size: 4.5,
            life: 0.25,
            color: k % 2 === 0 ? '#fde047' : '#fb923c',
            gravity: 60,
          });
          this.particles.burst(px, py, 2, 4, ['#fde047', '#fb923c', '#ef4444'], 75, 190, 3.0);
        }
        if (bw.count <= 0) {
          this.barrageWaves.splice(i, 1);
        }
      }
    }

    this.baseHitFlash = Math.max(0, this.baseHitFlash - dt * 2.8);
    this.trauma = Math.max(0, this.trauma - dt * 2.2);

    // Smooth visual animations on towers
    for (const t of this.towers.values()) {
      if (t.recoil > 0) t.recoil = Math.max(0, t.recoil - dt * 6);
      if (t.placeAnim > 0) t.placeAnim = Math.max(0, t.placeAnim - dt * 3.8);
      if (t.upgradeFlash > 0) t.upgradeFlash = Math.max(0, t.upgradeFlash - dt * 2.8);
    }

    // Smooth 60 FPS enemy interpolation & death topple countdown
    const lerpRate = Math.min(1, dt * 16);
    for (const [id, e] of this.enemies.entries()) {
      if (e.dead) {
        e.deathTimer -= dt;
        if (e.deathTimer <= 0) {
          this.enemies.delete(id);
        }
        continue;
      }
      e.x += (e.targetX - e.x) * lerpRate;
      e.y += (e.targetY - e.y) * lerpRate;
      let diff = e.targetAngle - e.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      e.angle += diff * lerpRate;
      e.walkPhase += dt * (e.hasteTimer && e.hasteTimer > 0 ? 15 : e.slowTimer > 0 ? 6 : 10);
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt * 7);
      if (e.squash > 0) e.squash = Math.max(0, e.squash - dt * 6);
    }

    // Smooth 60 FPS projectile extrapolation + subtle trailing sparks
    this.projTrailAccum += dt;
    const emitTrail = this.projTrailAccum >= 0.045;
    if (emitTrail) this.projTrailAccum = 0;
    for (const p of this.projectiles.values()) {
      p.progress = Math.min(1, p.progress + dt / Math.max(0.05, p.duration));
      const t = p.progress;
      p.x = p.startX + (p.targetX - p.startX) * t;
      p.y = p.startY + (p.targetY - p.startY) * t;
      p.z = 22 * (1 - t) + p.arcHeight * 4 * t * (1 - t);
      if (emitTrail && (p.kind === 'mortar' || p.kind === 'frost')) {
        this.particles.spawn({
          x: p.x,
          y: p.y,
          z: p.z,
          vx: (Math.random() - 0.5) * 16,
          vy: (Math.random() - 0.5) * 16,
          vz: 12,
          size: p.kind === 'mortar' ? 3.2 : 2.6,
          life: 0.24,
          color: p.kind === 'mortar' ? '#d6d3d1' : '#bae6fd',
          gravity: -15,
        });
      }
    }

    this.particles.update(dt);

    const shakeMag = this.trauma * this.trauma * 10;
    const shakeX = shakeMag > 0.1 ? (Math.random() - 0.5) * 2 * shakeMag : 0;
    const shakeY = shakeMag > 0.1 ? (Math.random() - 0.5) * 2 * shakeMag : 0;

    const selectedTower = this.selectedTowerId !== null ? this.towers.get(this.selectedTowerId) ?? null : null;
    const barrageAimWorld =
      isPlaying && this.role === 'defender' && this.barrageAiming && this.input.pointerInside
        ? { x: this.input.worldX, y: this.input.worldY }
        : null;

    this.renderer.render(this.ctx, this.camera, {
      phase: isPlaying || this.room?.phase === 'ended' ? GamePhase.Playing : GamePhase.Title,
      time: this.time,
      map: this.map,
      towers: Array.from(this.towers.values()),
      enemies: Array.from(this.enemies.values()),
      projectiles: Array.from(this.projectiles.values()),
      currentPath: this.currentPath,
      hoverCell: this.hoverCell,
      selectedBuildTower: isPlaying && this.role === 'defender' ? this.selectedBuildTower : null,
      selectedTower,
      hoverValidation: this.hoverValidation,
      canAffordBuild:
        this.selectedBuildTower && this.latestSnapshot
          ? this.latestSnapshot.defenderGold >= TOWER_DEFS[this.selectedBuildTower].cost
          : false,
      shakeX,
      shakeY,
      particles: this.particles,
      baseHitFlash: this.baseHitFlash,
      barrageAimWorld,
      barrageRadiusPx: MP_BARRAGE_RADIUS * TILE_SIZE,
    });

    if (this.dirty || now - this.lastPush > 150) {
      this.pushState(false);
      this.lastPush = now;
    }

    this.rafId = requestAnimationFrame(this.loop);
  };

  private buildSelectedTowerSnapshot(): SelectedTowerSnapshot | null {
    if (this.selectedTowerId === null) return null;
    const t = this.towers.get(this.selectedTowerId);
    if (!t) return null;
    const def = TOWER_DEFS[t.type];
    const stats = getTowerStats(t);
    const nextStats = t.tier < 2 ? def.tiers[t.tier + 1] : null;
    const gold = this.latestSnapshot?.defenderGold ?? 0;
    return {
      id: t.id,
      type: t.type,
      name: def.name,
      tier: t.tier + 1,
      maxTier: 3,
      damage: stats.damage,
      range: stats.range,
      fireRate: stats.fireRate,
      splashRadius: stats.splashRadius,
      slowPercent: Math.round(stats.slowFactor * 100),
      chainCount: stats.chainCount ?? 0,
      targeting: t.targeting,
      upgradeCost: stats.upgradeCost,
      sellRefund: Math.round(t.totalInvested * 0.72),
      kills: t.kills,
      damageDealt: Math.round(t.damageDealt),
      canAffordUpgrade: t.tier < 2 && gold >= stats.upgradeCost,
      nextTierDamage: nextStats ? nextStats.damage : null,
      nextTierRange: nextStats ? nextStats.range : null,
      nextTierFireRate: nextStats ? nextStats.fireRate : null,
      nextTierSplash: nextStats ? nextStats.splashRadius : null,
      nextTierSlowPercent: nextStats ? Math.round(nextStats.slowFactor * 100) : null,
      nextTierChainCount: nextStats ? (nextStats.chainCount ?? null) : null,
    };
  }

  private pushState(force: boolean): void {
    if (!force && !this.dirty) return;
    this.dirty = false;
    const snap = this.latestSnapshot;
    this.onStateUpdate({
      connection: this.connection,
      room: this.room,
      role: this.role,
      playerName: this.playerName,
      errorMessage: this.errorMessage,
      match: snap
        ? {
            elapsed: snap.elapsed,
            timeRemaining: snap.timeRemaining,
            siegePhase: snap.siegePhase,
            siegeLabel: snap.siegeLabel,
            lives: snap.lives,
            maxLives: snap.maxLives,
            defenderGold: snap.defenderGold,
            defenderIncome: snap.defenderIncome,
            attackerEssence: snap.attackerEssence,
            attackerIncome: snap.attackerIncome,
            barrageCooldown: snap.barrageCooldown,
            hasteCooldown: snap.hasteCooldown,
            hasteActiveTimer: snap.hasteActiveTimer,
            activeEnemies: snap.activeEnemies,
            pathLength: Math.max(0, snap.path.length - 1),
            spawnQueueCounts: snap.spawnQueueCounts ?? createEmptyEnemyCounts(),
            stats: snap.stats,
          }
        : null,
      selectedBuildTower: this.selectedBuildTower,
      barrageAiming: this.barrageAiming,
      selectedTower: this.buildSelectedTowerSnapshot(),
      selectedTowerReadOnly: this.role !== 'defender',
      muted: this.sound.isMuted(),
      toast: this.toast,
      toastTone: this.toastTone,
      rttMs: this.rttMs,
      openRooms: this.openRooms,
      activeEmote: this.activeEmote,
    });
  }
}
