import crypto from 'node:crypto';
import type WebSocket from 'ws';
import {
  applySlowDebuff,
  calculateMitigatedDamage,
  ENEMY_DEFS,
  getEffectiveEnemySpeed,
} from '../entities/enemies';
import { createProjectile } from '../entities/projectiles';
import {
  canUpgradeTower,
  getSellRefund,
  getTowerStats,
  rotateAngleToward,
  selectTargetEnemy,
  TOWER_DEFS,
} from '../entities/towers';
import {
  clampWorldCoord,
  computeRoomCode,
  getBreachEssenceReward,
  getSiegePhase,
  isValidEnemyType,
  isValidTowerType,
  MP_BARRAGE_COOLDOWN,
  MP_BARRAGE_COST,
  MP_BARRAGE_DAMAGE,
  MP_BARRAGE_RADIUS,
  MP_COUNTDOWN_DURATION,
  MP_HASTE_COOLDOWN,
  MP_HASTE_COST,
  MP_HASTE_DURATION,
  MP_HASTE_MULTIPLIER,
  MP_INITIAL_ATTACKER_ESSENCE,
  MP_EMOTE_COOLDOWN_MS,
  MP_EMOTES,
  MP_INITIAL_ATTACKER_INCOME,
  MP_INITIAL_DEFENDER_GOLD,
  MP_INITIAL_DEFENDER_INCOME,
  MP_INITIAL_LIVES,
  MP_MATCH_DURATION,
  MP_MAX_ACTIVE_ENEMIES,
  MP_SEND_QUEUE_MAX,
  MP_UNIT_CARDS,
  MapId,
  PlayerRole,
  RematchVote,
  RoomPhase,
  isValidEmoteId,
  isValidMapId,
  sanitizePlayerName,
  sanitizeRoomCode,
  shouldStartMutualRematch,
  swapSeriesScores,
} from '../shared/mpRules';
import {
  ClientMessage,
  LobbyPlayerInfo,
  MatchSnapshot,
  NetEvent,
  OpenRoomListing,
  RoomSummary,
  ServerMessage,
} from '../shared/protocol';
import {
  EnemyEntity,
  EnemyType,
  GridCoord,
  ProjectileEntity,
  TargetingMode,
  TILE_SIZE,
  TowerEntity,
  TowerType,
} from '../types';
import { cellToWorld, createMapById, inBounds, WorldMap, worldToCell } from '../world/grid';
import {
  cellKey,
  computeDistanceField,
  findPath,
  validateTowerPlacement,
} from '../world/pathfinding';

interface PlayerSeat {
  token: string;
  role: PlayerRole;
  name: string;
  ready: boolean;
  ws: WebSocket | null;
  disconnectedAt: number | null;
  lastEmoteAt: number;
}

interface QueuedSend {
  type: EnemyType;
  spawnAt: number;
}

interface SocketBinding {
  roomCode: string;
  role: PlayerRole;
  token: string;
}

const SIM_HZ = 20;
const SIM_DT = 1 / SIM_HZ;
const DISCONNECT_GRACE_MS = 30_000;
const EMPTY_ROOM_TTL_MS = 120_000;

export class RoomInstance {
  public readonly code: string;
  public mapId: MapId = 'valley';
  public phase: RoomPhase = 'lobby';
  public countdown = 0;
  public defender: PlayerSeat | null = null;
  public attacker: PlayerSeat | null = null;
  public spectators = new Set<WebSocket>();
  public winner: PlayerRole | null = null;
  public winReason: RoomSummary['winReason'] = null;
  public matchNumber = 1;
  public defenderWins = 0;
  public attackerWins = 0;
  public defenderRematchVote: RematchVote | null = null;
  public attackerRematchVote: RematchVote | null = null;
  public createdAt = Date.now();
  public lastActivityAt = Date.now();

  // Authoritative match state
  private map: WorldMap = createMapById('valley');
  private tick = 0;
  private elapsed = 0;
  private siegePhase = 1;
  private lives = MP_INITIAL_LIVES;
  private defenderGold = MP_INITIAL_DEFENDER_GOLD;
  private attackerEssence = MP_INITIAL_ATTACKER_ESSENCE;
  private attackerBonusIncome = 0;
  private barrageCooldown = 0;
  private hasteCooldown = 0;
  private hasteActiveTimer = 0;
  private nextEntityId = 1;

  private towers: TowerEntity[] = [];
  private occupiedCells = new Set<number>();
  private enemies: EnemyEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private spawnQueue: QueuedSend[] = [];
  private currentPath: GridCoord[] = [];
  private distanceField: number[][] = [];
  private pendingEvents: NetEvent[] = [];

  private stats = {
    towersBuilt: 0,
    unitsSent: 0,
    enemiesDefeated: 0,
    totalDefenderGold: MP_INITIAL_DEFENDER_GOLD,
    totalAttackerEssence: MP_INITIAL_ATTACKER_ESSENCE,
    peakPathLength: 0,
  };

  constructor(code: string) {
    this.code = code;
    this.resetMatchWorld();
  }

  public getSeat(role: PlayerRole): PlayerSeat | null {
    return role === 'defender' ? this.defender : this.attacker;
  }

  public setSeat(role: PlayerRole, seat: PlayerSeat | null): void {
    if (role === 'defender') this.defender = seat;
    else this.attacker = seat;
  }

  public getConnectedCount(): number {
    return (this.defender?.ws ? 1 : 0) + (this.attacker?.ws ? 1 : 0);
  }

  public isOpenForQuickMatch(): boolean {
    return this.phase === 'lobby' && (!this.defender || !this.attacker);
  }

  public findSeatByToken(token: string): PlayerSeat | null {
    if (this.defender?.token === token) return this.defender;
    if (this.attacker?.token === token) return this.attacker;
    return null;
  }

  public toSummary(): RoomSummary {
    const mapSeat = (seat: PlayerSeat | null): LobbyPlayerInfo | null =>
      seat
        ? {
            role: seat.role,
            name: seat.name,
            connected: seat.ws !== null,
            ready: seat.ready,
          }
        : null;
    return {
      code: this.code,
      mapId: this.mapId,
      phase: this.phase,
      countdown: Math.max(0, this.countdown),
      defender: mapSeat(this.defender),
      attacker: mapSeat(this.attacker),
      spectatorCount: this.spectators.size,
      winner: this.winner,
      winReason: this.winReason,
      matchNumber: this.matchNumber,
      defenderWins: this.defenderWins,
      attackerWins: this.attackerWins,
      defenderRematchVote: this.defenderRematchVote,
      attackerRematchVote: this.attackerRematchVote,
    };
  }

  public toOpenListing(): OpenRoomListing | null {
    const host = this.defender ?? this.attacker;
    if (!host || !host.ws) return null;
    const isJoinable = this.isOpenForQuickMatch();
    const isWatchable = this.phase === 'playing' || this.phase === 'countdown';
    if (!isJoinable && !isWatchable) return null;
    const playerNames: string[] = [];
    if (this.defender) playerNames.push(this.defender.name);
    if (this.attacker) playerNames.push(this.attacker.name);
    return {
      code: this.code,
      mapId: this.mapId,
      phase: this.phase,
      hostName: host.name,
      playerNames,
      openRole: isJoinable ? (this.defender ? 'attacker' : 'defender') : null,
      spectatorCount: this.spectators.size,
      createdAt: this.createdAt,
    };
  }

  public setMap(mapId: MapId): void {
    if (this.phase !== 'lobby') return;
    if (this.mapId === mapId) return;
    this.mapId = mapId;
    this.resetMatchWorld();
    this.lastActivityAt = Date.now();
    this.broadcastRoom();
  }

  public addSpectator(ws: WebSocket): void {
    this.spectators.add(ws);
    this.lastActivityAt = Date.now();
    this.broadcastRoom();
  }

  public removeSpectator(ws: WebSocket): boolean {
    const removed = this.spectators.delete(ws);
    if (removed) {
      this.broadcastRoom();
    }
    return removed;
  }

  public sendToSocket(ws: WebSocket | null, msg: ServerMessage): void {
    if (!ws || ws.readyState !== 1) return;
    try {
      ws.send(JSON.stringify(msg));
    } catch {
      // ignore send errors on closing sockets
    }
  }

  public sendTo(seat: PlayerSeat | null, msg: ServerMessage): void {
    this.sendToSocket(seat?.ws ?? null, msg);
  }

  public broadcast(msg: ServerMessage): void {
    const payload = JSON.stringify(msg);
    if (this.defender?.ws && this.defender.ws.readyState === 1) {
      try { this.defender.ws.send(payload); } catch { /* ignore */ }
    }
    if (this.attacker?.ws && this.attacker.ws.readyState === 1) {
      try { this.attacker.ws.send(payload); } catch { /* ignore */ }
    }
    for (const spec of this.spectators) {
      if (spec.readyState === 1) {
        try { spec.send(payload); } catch { /* ignore */ }
      }
    }
  }

  public broadcastRoom(): void {
    this.broadcast({ type: 'room_update', room: this.toSummary() });
  }

  public assignSeat(ws: WebSocket, rawName: string, preferred: PlayerRole | 'any'): PlayerSeat {
    let role: PlayerRole;
    if (preferred === 'defender' && !this.defender) role = 'defender';
    else if (preferred === 'attacker' && !this.attacker) role = 'attacker';
    else if (!this.defender) role = 'defender';
    else role = 'attacker';

    const fallback = role === 'defender' ? 'Defender' : 'Attacker';
    const seat: PlayerSeat = {
      token: crypto.randomBytes(12).toString('hex'),
      role,
      name: sanitizePlayerName(rawName, fallback),
      ready: false,
      ws,
      disconnectedAt: null,
      lastEmoteAt: 0,
    };
    this.setSeat(role, seat);
    this.lastActivityAt = Date.now();
    return seat;
  }

  public swapRole(role: PlayerRole): void {
    if (this.phase !== 'lobby' && this.phase !== 'ended') return;
    const mine = this.getSeat(role);
    if (!mine) return;
    const otherRole: PlayerRole = role === 'defender' ? 'attacker' : 'defender';
    const other = this.getSeat(otherRole);

    if (!other) {
      // Move freely to empty seat
      mine.role = otherRole;
      this.setSeat(otherRole, mine);
      this.setSeat(role, null);
    } else {
      // Swap both seats cleanly
      mine.role = otherRole;
      other.role = role;
      this.setSeat(otherRole, mine);
      this.setSeat(role, other);
    }
    this.lastActivityAt = Date.now();
    this.broadcastRoom();
  }

  public setReady(role: PlayerRole, ready: boolean): void {
    if (this.phase !== 'lobby' && this.phase !== 'countdown') return;
    const seat = this.getSeat(role);
    if (!seat) return;
    seat.ready = ready;
    this.lastActivityAt = Date.now();

    if (this.defender?.ready && this.attacker?.ready && this.defender.ws && this.attacker.ws) {
      if (this.phase === 'lobby') {
        this.resetMatchWorld();
        this.phase = 'countdown';
        this.countdown = MP_COUNTDOWN_DURATION;
      }
    } else if (this.phase === 'countdown') {
      this.phase = 'lobby';
      this.countdown = 0;
    }
    this.broadcastRoom();
  }

  public voteRematch(role: PlayerRole, swapSides: boolean): void {
    if (this.phase !== 'ended') return;
    if (!this.defender?.ws || !this.attacker?.ws) {
      this.phase = 'lobby';
      this.defenderRematchVote = null;
      this.attackerRematchVote = null;
      this.broadcastRoom();
      return;
    }
    if (role === 'defender') this.defenderRematchVote = { swapSides };
    else this.attackerRematchVote = { swapSides };
    this.lastActivityAt = Date.now();

    const check = shouldStartMutualRematch(this.defenderRematchVote, this.attackerRematchVote);
    if (!check.start) {
      this.broadcastRoom();
      return;
    }
    this.startRematch(check.swapSides);
  }

  public startRematch(swapSides: boolean): void {
    if (this.phase !== 'ended') return;
    if (!this.defender?.ws || !this.attacker?.ws) {
      this.phase = 'lobby';
      this.defenderRematchVote = null;
      this.attackerRematchVote = null;
      this.broadcastRoom();
      return;
    }
    if (swapSides) {
      const oldDef = this.defender;
      const oldAtk = this.attacker;
      oldDef.role = 'attacker';
      oldAtk.role = 'defender';
      this.defender = oldAtk;
      this.attacker = oldDef;
    }
    const swapped = swapSeriesScores(this.defenderWins, this.attackerWins, swapSides);
    this.defenderWins = swapped.defenderWins;
    this.attackerWins = swapped.attackerWins;
    this.matchNumber += 1;
    this.defenderRematchVote = null;
    this.attackerRematchVote = null;
    this.defender.ready = true;
    this.attacker.ready = true;
    this.winner = null;
    this.winReason = null;
    this.resetMatchWorld();
    this.phase = 'countdown';
    this.countdown = MP_COUNTDOWN_DURATION;
    this.lastActivityAt = Date.now();

    // Send each player their updated role assignment via room_update + joined sync
    this.sendTo(this.defender, {
      type: 'joined',
      room: this.toSummary(),
      role: 'defender',
      token: this.defender.token,
      snapshot: this.buildSnapshot(),
    });
    this.sendTo(this.attacker, {
      type: 'joined',
      room: this.toSummary(),
      role: 'attacker',
      token: this.attacker.token,
      snapshot: this.buildSnapshot(),
    });
    if (swapSides) {
      this.pendingEvents.push({
        kind: 'toast',
        text: 'Sides swapped! You are now Defender.',
        tone: 'info',
        targetRole: 'defender',
      });
      this.pendingEvents.push({
        kind: 'toast',
        text: 'Sides swapped! You are now Attacker.',
        tone: 'info',
        targetRole: 'attacker',
      });
    }
  }

  public handleDisconnect(seat: PlayerSeat): void {
    seat.ws = null;
    seat.disconnectedAt = Date.now();
    this.lastActivityAt = Date.now();
    if (this.phase === 'countdown') {
      this.phase = 'lobby';
      this.countdown = 0;
    }
    this.broadcastRoom();
  }

  public handleLeave(seat: PlayerSeat): void {
    if (this.phase === 'playing' || this.phase === 'countdown') {
      // Opponent wins immediately on explicit leave
      const otherRole: PlayerRole = seat.role === 'defender' ? 'attacker' : 'defender';
      this.setSeat(seat.role, null);
      if (this.getSeat(otherRole)) {
        this.endMatch(otherRole, 'forfeit');
      } else {
        this.phase = 'lobby';
      }
      return;
    }
    this.setSeat(seat.role, null);
    this.lastActivityAt = Date.now();
    this.broadcastRoom();
  }

  public shouldCleanup(now: number): boolean {
    if (this.getConnectedCount() === 0 && now - this.lastActivityAt > EMPTY_ROOM_TTL_MS) {
      return true;
    }
    return false;
  }

  private resetMatchWorld(): void {
    this.map = createMapById(this.mapId);
    this.tick = 0;
    this.elapsed = 0;
    this.siegePhase = 1;
    this.lives = MP_INITIAL_LIVES;
    this.defenderGold = MP_INITIAL_DEFENDER_GOLD;
    this.attackerEssence = MP_INITIAL_ATTACKER_ESSENCE;
    this.attackerBonusIncome = 0;
    this.barrageCooldown = 0;
    this.hasteCooldown = 0;
    this.hasteActiveTimer = 0;
    this.nextEntityId = 1;
    this.towers = [];
    this.occupiedCells.clear();
    this.enemies = [];
    this.projectiles = [];
    this.spawnQueue = [];
    this.pendingEvents = [];
    this.winner = null;
    this.winReason = null;
    this.recomputeNavigation();
    this.stats = {
      towersBuilt: 0,
      unitsSent: 0,
      enemiesDefeated: 0,
      totalDefenderGold: MP_INITIAL_DEFENDER_GOLD,
      totalAttackerEssence: MP_INITIAL_ATTACKER_ESSENCE,
      peakPathLength: Math.max(0, this.currentPath.length - 1),
    };
  }

  private getActiveEnemyCells(): GridCoord[] {
    const cells: GridCoord[] = [];
    for (const e of this.enemies) {
      if (e.dead || e.reachedBase) continue;
      cells.push(worldToCell(e.x, e.y));
    }
    return cells;
  }

  private recomputeNavigation(): void {
    const p = findPath(this.map, this.map.spawn, this.map.base, this.occupiedCells);
    if (p) {
      this.currentPath = p;
      const len = Math.max(0, p.length - 1);
      if (len > this.stats.peakPathLength) this.stats.peakPathLength = len;
    }
    this.distanceField = computeDistanceField(this.map, this.occupiedCells);
    for (const e of this.enemies) {
      if (e.dead || e.reachedBase) continue;
      const cell = worldToCell(e.x, e.y);
      const np = findPath(this.map, cell, this.map.base, this.occupiedCells);
      if (np && np.length > 0) {
        e.path = np;
        e.pathIndex = np.length > 1 ? 1 : 0;
      }
    }
  }

  private endMatch(winner: PlayerRole, reason: RoomSummary['winReason']): void {
    if (this.phase === 'ended') return;
    this.phase = 'ended';
    this.winner = winner;
    this.winReason = reason;
    this.defenderRematchVote = null;
    this.attackerRematchVote = null;
    if (winner === 'defender') this.defenderWins += 1;
    else this.attackerWins += 1;
    if (this.defender) this.defender.ready = false;
    if (this.attacker) this.attacker.ready = false;
    this.broadcast({
      type: 'match_ended',
      room: this.toSummary(),
      snapshot: this.buildSnapshot(),
    });
  }

  // ── Authoritative Simulation Tick (20 Hz) ──
  public step(now: number): void {
    // Handle disconnect forfeit timeout during live match
    if (this.phase === 'playing') {
      for (const role of ['defender', 'attacker'] as PlayerRole[]) {
        const seat = this.getSeat(role);
        if (seat && seat.ws === null && seat.disconnectedAt !== null) {
          if (now - seat.disconnectedAt > DISCONNECT_GRACE_MS) {
            this.endMatch(role === 'defender' ? 'attacker' : 'defender', 'forfeit');
            return;
          }
        }
      }
    }

    if (this.phase === 'countdown') {
      this.countdown -= SIM_DT;
      if (this.countdown <= 0) {
        this.countdown = 0;
        this.phase = 'playing';
        this.pendingEvents.push({
          kind: 'toast',
          text: 'Siege begun! Hold the keep for 4:00!',
          tone: 'info',
          targetRole: 'defender',
        });
        this.pendingEvents.push({
          kind: 'toast',
          text: 'Siege begun! Send units to grow income & breach!',
          tone: 'info',
          targetRole: 'attacker',
        });
        this.broadcastRoom();
        this.broadcast({
          type: 'match_state',
          snapshot: this.buildSnapshot(),
          events: this.pendingEvents.splice(0),
        });
      } else if (this.tick % 5 === 0) {
        this.broadcastRoom();
      }
      this.tick++;
      return;
    }

    if (this.phase !== 'playing') return;

    this.tick++;
    this.elapsed += SIM_DT;
    const phaseInfo = getSiegePhase(this.elapsed);
    if (phaseInfo.phase > this.siegePhase) {
      this.siegePhase = phaseInfo.phase;
      this.pendingEvents.push({
        kind: 'phase',
        phase: phaseInfo.phase,
        label: phaseInfo.label,
      });
      this.pendingEvents.push({
        kind: 'toast',
        text: `Phase ${phaseInfo.phase}: ${phaseInfo.label}! Enemies stronger, income up!`,
        tone: phaseInfo.phase >= 4 ? 'warn' : 'info',
      });
    }

    // Passive economy trickle
    const defInc = MP_INITIAL_DEFENDER_INCOME + phaseInfo.defenderIncomeBonus;
    const atkInc = MP_INITIAL_ATTACKER_INCOME + phaseInfo.attackerIncomeBonus + this.attackerBonusIncome;
    const goldGain = defInc * SIM_DT;
    const essGain = atkInc * SIM_DT;
    this.defenderGold += goldGain;
    this.stats.totalDefenderGold += goldGain;
    this.attackerEssence += essGain;
    this.stats.totalAttackerEssence += essGain;

    // Cooldowns
    if (this.barrageCooldown > 0) this.barrageCooldown = Math.max(0, this.barrageCooldown - SIM_DT);
    if (this.hasteCooldown > 0) this.hasteCooldown = Math.max(0, this.hasteCooldown - SIM_DT);
    if (this.hasteActiveTimer > 0) this.hasteActiveTimer = Math.max(0, this.hasteActiveTimer - SIM_DT);

    // Spawn staggered attacker units
    for (let i = this.spawnQueue.length - 1; i >= 0; i--) {
      if (this.elapsed >= this.spawnQueue[i].spawnAt) {
        const queued = this.spawnQueue.splice(i, 1)[0];
        this.spawnEnemy(queued.type, phaseInfo.hpScale);
      }
    }

    this.updateEnemies(SIM_DT);
    this.updateTowers(SIM_DT);
    this.updateProjectiles(SIM_DT);

    // Check win conditions
    if (this.lives <= 0) {
      this.lives = 0;
      this.endMatch('attacker', 'breach');
      return;
    }
    if (this.elapsed >= MP_MATCH_DURATION) {
      this.endMatch('defender', 'survived');
      return;
    }

    // Emit state on event ticks immediately, otherwise every tick (~20Hz smooth low-bandwidth)
    const shouldBroadcast = this.pendingEvents.length > 0 || this.tick % 2 === 0;
    if (shouldBroadcast) {
      this.broadcast({
        type: 'match_state',
        snapshot: this.buildSnapshot(),
        events: this.pendingEvents.splice(0),
      });
    }
  }

  private spawnEnemy(type: EnemyType, hpScale: number): void {
    if (this.enemies.filter((e) => !e.dead && !e.reachedBase).length >= MP_MAX_ACTIVE_ENEMIES) {
      return;
    }
    const def = ENEMY_DEFS[type];
    const card = MP_UNIT_CARDS[type];
    const sp = cellToWorld(this.map.spawn.col, this.map.spawn.row);
    const maxHp = Math.round(def.maxHp * hpScale);
    const enemy: EnemyEntity = {
      id: this.nextEntityId++,
      type,
      x: sp.x + (Math.random() - 0.5) * 8,
      y: sp.y + (Math.random() - 0.5) * 8,
      angle: 0,
      hp: maxHp,
      maxHp,
      armor: def.armor,
      baseSpeed: def.speed,
      reward: card.rewardGold,
      livesCost: def.livesCost,
      slowTimer: 0,
      slowFactor: 0,
      slowResist: def.slowResist,
      hasteTimer: this.hasteActiveTimer > 0 ? this.hasteActiveTimer : 0,
      hitFlash: 0,
      walkPhase: Math.random() * Math.PI * 2,
      squash: 0,
      distToBase: this.currentPath.length * TILE_SIZE,
      pathIndex: this.currentPath.length > 1 ? 1 : 0,
      path: this.currentPath.slice(),
      dead: false,
      deathTimer: 0,
      deathAngle: 0,
      reachedBase: false,
    };
    this.enemies.push(enemy);
    this.pendingEvents.push({ kind: 'spawn', enemyType: type, x: sp.x, y: sp.y });
    if (type === EnemyType.Boss) {
      this.pendingEvents.push({
        kind: 'toast',
        text: 'Dreadnought unleashed!',
        tone: 'warn',
      });
    }
  }

  private updateEnemies(dt: number): void {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.dead || e.reachedBase) {
        this.enemies.splice(i, 1);
        continue;
      }
      if (e.slowTimer > 0) {
        e.slowTimer -= dt;
        if (e.slowTimer <= 0) {
          e.slowTimer = 0;
          e.slowFactor = 0;
        }
      }
      if (e.hasteTimer && e.hasteTimer > 0) {
        e.hasteTimer = Math.max(0, e.hasteTimer - dt);
      }

      const hasteMul = (e.hasteTimer && e.hasteTimer > 0) || this.hasteActiveTimer > 0 ? MP_HASTE_MULTIPLIER : 1;
      const movePx = getEffectiveEnemySpeed(e) * hasteMul * TILE_SIZE * dt;

      let remaining = movePx;
      while (remaining > 0 && e.pathIndex < e.path.length) {
        const target = cellToWorld(e.path[e.pathIndex].col, e.path[e.pathIndex].row);
        const dx = target.x - e.x;
        const dy = target.y - e.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= remaining) {
          e.x = target.x;
          e.y = target.y;
          remaining -= dist;
          e.pathIndex++;
        } else {
          const ang = Math.atan2(dy, dx);
          e.x += Math.cos(ang) * remaining;
          e.y += Math.sin(ang) * remaining;
          e.angle = ang;
          remaining = 0;
        }
      }

      if (e.pathIndex >= e.path.length) {
        e.reachedBase = true;
        this.lives = Math.max(0, this.lives - e.livesCost);
        const breachEssence = getBreachEssenceReward(e.livesCost);
        this.attackerEssence += breachEssence;
        this.stats.totalAttackerEssence += breachEssence;
        const bp = cellToWorld(this.map.base.col, this.map.base.row);
        this.pendingEvents.push({
          kind: 'breach',
          enemyId: e.id,
          x: bp.x,
          y: bp.y,
          livesCost: e.livesCost,
          breachEssence,
        });
        this.enemies.splice(i, 1);
        continue;
      }

      const cell = worldToCell(e.x, e.y);
      const tileSteps =
        inBounds(cell.col, cell.row) ? this.distanceField[cell.row]?.[cell.col] ?? 999 : 999;
      const nextPos = cellToWorld(e.path[e.pathIndex].col, e.path[e.pathIndex].row);
      e.distToBase = tileSteps * TILE_SIZE + Math.hypot(nextPos.x - e.x, nextPos.y - e.y) * 0.5;
    }
  }

  private updateTowers(dt: number): void {
    for (const t of this.towers) {
      if (t.cooldown > 0) t.cooldown -= dt;
      const target = selectTargetEnemy(t, this.enemies);
      if (!target) continue;

      const aimAngle = Math.atan2(target.y - t.y, target.x - t.x);
      t.angle = rotateAngleToward(t.angle, aimAngle, 9.5 * dt);

      if (t.cooldown <= 0) {
        const stats = getTowerStats(t);
        t.cooldown = 1 / stats.fireRate;
        const proj = createProjectile(this.nextEntityId++, t, target.x, target.y, target.id);
        this.projectiles.push(proj);
        this.pendingEvents.push({
          kind: 'shot',
          towerId: t.id,
          towerType: t.type,
          projectileId: proj.id,
          x: proj.startX,
          y: proj.startY,
          angle: t.angle,
        });
      }
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      if (!p.active) {
        this.projectiles.splice(i, 1);
        continue;
      }

      if (p.kind !== 'mortar' && p.targetId !== null) {
        const live = this.enemies.find((e) => e.id === p.targetId && !e.dead && !e.reachedBase);
        if (live) {
          p.targetX = live.x;
          p.targetY = live.y;
        }
      }

      p.progress += dt / Math.max(0.05, p.duration);
      const t = Math.min(1, p.progress);
      const nx = p.startX + (p.targetX - p.startX) * t;
      const ny = p.startY + (p.targetY - p.startY) * t;
      p.angle = Math.atan2(p.targetY - p.startY, p.targetX - p.startX);
      p.x = nx;
      p.y = ny;

      if (p.progress >= 1) {
        this.resolveProjectileHit(p);
        this.projectiles.splice(i, 1);
      }
    }
  }

  private resolveProjectileHit(p: ProjectileEntity): void {
    const source = this.towers.find((t) => t.id === p.sourceTowerId) ?? null;
    const splashPx = p.splashRadius * TILE_SIZE;
    this.pendingEvents.push({
      kind: 'impact',
      projectileKind: p.kind,
      x: p.targetX,
      y: p.targetY,
      splashPx,
    });

    if (p.splashRadius > 0) {
      for (const e of this.enemies) {
        if (e.dead || e.reachedBase) continue;
        const dist = Math.hypot(e.x - p.targetX, e.y - p.targetY);
        if (dist <= splashPx + 8) {
          const falloff = p.kind === 'mortar' ? 1 - (dist / (splashPx + 14)) * 0.4 : 1;
          this.damageEnemy(e, p.damage * falloff, source);
          if (p.slowFactor > 0) {
            applySlowDebuff(e, p.slowFactor, p.slowDuration);
          }
        }
      }
    } else {
      let target = p.targetId !== null ? this.enemies.find((e) => e.id === p.targetId && !e.dead) : undefined;
      if (!target) {
        target = this.enemies.find((e) => !e.dead && Math.hypot(e.x - p.targetX, e.y - p.targetY) < 24);
      }
      if (target) {
        this.damageEnemy(target, p.damage, source);
      }
    }
  }

  private damageEnemy(enemy: EnemyEntity, rawDamage: number, source: TowerEntity | null): void {
    if (enemy.dead || enemy.reachedBase) return;
    const dealt = calculateMitigatedDamage(rawDamage, enemy.armor);
    enemy.hp -= dealt;
    if (source) source.damageDealt += dealt;

    if (enemy.hp <= 0) {
      enemy.dead = true;
      if (source) source.kills++;
      this.defenderGold += enemy.reward;
      this.stats.totalDefenderGold += enemy.reward;
      this.stats.enemiesDefeated++;
      this.pendingEvents.push({
        kind: 'kill',
        enemyId: enemy.id,
        x: enemy.x,
        y: enemy.y,
        enemyType: enemy.type,
        reward: enemy.reward,
      });
    }
  }

  // ── Validated Player Commands ──
  public handleAction(seat: PlayerSeat, msg: ClientMessage): void {
    this.lastActivityAt = Date.now();
    if (msg.type === 'cursor_ping') {
      const clamped = clampWorldCoord(msg.x, msg.y);
      this.pendingEvents.push({ kind: 'ping', role: seat.role, x: clamped.x, y: clamped.y });
      return;
    }
    if (msg.type === 'send_emote') {
      if (!isValidEmoteId(msg.emote)) return;
      const now = Date.now();
      if (now - seat.lastEmoteAt < MP_EMOTE_COOLDOWN_MS) return;
      seat.lastEmoteAt = now;
      this.pendingEvents.push({
        kind: 'emote',
        role: seat.role,
        emote: msg.emote,
        label: MP_EMOTES[msg.emote].label,
        name: seat.name,
      });
      return;
    }

    if (this.phase !== 'playing') return;

    if (seat.role === 'defender') {
      this.handleDefenderAction(seat, msg);
    } else {
      this.handleAttackerAction(seat, msg);
    }
  }

  private handleDefenderAction(seat: PlayerSeat, msg: ClientMessage): void {
    if (msg.type === 'place_tower') {
      if (!isValidTowerType(msg.towerType)) return;
      const col = Math.floor(msg.col);
      const row = Math.floor(msg.row);
      const def = TOWER_DEFS[msg.towerType];
      if (this.defenderGold < def.cost) {
        this.sendTo(seat, { type: 'action_error', message: `Need ${def.cost}g for ${def.name}` });
        return;
      }
      const check = validateTowerPlacement(
        this.map,
        { col, row },
        this.occupiedCells,
        this.getActiveEnemyCells(),
      );
      if (!check.valid) {
        this.sendTo(seat, {
          type: 'action_error',
          message:
            check.reason === 'blocks_spawn' || check.reason === 'blocks_enemy'
              ? 'Cannot seal off the path!'
              : 'Cannot build on that tile',
        });
        return;
      }
      const pos = cellToWorld(col, row);
      const tower: TowerEntity = {
        id: this.nextEntityId++,
        type: msg.towerType,
        col,
        row,
        x: pos.x,
        y: pos.y,
        tier: 0,
        angle: Math.PI,
        cooldown: 0.12,
        recoil: 0,
        targeting: TargetingMode.First,
        totalInvested: def.cost,
        kills: 0,
        damageDealt: 0,
        placeAnim: 1,
        upgradeFlash: 0,
      };
      this.defenderGold -= def.cost;
      this.towers.push(tower);
      this.occupiedCells.add(cellKey(col, row));
      this.stats.towersBuilt++;
      this.recomputeNavigation();
      this.pendingEvents.push({ kind: 'place', towerId: tower.id, col, row, towerType: tower.type });
    } else if (msg.type === 'upgrade_tower') {
      const tower = this.towers.find((t) => t.id === msg.towerId);
      if (!tower) return;
      if (!canUpgradeTower(tower, this.defenderGold)) {
        this.sendTo(seat, { type: 'action_error', message: 'Not enough gold to upgrade' });
        return;
      }
      const stats = getTowerStats(tower);
      this.defenderGold -= stats.upgradeCost;
      tower.totalInvested += stats.upgradeCost;
      tower.tier = (tower.tier + 1) as 0 | 1 | 2;
      this.pendingEvents.push({ kind: 'upgrade', towerId: tower.id, x: tower.x, y: tower.y, tier: tower.tier + 1 });
    } else if (msg.type === 'sell_tower') {
      const idx = this.towers.findIndex((t) => t.id === msg.towerId);
      if (idx === -1) return;
      const tower = this.towers[idx];
      const refund = getSellRefund(tower);
      this.defenderGold += refund;
      this.stats.totalDefenderGold += refund;
      this.towers.splice(idx, 1);
      this.occupiedCells.delete(cellKey(tower.col, tower.row));
      this.recomputeNavigation();
      this.pendingEvents.push({ kind: 'sell', towerId: tower.id, x: tower.x, y: tower.y, refund });
    } else if (msg.type === 'set_targeting') {
      const tower = this.towers.find((t) => t.id === msg.towerId);
      if (!tower) return;
      if (
        msg.mode === TargetingMode.First ||
        msg.mode === TargetingMode.Closest ||
        msg.mode === TargetingMode.Strongest
      ) {
        tower.targeting = msg.mode;
      }
    } else if (msg.type === 'use_barrage') {
      if (this.barrageCooldown > 0) return;
      if (this.defenderGold < MP_BARRAGE_COST) {
        this.sendTo(seat, { type: 'action_error', message: `Need ${MP_BARRAGE_COST}g for Arrow Rain` });
        return;
      }
      const pt = clampWorldCoord(msg.x, msg.y);
      const radiusPx = MP_BARRAGE_RADIUS * TILE_SIZE;
      this.defenderGold -= MP_BARRAGE_COST;
      this.barrageCooldown = MP_BARRAGE_COOLDOWN;
      for (const e of this.enemies) {
        if (e.dead || e.reachedBase) continue;
        if (Math.hypot(e.x - pt.x, e.y - pt.y) <= radiusPx + 10) {
          this.damageEnemy(e, MP_BARRAGE_DAMAGE, null);
        }
      }
      this.pendingEvents.push({ kind: 'barrage', x: pt.x, y: pt.y, radiusPx });
    }
  }

  private handleAttackerAction(seat: PlayerSeat, msg: ClientMessage): void {
    if (msg.type === 'send_unit') {
      if (!isValidEnemyType(msg.enemyType)) return;
      const card = MP_UNIT_CARDS[msg.enemyType];
      if (this.attackerEssence < card.cost) {
        this.sendTo(seat, { type: 'action_error', message: `Need ${card.cost} Essence` });
        return;
      }
      if (this.spawnQueue.length + card.countPerSend > MP_SEND_QUEUE_MAX) {
        this.sendTo(seat, { type: 'action_error', message: 'Portal queue full — wait a moment!' });
        return;
      }
      this.attackerEssence -= card.cost;
      this.attackerBonusIncome += card.incomeGain;
      this.stats.unitsSent += card.countPerSend;
      const lastSpawnAt =
        this.spawnQueue.length > 0 ? this.spawnQueue[this.spawnQueue.length - 1].spawnAt : this.elapsed;
      for (let i = 0; i < card.countPerSend; i++) {
        this.spawnQueue.push({
          type: msg.enemyType,
          spawnAt: Math.max(this.elapsed, lastSpawnAt + 0.14) + i * card.spawnSpacing,
        });
      }
    } else if (msg.type === 'use_haste') {
      if (this.hasteCooldown > 0) return;
      if (this.attackerEssence < MP_HASTE_COST) {
        this.sendTo(seat, { type: 'action_error', message: `Need ${MP_HASTE_COST} Essence for Warhorn` });
        return;
      }
      this.attackerEssence -= MP_HASTE_COST;
      this.hasteCooldown = MP_HASTE_COOLDOWN;
      this.hasteActiveTimer = MP_HASTE_DURATION;
      for (const e of this.enemies) {
        if (!e.dead && !e.reachedBase) {
          e.hasteTimer = MP_HASTE_DURATION;
        }
      }
      this.pendingEvents.push({ kind: 'haste', duration: MP_HASTE_DURATION });
      this.pendingEvents.push({
        kind: 'toast',
        text: 'Warhorn! Invaders surge forward!',
        tone: 'warn',
      });
    }
  }

  public buildSnapshot(): MatchSnapshot {
    const phaseInfo = getSiegePhase(this.elapsed);
    const spawnQueueCounts: Record<EnemyType, number> = {
      [EnemyType.Swarmer]: 0,
      [EnemyType.Raider]: 0,
      [EnemyType.Tank]: 0,
      [EnemyType.Boss]: 0,
    };
    for (const q of this.spawnQueue) {
      spawnQueueCounts[q.type]++;
    }
    return {
      tick: this.tick,
      elapsed: this.elapsed,
      timeRemaining: Math.max(0, MP_MATCH_DURATION - this.elapsed),
      siegePhase: phaseInfo.phase,
      siegeLabel: phaseInfo.label,
      lives: this.lives,
      maxLives: MP_INITIAL_LIVES,
      defenderGold: Math.round(this.defenderGold),
      defenderIncome: Number((MP_INITIAL_DEFENDER_INCOME + phaseInfo.defenderIncomeBonus).toFixed(1)),
      attackerEssence: Math.round(this.attackerEssence),
      attackerIncome: Number(
        (MP_INITIAL_ATTACKER_INCOME + phaseInfo.attackerIncomeBonus + this.attackerBonusIncome).toFixed(1),
      ),
      barrageCooldown: Number(this.barrageCooldown.toFixed(1)),
      hasteCooldown: Number(this.hasteCooldown.toFixed(1)),
      hasteActiveTimer: Number(this.hasteActiveTimer.toFixed(1)),
      activeEnemies: this.enemies.length + this.spawnQueue.length,
      spawnQueueCounts,
      path: this.currentPath,
      towers: this.towers.map((t) => ({
        id: t.id,
        type: t.type,
        col: t.col,
        row: t.row,
        tier: t.tier,
        angle: Number(t.angle.toFixed(3)),
        targeting: t.targeting,
        totalInvested: t.totalInvested,
        kills: t.kills,
        damageDealt: Math.round(t.damageDealt),
      })),
      enemies: this.enemies.map((e) => ({
        id: e.id,
        type: e.type,
        x: Math.round(e.x * 10) / 10,
        y: Math.round(e.y * 10) / 10,
        angle: Number(e.angle.toFixed(3)),
        hp: Math.round(e.hp),
        maxHp: e.maxHp,
        armor: e.armor,
        slowTimer: Number(e.slowTimer.toFixed(2)),
        hasteTimer: Number((e.hasteTimer ?? 0).toFixed(2)),
        distToBase: Math.round(e.distToBase),
      })),
      projectiles: this.projectiles.map((p) => ({
        id: p.id,
        kind: p.kind,
        startX: p.startX,
        startY: p.startY,
        targetX: p.targetX,
        targetY: p.targetY,
        targetId: p.targetId,
        progress: Number(p.progress.toFixed(3)),
        duration: p.duration,
        arcHeight: p.arcHeight,
        angle: Number(p.angle.toFixed(3)),
      })),
      stats: {
        ...this.stats,
        totalDefenderGold: Math.round(this.stats.totalDefenderGold),
        totalAttackerEssence: Math.round(this.stats.totalAttackerEssence),
      },
    };
  }
}

export class RoomManager {
  private rooms = new Map<string, RoomInstance>();
  private bindings = new Map<WebSocket, SocketBinding>();
  private loopTimer: ReturnType<typeof setInterval>;

  constructor() {
    this.loopTimer = setInterval(() => this.tickAll(), 1000 / SIM_HZ);
  }

  public dispose(): void {
    clearInterval(this.loopTimer);
  }

  public getStats() {
    let players = 0;
    let openRooms = 0;
    for (const room of this.rooms.values()) {
      players += room.getConnectedCount();
      if (room.isOpenForQuickMatch()) openRooms++;
    }
    return { rooms: this.rooms.size, openRooms, players };
  }

  private generateUniqueCode(): string {
    for (let i = 0; i < 40; i++) {
      const code = computeRoomCode();
      if (!this.rooms.has(code)) return code;
    }
    return computeRoomCode() + String(Math.floor(Math.random() * 9));
  }

  private tickAll(): void {
    const now = Date.now();
    for (const [code, room] of this.rooms.entries()) {
      room.step(now);
      if (room.shouldCleanup(now)) {
        this.rooms.delete(code);
      }
    }
  }

  public handleSocketClose(ws: WebSocket): void {
    const binding = this.bindings.get(ws);
    if (!binding) return;
    this.bindings.delete(ws);
    const room = this.rooms.get(binding.roomCode);
    if (!room) return;
    if (room.removeSpectator(ws)) return;
    const seat = room.findSeatByToken(binding.token);
    if (seat && seat.ws === ws) {
      room.handleDisconnect(seat);
    }
  }

  private detachSocket(ws: WebSocket, explicitLeave: boolean): void {
    const binding = this.bindings.get(ws);
    if (!binding) return;
    this.bindings.delete(ws);
    const room = this.rooms.get(binding.roomCode);
    if (!room) return;
    if (room.removeSpectator(ws)) return;
    const seat = room.findSeatByToken(binding.token);
    if (seat && seat.ws === ws) {
      if (explicitLeave) room.handleLeave(seat);
      else room.handleDisconnect(seat);
    }
  }

  public handleMessage(ws: WebSocket, raw: string): void {
    let msg: ClientMessage;
    try {
      msg = JSON.parse(raw) as ClientMessage;
    } catch {
      return;
    }
    if (!msg || typeof msg !== 'object' || typeof msg.type !== 'string') return;

    if (msg.type === 'ping') {
      try {
        ws.send(JSON.stringify({ type: 'pong', ts: msg.ts } satisfies ServerMessage));
      } catch {
        // ignore
      }
      return;
    }

    if (msg.type === 'list_rooms') {
      const open: OpenRoomListing[] = [];
      for (const room of this.rooms.values()) {
        const listing = room.toOpenListing();
        if (listing) open.push(listing);
      }
      open.sort((a, b) => b.createdAt - a.createdAt);
      try {
        ws.send(JSON.stringify({ type: 'rooms_list', rooms: open.slice(0, 12) } satisfies ServerMessage));
      } catch {
        // ignore
      }
      return;
    }

    if (msg.type === 'create_room') {
      this.detachSocket(ws, true);
      const code = this.generateUniqueCode();
      const room = new RoomInstance(code);
      if (isValidMapId(msg.mapId)) {
        room.setMap(msg.mapId);
      }
      this.rooms.set(code, room);
      const seat = room.assignSeat(ws, msg.name ?? '', msg.preferredRole ?? 'any');
      this.bindings.set(ws, { roomCode: code, role: seat.role, token: seat.token });
      room.sendTo(seat, {
        type: 'joined',
        room: room.toSummary(),
        role: seat.role,
        token: seat.token,
      });
      return;
    }

    if (msg.type === 'quick_match') {
      this.detachSocket(ws, true);
      const pref = msg.preferredRole ?? 'any';
      let target: RoomInstance | null = null;
      for (const room of this.rooms.values()) {
        if (!room.isOpenForQuickMatch()) continue;
        if (pref === 'defender' && room.defender) continue;
        if (pref === 'attacker' && room.attacker) continue;
        target = room;
        break;
      }
      if (!target) {
        const code = this.generateUniqueCode();
        target = new RoomInstance(code);
        if (isValidMapId(msg.mapId)) {
          target.setMap(msg.mapId);
        }
        this.rooms.set(code, target);
      }
      const seat = target.assignSeat(ws, msg.name ?? '', pref);
      this.bindings.set(ws, { roomCode: target.code, role: seat.role, token: seat.token });
      target.sendTo(seat, {
        type: 'joined',
        room: target.toSummary(),
        role: seat.role,
        token: seat.token,
      });
      target.broadcastRoom();
      return;
    }

    if (msg.type === 'join_room') {
      const code = sanitizeRoomCode(msg.code ?? '');
      const room = this.rooms.get(code);
      if (!room) {
        ws.send(JSON.stringify({ type: 'action_error', message: `Room ${code || '?'} not found` } satisfies ServerMessage));
        return;
      }
      this.detachSocket(ws, false);

      // Reclaim seat via token if reconnecting
      if (msg.token) {
        const existing = room.findSeatByToken(msg.token);
        if (existing) {
          existing.ws = ws;
          existing.disconnectedAt = null;
          this.bindings.set(ws, { roomCode: code, role: existing.role, token: existing.token });
          room.sendTo(existing, {
            type: 'joined',
            room: room.toSummary(),
            role: existing.role,
            token: existing.token,
            snapshot: room.phase === 'playing' || room.phase === 'ended' ? room.buildSnapshot() : undefined,
          });
          room.broadcastRoom();
          return;
        }
      }

      if (room.defender && room.attacker) {
        ws.send(JSON.stringify({ type: 'action_error', message: `Room ${code} is already full` } satisfies ServerMessage));
        return;
      }
      const seat = room.assignSeat(ws, msg.name ?? '', 'any');
      this.bindings.set(ws, { roomCode: code, role: seat.role, token: seat.token });
      room.sendTo(seat, {
        type: 'joined',
        room: room.toSummary(),
        role: seat.role,
        token: seat.token,
        snapshot: room.phase === 'playing' ? room.buildSnapshot() : undefined,
      });
      room.broadcastRoom();
      return;
    }

    if (msg.type === 'spectate_room') {
      const code = sanitizeRoomCode(msg.code ?? '');
      const room = this.rooms.get(code);
      if (!room) {
        ws.send(JSON.stringify({ type: 'action_error', message: `Room ${code || '?'} not found` } satisfies ServerMessage));
        return;
      }
      this.detachSocket(ws, true);
      const specToken = `spec_${crypto.randomBytes(6).toString('hex')}`;
      this.bindings.set(ws, { roomCode: code, role: 'defender', token: specToken });
      room.addSpectator(ws);
      room.sendToSocket(ws, {
        type: 'joined',
        room: room.toSummary(),
        role: 'spectator',
        token: specToken,
        snapshot: room.phase === 'playing' || room.phase === 'ended' ? room.buildSnapshot() : undefined,
      });
      return;
    }

    if (msg.type === 'leave_room') {
      this.detachSocket(ws, true);
      return;
    }

    // All remaining actions require an active bound room seat (never spectators)
    const binding = this.bindings.get(ws);
    if (!binding) return;
    const room = this.rooms.get(binding.roomCode);
    if (!room) return;
    const seat = room.findSeatByToken(binding.token);
    if (!seat) return;

    if (msg.type === 'set_map') {
      if (isValidMapId(msg.mapId)) {
        room.setMap(msg.mapId);
      }
      return;
    }

    if (msg.type === 'swap_role') {
      room.swapRole(seat.role);
      const updated = room.findSeatByToken(binding.token);
      if (updated) {
        binding.role = updated.role;
        room.sendTo(room.defender, {
          type: 'joined',
          room: room.toSummary(),
          role: 'defender',
          token: room.defender!.token,
        });
        room.sendTo(room.attacker, {
          type: 'joined',
          room: room.toSummary(),
          role: 'attacker',
          token: room.attacker!.token,
        });
      }
      return;
    }

    if (msg.type === 'set_ready') {
      room.setReady(seat.role, Boolean(msg.ready));
      return;
    }

    if (msg.type === 'rematch') {
      room.voteRematch(seat.role, Boolean(msg.swapSides));
      return;
    }

    room.handleAction(seat, msg);
  }
}
