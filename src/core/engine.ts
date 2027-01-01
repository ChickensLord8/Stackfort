import {
  applyShieldedDamage,
  applySlowDebuff,
  ARMOR_SHRED_DURATION,
  calculateMitigatedDamage,
  ENEMY_DEFS,
  getEffectiveArmor,
  getEffectiveEnemySpeed,
  isBossEnemy,
  isFrostShatterCombo,
  SHATTER_ARMOR_PIERCE,
  SHATTER_DAMAGE_MULTIPLIER,
} from '../entities/enemies';
import { createProjectile } from '../entities/projectiles';
import {
  canUpgradeTower,
  findChainTargets,
  getSellRefund,
  getTowerStats,
  rotateAngleToward,
  selectTargetEnemy,
  TOWER_DEFS,
} from '../entities/towers';
import { ParticleSystem } from '../rendering/particles';
import { GameRenderer } from '../rendering/renderer';
import {
  BETWEEN_WAVE_DURATION,
  EnemyEntity,
  EnemyType,
  GamePhase,
  GridCoord,
  HudSnapshot,
  INITIAL_GOLD,
  INITIAL_LIVES,
  LightningArcEffect,
  ProjectileEntity,
  SelectedTowerSnapshot,
  SOLO_BARRAGE_BASE_DAMAGE,
  SOLO_BARRAGE_COOLDOWN,
  SOLO_BARRAGE_RADIUS,
  TargetingMode,
  TILE_SIZE,
  TowerEntity,
  TowerType,
  WaveModifier,
} from '../types';
import { MapId } from '../shared/mpRules';
import { cellToWorld, createMapById, inBounds, WorldMap, worldToCell } from '../world/grid';
import { cellKey, computeDistanceField, findPath, PlacementCheckResult, validateTowerPlacement } from '../world/pathfinding';
import {
  buildSpawnSchedule,
  calculateEarlySendBonus,
  formatWaveSummary,
  getEnemyHpScale,
  getWaveDefinition,
  getWaveModifierLabel,
  SpawnEvent,
  WAVES,
} from '../world/waves';
import { SoundEngine } from './audio';
import { CameraTransform, InputManager } from './input';
import { createInitialHudSnapshot, loadBestWave, mapPhaseToBodyState, saveBestWave } from './state';

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private renderer: GameRenderer;
  private particles: ParticleSystem;
  private sound: SoundEngine;
  private input: InputManager;
  private onHudUpdate: (snapshot: HudSnapshot) => void;

  private map: WorldMap;
  private mapId: MapId = 'valley';
  private phase: GamePhase = GamePhase.Title;
  private time = 0;
  private elapsedTime = 0;
  private speed: 1 | 2 | 3 = 1;
  private lives = INITIAL_LIVES;
  private maxLives = INITIAL_LIVES;
  private gold = INITIAL_GOLD;
  private totalGoldEarned = INITIAL_GOLD;
  private wave = 0;
  private endlessMode = false;
  private waveActive = false;
  private autoWave = false;
  private betweenWaveTimer = 0;
  private waveLivesLost = 0;
  private activeWaveModifier: WaveModifier = 'standard';
  private enemiesDefeated = 0;
  private bestWave = 0;
  private runStartBestWave = 0;
  private wavesCleared = 0;
  private isVictory = false;
  private barrageCooldown = 0;
  private barrageAiming = false;

  private towers: TowerEntity[] = [];
  private occupiedCells = new Set<number>();
  private enemies: EnemyEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private lightningArcs: LightningArcEffect[] = [];
  private currentPath: GridCoord[] = [];
  private distanceField: number[][] = [];

  private spawnQueue: SpawnEvent[] = [];
  private waveTotalEnemies = 0;
  private waveElapsed = 0;
  private nextEntityId = 1;

  private selectedBuildTower: TowerType | null = null;
  private selectedTowerId: number | null = null;
  private hoverCell: GridCoord | null = null;
  private lastHoverKey = -1;
  private hoverValidation: PlacementCheckResult | null = null;

  private hitstopTimer = 0;
  private trauma = 0;
  private baseHitFlash = 0;
  private toast: string | null = null;
  private toastTone: 'info' | 'warn' | 'good' = 'info';
  private toastTimer = 0;

  private rafId = 0;
  private lastFrameTime = 0;
  private hudDirty = true;
  private lastHudPush = 0;
  private resizeObserver: ResizeObserver | null = null;
  private camera: CameraTransform = { offsetX: 0, offsetY: 0, scale: 1, cssWidth: 1280, cssHeight: 720 };

  constructor(
    canvas: HTMLCanvasElement,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    sharedRenderer?: GameRenderer,
  ) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.onHudUpdate = onHudUpdate;
    this.renderer = sharedRenderer ?? new GameRenderer();
    this.particles = new ParticleSystem();
    this.sound = new SoundEngine();
    this.map = createMapById(this.mapId);
    this.bestWave = loadBestWave();

    this.input = new InputManager(
      canvas,
      () => this.camera,
      (wx, wy, btn) => this.handleCanvasClick(wx, wy, btn),
      () => this.cancelSelection(),
    );

    this.recomputeNavigation();
    this.updateCanvasSize();
    this.bindResizeObserver();
    this.syncBodyState();
    this.pushHudSnapshot(true);

    // Check URL query parameter for direct start
    if (typeof window !== 'undefined' && window.location.search.includes('autostart=1')) {
      this.startGame(true);
    }

    this.lastFrameTime = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  public getInitialSnapshot(): HudSnapshot {
    return createInitialHudSnapshot(WAVES.length, this.bestWave);
  }

  public setMap(mapId: MapId): void {
    if (this.mapId === mapId) return;
    this.mapId = mapId;
    this.map = createMapById(mapId);
    this.lastHoverKey = -1;
    this.recomputeNavigation();
    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  public syncBestWave(wave: number): void {
    const clean = Math.max(0, Math.trunc(wave));
    if (clean > this.bestWave) {
      this.bestWave = clean;
      if (this.phase === GamePhase.Title) {
        this.runStartBestWave = clean;
      }
      saveBestWave(clean);
      this.hudDirty = true;
      this.pushHudSnapshot(true);
    }
  }

  private handleWindowResize = () => this.updateCanvasSize();

  public dispose(): void {
    cancelAnimationFrame(this.rafId);
    this.input.dispose();
    window.removeEventListener('resize', this.handleWindowResize);
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
  }

  private bindResizeObserver(): void {
    const parent = this.canvas.parentElement ?? document.body;
    this.resizeObserver = new ResizeObserver(() => this.updateCanvasSize());
    this.resizeObserver.observe(parent);
    window.addEventListener('resize', this.handleWindowResize);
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

    this.camera = this.renderer.computeCamera(cssWidth, cssHeight, this.phase, this.time);
  }

  private syncBodyState(): void {
    document.body.dataset.state = mapPhaseToBodyState(this.phase);
  }

  private showToast(msg: string, tone: 'info' | 'warn' | 'good' = 'info', duration = 2.1): void {
    this.toast = msg;
    this.toastTone = tone;
    this.toastTimer = duration;
    this.hudDirty = true;
  }

  // ── Public UI Actions ──

  public startGame(skipAudioUnlock = false): void {
    if (!skipAudioUnlock) {
      this.sound.unlock();
    }
    this.resetWorldState();
    this.phase = GamePhase.Playing;
    this.selectedBuildTower = TowerType.Archer;
    this.syncBodyState();
    this.input.clearAll();
    this.updateCanvasSize();
    this.showToast('Build towers to maze enemies, then press Start Wave', 'info', 3.4);
    this.pushHudSnapshot(true);
  }

  public returnToTitle(): void {
    this.resetWorldState();
    this.phase = GamePhase.Title;
    this.selectedBuildTower = null;
    this.syncBodyState();
    this.updateCanvasSize();
    this.pushHudSnapshot(true);
  }

  public restartGame(): void {
    this.startGame();
  }

  public togglePause(): void {
    if (this.phase === GamePhase.Playing) {
      this.phase = GamePhase.Paused;
      this.syncBodyState();
      this.pushHudSnapshot(true);
    } else if (this.phase === GamePhase.Paused) {
      this.phase = GamePhase.Playing;
      this.input.clearAll();
      this.syncBodyState();
      this.pushHudSnapshot(true);
    }
  }

  public toggleSpeed(): void {
    this.sound.unlock();
    this.speed = this.speed === 1 ? 2 : this.speed === 2 ? 3 : 1;
    this.sound.playSelect();
    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  public playAchievementFanfare(): void {
    this.sound.unlock();
    this.sound.playAchievement();
  }

  public toggleMute(): void {
    this.sound.unlock();
    this.sound.toggleMute();
    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  public setMuted(muted: boolean): void {
    if (this.sound.isMuted() === muted) return;
    this.sound.toggleMute();
    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  public toggleAutoWave(): void {
    this.sound.unlock();
    this.autoWave = !this.autoWave;
    this.sound.playSelect();
    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  public setAutoWave(enabled: boolean): void {
    if (this.autoWave === enabled) return;
    this.autoWave = enabled;
    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  public toggleBarrageAim(): void {
    this.sound.unlock();
    if (this.phase !== GamePhase.Playing) return;
    if (this.barrageAiming) {
      this.barrageAiming = false;
      this.sound.playSelect();
    } else if (this.barrageCooldown > 0.05) {
      this.sound.playInvalid();
      this.showToast(`Arrow Rain ready in ${Math.ceil(this.barrageCooldown)}s`, 'warn', 1.4);
    } else {
      this.barrageAiming = true;
      this.selectedBuildTower = null;
      this.selectedTowerId = null;
      this.sound.playSelect();
    }
    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  public continueEndless(): void {
    this.sound.unlock();
    if (this.phase !== GamePhase.Victory) return;
    this.endlessMode = true;
    this.isVictory = false;
    this.phase = GamePhase.Playing;
    this.betweenWaveTimer = BETWEEN_WAVE_DURATION;
    this.sound.playWarhorn(0.9);
    this.syncBodyState();
    this.showToast('Endless Mode engaged! Survive as long as you can.', 'good', 3.2);
    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  public selectBuildTower(type: TowerType | null): void {
    this.sound.unlock();
    if (this.phase !== GamePhase.Playing) return;
    this.barrageAiming = false;
    if (this.selectedBuildTower === type) {
      this.selectedBuildTower = null;
    } else {
      this.selectedBuildTower = type;
      this.selectedTowerId = null;
    }
    this.sound.playSelect();
    this.lastHoverKey = -1;
    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  public cancelSelection(): void {
    this.selectedBuildTower = null;
    this.selectedTowerId = null;
    this.barrageAiming = false;
    this.lastHoverKey = -1;
    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  public sendNextWave(): void {
    this.sound.unlock();
    if (this.phase !== GamePhase.Playing || this.waveActive) return;
    const nextWaveNum = this.wave + 1;
    const def = getWaveDefinition(nextWaveNum, this.endlessMode);
    if (!def) return;

    // Award early-send bonus gold if called while countdown timer is running
    if (this.wave > 0 && this.betweenWaveTimer > 0.5) {
      const bonus = calculateEarlySendBonus(this.betweenWaveTimer, BETWEEN_WAVE_DURATION, nextWaveNum);
      if (bonus > 0) {
        this.gold += bonus;
        this.totalGoldEarned += bonus;
        const sp = cellToWorld(this.map.spawn.col, this.map.spawn.row);
        this.particles.spawnPopup(sp.x, sp.y - 10, `+${bonus}g Early!`, '#fde047', 1.15);
        this.showToast(`Early send bonus: +${bonus}g`, 'good', 2.0);
      }
    }

    this.wave = nextWaveNum;
    this.waveActive = true;
    this.waveLivesLost = 0;
    this.activeWaveModifier = def.modifier ?? 'standard';
    this.betweenWaveTimer = 0;
    this.waveElapsed = 0;
    this.spawnQueue = buildSpawnSchedule(def);
    this.waveTotalEnemies = this.spawnQueue.length;
    const hasTitan = def.groups.some((g) => g.type === EnemyType.Titan);
    const hasBoss = def.groups.some((g) => isBossEnemy(g.type));
    const modLabel = getWaveModifierLabel(def.modifier);
    const modSuffix = modLabel ? ` [${modLabel}]` : '';
    this.sound.playWaveHorn();
    this.showToast(
      hasTitan
        ? `COLOSSUS Wave ${def.waveNumber}: ${def.title}${modSuffix}!`
        : hasBoss
          ? `BOSS Wave ${def.waveNumber}: ${def.title}${modSuffix}!`
          : `Wave ${def.waveNumber}: ${def.title}${modSuffix}`,
      hasBoss ? 'warn' : 'info',
      hasBoss ? 3.4 : 2.6,
    );
    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  public setSelectedTowerTargeting(mode: TargetingMode): void {
    const tower = this.getSelectedTower();
    if (!tower) return;
    tower.targeting = mode;
    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  public upgradeSelectedTower(): void {
    this.sound.unlock();
    const tower = this.getSelectedTower();
    if (!tower || !canUpgradeTower(tower, this.gold)) {
      this.sound.playInvalid();
      return;
    }
    const stats = getTowerStats(tower);
    this.gold -= stats.upgradeCost;
    tower.totalInvested += stats.upgradeCost;
    tower.tier = (tower.tier + 1) as 0 | 1 | 2;
    tower.placeAnim = 1;
    tower.upgradeFlash = 1;
    this.sound.playUpgrade();
    this.particles.burst(tower.x, tower.y, 18, 18, ['#fde047', '#f59e0b', '#fffbeb'], 115, 190, 4);
    this.particles.spawnShockwave(tower.x, tower.y, 38, '#fde047', 0.35);
    this.particles.spawnPopup(tower.x, tower.y - 14, `Tier ${tower.tier + 1}!`, '#fde047', 1.15);
    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  public sellSelectedTower(): void {
    this.sound.unlock();
    const tower = this.getSelectedTower();
    if (!tower) return;
    const refund = getSellRefund(tower);
    this.gold += refund;
    this.towers = this.towers.filter((t) => t.id !== tower.id);
    this.occupiedCells.delete(cellKey(tower.col, tower.row));
    this.selectedTowerId = null;
    this.lastHoverKey = -1;
    this.recomputeNavigation();
    this.sound.playSell();
    this.particles.burst(tower.x, tower.y, 10, 14, ['#d6c5a7', '#facc15', '#8c7d6b'], 95, 190, 3.5);
    this.particles.spawnPopup(tower.x, tower.y - 10, `+${refund}g`, '#fde047', 1.1);
    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  private resetWorldState(): void {
    this.lives = INITIAL_LIVES;
    this.maxLives = INITIAL_LIVES;
    this.gold = INITIAL_GOLD;
    this.totalGoldEarned = INITIAL_GOLD;
    this.wave = 0;
    this.endlessMode = false;
    this.waveActive = false;
    this.waveTotalEnemies = 0;
    this.waveLivesLost = 0;
    this.activeWaveModifier = 'standard';
    this.betweenWaveTimer = 0;
    this.barrageCooldown = 0;
    this.barrageAiming = false;
    this.elapsedTime = 0;
    this.enemiesDefeated = 0;
    this.wavesCleared = 0;
    this.runStartBestWave = this.bestWave;
    this.isVictory = false;
    this.speed = 1;
    this.towers = [];
    this.occupiedCells.clear();
    this.enemies = [];
    this.projectiles = [];
    this.lightningArcs = [];
    this.spawnQueue = [];
    this.selectedTowerId = null;
    this.selectedBuildTower = null;
    this.hoverValidation = null;
    this.lastHoverKey = -1;
    this.hitstopTimer = 0;
    this.trauma = 0;
    this.baseHitFlash = 0;
    this.particles.clear();
    this.recomputeNavigation();
  }

  private getSelectedTower(): TowerEntity | null {
    if (this.selectedTowerId === null) return null;
    return this.towers.find((t) => t.id === this.selectedTowerId) ?? null;
  }

  private getActiveEnemyCells(): GridCoord[] {
    const out: GridCoord[] = [];
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.dead && !e.reachedBase) {
        out.push(worldToCell(e.x, e.y));
      }
    }
    return out;
  }

  private recomputeNavigation(): void {
    this.distanceField = computeDistanceField(this.map, this.occupiedCells);
    const spPath = findPath(this.map, this.map.spawn, this.map.base, this.occupiedCells);
    if (spPath) {
      this.currentPath = spPath;
    }

    // Re-route every active enemy immediately so mazes respond live!
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.dead || e.reachedBase) continue;
      const cell = worldToCell(e.x, e.y);
      const path = findPath(this.map, cell, this.map.base, this.occupiedCells);
      if (path && path.length > 0) {
        e.path = path;
        e.pathIndex = path.length > 1 ? 1 : 0;
      }
    }
    this.hudDirty = true;
  }

  private handleCanvasClick(worldX: number, worldY: number, button: number): void {
    this.sound.unlock();
    if (this.phase !== GamePhase.Playing) return;
    if (button === 2) {
      this.cancelSelection();
      return;
    }

    // Active Solo Arrow Rain Barrage cast
    if (this.barrageAiming) {
      this.castBarrage(worldX, worldY);
      return;
    }

    const cell = worldToCell(worldX, worldY);
    if (!inBounds(cell.col, cell.row)) {
      this.cancelSelection();
      return;
    }

    // Clicking an existing tower inspects it
    const existing = this.towers.find((t) => t.col === cell.col && t.row === cell.row);
    if (existing) {
      this.selectedTowerId = existing.id;
      this.selectedBuildTower = null;
      this.hudDirty = true;
      this.pushHudSnapshot(true);
      return;
    }

    // Otherwise try placing selected build tower
    if (this.selectedBuildTower) {
      this.tryPlaceTower(this.selectedBuildTower, cell);
    } else {
      this.selectedTowerId = null;
      this.hudDirty = true;
      this.pushHudSnapshot(true);
    }
  }

  private castBarrage(wx: number, wy: number): void {
    this.barrageAiming = false;
    if (this.barrageCooldown > 0.05) return;
    this.barrageCooldown = SOLO_BARRAGE_COOLDOWN;

    const radiusPx = SOLO_BARRAGE_RADIUS * TILE_SIZE;
    const radiusSq = radiusPx * radiusPx;
    const dmg = SOLO_BARRAGE_BASE_DAMAGE + Math.max(1, this.wave) * 12;
    let hits = 0;

    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.dead || e.reachedBase) continue;
      const dx = e.x - wx;
      const dy = e.y - wy;
      if (dx * dx + dy * dy <= radiusSq) {
        hits++;
        this.damageEnemy(e, dmg, null, { armorPierce: 0.35, shredArmor: true });
      }
    }

    this.sound.playBarrage();
    this.particles.burst(wx, wy, 36, 26, ['#fb923c', '#fde047', '#f8fafc', '#ef4444'], 165, 220, 4.6);
    this.particles.spawnShockwave(wx, wy, radiusPx, '#fb923c', 0.44);
    this.particles.spawnPopup(wx, wy - 20, hits > 0 ? `VOLLEY! ×${hits}` : 'ARROW RAIN', '#fde047', 1.25);
    this.trauma = Math.min(1, this.trauma + 0.36);
    this.hitstopTimer = Math.max(this.hitstopTimer, 0.036);
    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  private tryPlaceTower(type: TowerType, cell: GridCoord): void {
    const def = TOWER_DEFS[type];
    if (this.gold < def.cost) {
      this.sound.playInvalid();
      this.showToast(`Need ${def.cost}g for ${def.name} tower`, 'warn', 1.8);
      return;
    }

    const check = validateTowerPlacement(this.map, cell, this.occupiedCells, this.getActiveEnemyCells());
    if (!check.valid) {
      this.sound.playInvalid();
      if (check.reason === 'blocks_spawn' || check.reason === 'blocks_enemy') {
        this.showToast('Cannot seal off the path to the castle!', 'warn', 2.2);
      } else if (check.reason === 'enemy_on_tile') {
        this.showToast('Cannot build on top of an enemy!', 'warn', 1.8);
      } else {
        this.showToast('Cannot build on that tile', 'warn', 1.5);
      }
      return;
    }

    const pos = cellToWorld(cell.col, cell.row);
    const tower: TowerEntity = {
      id: this.nextEntityId++,
      type,
      col: cell.col,
      row: cell.row,
      x: pos.x,
      y: pos.y,
      tier: 0,
      angle: Math.PI, // face west toward incoming spawn
      cooldown: 0.15,
      recoil: 0,
      targeting: TargetingMode.First,
      totalInvested: def.cost,
      kills: 0,
      damageDealt: 0,
      placeAnim: 1,
      upgradeFlash: 0,
    };

    this.gold -= def.cost;
    this.towers.push(tower);
    this.occupiedCells.add(cellKey(cell.col, cell.row));
    this.lastHoverKey = -1;
    this.recomputeNavigation();
    this.sound.playPlace();
    this.particles.burst(pos.x, pos.y, 4, 12, ['#b89f72', '#d6c5a7', '#7b9c54'], 85, 180, 3.8);
    this.trauma = Math.min(1, this.trauma + 0.14);
    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  private handleHotkeys(): void {
    if (this.phase === GamePhase.Title) {
      if (this.input.consumeKey('Enter') || this.input.consumeKey('Space')) {
        this.startGame();
      }
      return;
    }

    if (this.input.consumeKey('KeyM')) {
      this.toggleMute();
    }

    if (this.phase === GamePhase.Playing || this.phase === GamePhase.Paused) {
      if (this.input.consumeKey('KeyP')) {
        this.togglePause();
        return;
      }
      if (this.input.consumeKey('Escape')) {
        if (
          this.phase === GamePhase.Playing &&
          (this.selectedBuildTower || this.selectedTowerId !== null || this.barrageAiming)
        ) {
          this.cancelSelection();
        } else {
          this.togglePause();
        }
        return;
      }
    }

    if (this.phase !== GamePhase.Playing) return;

    if (this.input.consumeKey('Digit1')) this.selectBuildTower(TowerType.Archer);
    if (this.input.consumeKey('Digit2')) this.selectBuildTower(TowerType.Mortar);
    if (this.input.consumeKey('Digit3')) this.selectBuildTower(TowerType.Frost);
    if (this.input.consumeKey('Digit4')) this.selectBuildTower(TowerType.Arc);
    if (this.input.consumeKey('KeyQ')) this.toggleBarrageAim();
    if (this.input.consumeKey('Space')) {
      if (!this.waveActive) this.sendNextWave();
    }
    if (this.input.consumeKey('KeyF')) this.toggleSpeed();
    if (this.input.consumeKey('KeyU')) this.upgradeSelectedTower();
    if (this.input.consumeKey('KeyX') || this.input.consumeKey('Backspace')) {
      this.sellSelectedTower();
    }
    if (this.input.consumeKey('KeyR')) this.restartGame();
  }

  // ── Main Clamped Loop ──

  private loop = (now: number): void => {
    const rawDt = (now - this.lastFrameTime) / 1000;
    this.lastFrameTime = now;
    const dt = Math.min(Math.max(rawDt, 0), 0.05);

    this.time += dt;
    this.handleHotkeys();
    this.input.clearFrameEdges();

    // Update ambient title camera pan
    if (this.phase === GamePhase.Title) {
      this.camera = this.renderer.computeCamera(
        this.camera.cssWidth,
        this.camera.cssHeight,
        this.phase,
        this.time,
      );
      this.spawnAmbientPollen(dt);
      this.particles.update(dt);
    }

    if (this.phase === GamePhase.Playing) {
      this.updateHoverState();
      this.updateToast(dt);
      this.baseHitFlash = Math.max(0, this.baseHitFlash - dt * 2.8);
      this.trauma = Math.max(0, this.trauma - dt * 2.2);

      // Hitstop freezes simulation briefly on heavy hits/boss kills while camera shake & particles keep ticking
      if (this.hitstopTimer > 0) {
        this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
        this.particles.update(dt * 0.45);
      } else {
        const simDt = dt * this.speed;
        this.elapsedTime += simDt;
        this.stepSimulation(simDt);
        this.particles.update(simDt);
      }
      this.spawnAmbientPollen(dt);
    }

    // Compute camera shake
    const shakeMag = this.trauma * this.trauma * 10;
    const shakeX = shakeMag > 0.1 ? (Math.random() - 0.5) * 2 * shakeMag : 0;
    const shakeY = shakeMag > 0.1 ? (Math.random() - 0.5) * 2 * shakeMag : 0;

    this.renderer.render(this.ctx, this.camera, {
      phase: this.phase,
      time: this.time,
      map: this.map,
      towers: this.towers,
      enemies: this.enemies,
      projectiles: this.projectiles,
      currentPath: this.currentPath,
      hoverCell: this.hoverCell,
      selectedBuildTower: this.selectedBuildTower,
      selectedTower: this.getSelectedTower(),
      hoverValidation: this.hoverValidation,
      canAffordBuild: this.selectedBuildTower ? this.gold >= TOWER_DEFS[this.selectedBuildTower].cost : false,
      shakeX,
      shakeY,
      particles: this.particles,
      baseHitFlash: this.baseHitFlash,
      barrageAimWorld:
        this.barrageAiming && this.input.pointerInside
          ? { x: this.input.worldX, y: this.input.worldY }
          : null,
      barrageRadiusPx: SOLO_BARRAGE_RADIUS * TILE_SIZE,
      lightningArcs: this.lightningArcs,
    });

    // Throttled HUD pushes so React never reconciles at 60Hz needlessly
    if (this.hudDirty || now - this.lastHudPush > 200) {
      this.pushHudSnapshot(false);
      this.lastHudPush = now;
    }

    this.rafId = requestAnimationFrame(this.loop);
  };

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

    if (this.selectedBuildTower) {
      const k = cellKey(cell.col, cell.row);
      // Re-validate if hovered tile changed OR enemies are moving
      if (k !== this.lastHoverKey || this.enemies.length > 0) {
        this.lastHoverKey = k;
        this.hoverValidation = validateTowerPlacement(
          this.map,
          cell,
          this.occupiedCells,
          this.getActiveEnemyCells(),
        );
      }
    } else {
      this.hoverValidation = null;
      this.lastHoverKey = -1;
    }
  }

  private updateToast(dt: number): void {
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) {
        this.toast = null;
        this.hudDirty = true;
      }
    }
  }

  private spawnAmbientPollen(dt: number): void {
    if (Math.random() < dt * 2.2) {
      this.particles.spawn({
        x: Math.random() * 1180,
        y: 60 + Math.random() * 520,
        z: 18 + Math.random() * 35,
        vx: 10 + Math.random() * 14,
        vy: -3 + Math.random() * 6,
        vz: Math.sin(this.time) * 4,
        size: 2.2,
        life: 2.6 + Math.random() * 2,
        color: 'rgba(255, 248, 198, 0.75)',
        gravity: 0,
      });
    }
  }

  private stepSimulation(dt: number): void {
    // Active skill cooldown & lightning arc decay
    if (this.barrageCooldown > 0) {
      this.barrageCooldown = Math.max(0, this.barrageCooldown - dt);
      if (this.barrageCooldown === 0) this.hudDirty = true;
    }
    for (let i = this.lightningArcs.length - 1; i >= 0; i--) {
      this.lightningArcs[i].life -= dt;
      if (this.lightningArcs[i].life <= 0) {
        this.lightningArcs.splice(i, 1);
      }
    }

    // 1. Wave spawning & between-wave countdown
    if (this.waveActive) {
      this.waveElapsed += dt;
      while (this.spawnQueue.length > 0 && this.waveElapsed >= this.spawnQueue[0].timeOffset) {
        const evt = this.spawnQueue.shift()!;
        this.spawnEnemy(evt.type);
      }

      const aliveCount = this.enemies.filter((e) => !e.dead && !e.reachedBase).length;
      if (this.spawnQueue.length === 0 && aliveCount === 0) {
        this.completeWave();
      }
    } else if (this.wave > 0 && (this.endlessMode || this.wave < WAVES.length)) {
      if (this.autoWave) {
        this.betweenWaveTimer -= dt;
        if (this.betweenWaveTimer <= 0) {
          this.sendNextWave();
        }
      }
    }

    // 2. Enemies movement, slow decay, KO topple
    this.updateEnemies(dt);

    // 3. Towers smooth rotation, target acquisition, firing
    this.updateTowers(dt);

    // 4. Projectiles movement & impact/splash
    this.updateProjectiles(dt);
  }

  private spawnEnemy(
    type: EnemyType,
    override?: { x: number; y: number; path: GridCoord[]; pathIndex: number; angle?: number },
  ): void {
    const def = ENEMY_DEFS[type];
    const hpScale = getEnemyHpScale(this.wave);
    const maxHp = Math.round(def.maxHp * hpScale);
    const maxShield = def.shieldRatio ? Math.round(maxHp * def.shieldRatio) : 0;
    const sp = cellToWorld(this.map.spawn.col, this.map.spawn.row);
    const path = override
      ? override.path
      : this.currentPath.length > 0
        ? this.currentPath.slice()
        : [this.map.spawn, this.map.base];

    const speedMod = this.activeWaveModifier === 'haste' ? 1.18 : 1;
    const armorMod = this.activeWaveModifier === 'armored' ? 3 : 0;
    const rewardMod = this.activeWaveModifier === 'bounty' ? 1.5 : 1;

    this.enemies.push({
      id: this.nextEntityId++,
      type,
      x: override ? override.x : sp.x - 10,
      y: override ? override.y : sp.y,
      angle: override?.angle ?? 0,
      hp: maxHp,
      maxHp,
      armor: def.armor + armorMod,
      baseSpeed: def.speed * speedMod,
      reward: Math.round(def.reward * rewardMod),
      livesCost: def.livesCost,
      slowTimer: 0,
      slowFactor: 0,
      slowResist: def.slowResist,
      healTimer: def.healInterval ? def.healInterval * 0.65 : undefined,
      warhornTimer: def.warhornInterval ? def.warhornInterval * 0.6 : undefined,
      shield: maxShield > 0 ? maxShield : undefined,
      maxShield: maxShield > 0 ? maxShield : undefined,
      shieldDelayTimer: 0,
      phaseTimer: 0,
      phaseUsed: false,
      hitFlash: 0,
      walkPhase: Math.random() * Math.PI * 2,
      squash: 0,
      distToBase: Math.max(0, path.length - (override?.pathIndex ?? 0)) * TILE_SIZE,
      pathIndex: override ? override.pathIndex : path.length > 1 ? 1 : 0,
      path,
      dead: false,
      deathTimer: 0,
      deathAngle: 0,
      reachedBase: false,
    });
    this.hudDirty = true;
  }

  private updateEnemies(dt: number): void {
    const basePos = cellToWorld(this.map.base.col, this.map.base.row);

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.dead) {
        e.deathTimer -= dt;
        e.deathAngle += dt * 5;
        if (e.deathTimer <= 0) {
          this.enemies.splice(i, 1);
        }
        continue;
      }

      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt * 10);
      if (e.squash > 0) e.squash = Math.max(0, e.squash - dt * 6);
      if (e.slowTimer > 0) {
        e.slowTimer = Math.max(0, e.slowTimer - dt);
        if (e.slowTimer <= 0) e.slowFactor = 0;
      }
      if (e.hasteTimer && e.hasteTimer > 0) {
        e.hasteTimer = Math.max(0, e.hasteTimer - dt);
      }
      if (e.armorShredTimer && e.armorShredTimer > 0) {
        e.armorShredTimer = Math.max(0, e.armorShredTimer - dt);
      }
      if (e.phaseTimer && e.phaseTimer > 0) {
        e.phaseTimer = Math.max(0, e.phaseTimer - dt);
      }

      // Regen wave modifier steadily mends all living foes
      if (this.activeWaveModifier === 'regen' && e.hp < e.maxHp) {
        e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.022 * dt);
      }

      // Shieldbearer energy shield regeneration after brief combat break
      if (e.maxShield && e.maxShield > 0) {
        if (e.shieldDelayTimer && e.shieldDelayTimer > 0) {
          e.shieldDelayTimer = Math.max(0, e.shieldDelayTimer - dt);
        } else if ((e.shield ?? 0) < e.maxShield) {
          e.shield = Math.min(e.maxShield, (e.shield ?? 0) + e.maxShield * 0.14 * dt);
        }
      }

      // Runepriest Shaman periodic healing pulse for wounded nearby allies
      if (e.type === EnemyType.Shaman && e.healTimer !== undefined) {
        e.healTimer -= dt;
        if (e.healTimer <= 0) {
          const def = ENEMY_DEFS[EnemyType.Shaman];
          const radiusPx = (def.healRadius ?? 1.9) * TILE_SIZE;
          const radiusSq = radiusPx * radiusPx;
          const ratio = def.healRatio ?? 0.085;
          let healedAny = false;
          for (let j = 0; j < this.enemies.length; j++) {
            const ally = this.enemies[j];
            if (ally.dead || ally.reachedBase || ally.hp >= ally.maxHp) continue;
            const dx = ally.x - e.x;
            const dy = ally.y - e.y;
            if (dx * dx + dy * dy <= radiusSq) {
              ally.hp = Math.min(ally.maxHp, ally.hp + ally.maxHp * ratio);
              healedAny = true;
            }
          }
          if (healedAny) {
            this.sound.playHeal();
            this.particles.spawnShockwave(e.x, e.y, radiusPx * 0.72, '#34d399', 0.42);
            this.particles.burst(e.x, e.y, 18, 6, ['#6ee7b7', '#34d399', '#d1fae5'], 52, 85, 3);
            e.healTimer = def.healInterval ?? 2.4;
          } else {
            e.healTimer = 0.45;
          }
        }
      }

      // Warlord periodic Warhorn haste aura surge
      if (e.type === EnemyType.Warlord && e.warhornTimer !== undefined) {
        e.warhornTimer -= dt;
        if (e.warhornTimer <= 0) {
          const def = ENEMY_DEFS[EnemyType.Warlord];
          const radiusPx = (def.warhornRadius ?? 2.5) * TILE_SIZE;
          const radiusSq = radiusPx * radiusPx;
          const dur = def.warhornDuration ?? 2.6;
          for (let j = 0; j < this.enemies.length; j++) {
            const ally = this.enemies[j];
            if (ally.dead || ally.reachedBase) continue;
            const dx = ally.x - e.x;
            const dy = ally.y - e.y;
            if (dx * dx + dy * dy <= radiusSq) {
              ally.hasteTimer = Math.max(ally.hasteTimer ?? 0, dur);
            }
          }
          this.sound.playWarhorn(0.55);
          this.particles.spawnShockwave(e.x, e.y, radiusPx * 0.78, '#fb923c', 0.44);
          this.particles.burst(e.x, e.y, 22, 8, ['#fde047', '#fb923c', '#f87171'], 78, 95, 3.2);
          e.warhornTimer = def.warhornInterval ?? 5.5;
        }
      }

      const speedPx = getEffectiveEnemySpeed(e) * TILE_SIZE;
      let moveLeft = speedPx * dt;

      while (moveLeft > 0 && e.pathIndex < e.path.length) {
        const node = e.path[e.pathIndex];
        const target = cellToWorld(node.col, node.row);
        const dx = target.x - e.x;
        const dy = target.y - e.y;
        const dist = Math.hypot(dx, dy);

        if (dist <= moveLeft) {
          e.x = target.x;
          e.y = target.y;
          moveLeft -= dist;
          e.pathIndex++;
        } else {
          const ux = dx / dist;
          const uy = dy / dist;
          e.x += ux * moveLeft;
          e.y += uy * moveLeft;
          const targetAngle = Math.atan2(uy, ux);
          e.angle = rotateAngleToward(e.angle, targetAngle, dt * 11);
          moveLeft = 0;
        }
      }

      // Sync walk bob to actual traveled distance so units never skate when slowed
      e.walkPhase += speedPx * dt * 0.14;

      // Update distance-to-base for First targeting priority
      let remaining = Math.hypot(basePos.x - e.x, basePos.y - e.y);
      const cell = worldToCell(e.x, e.y);
      if (inBounds(cell.col, cell.row) && this.distanceField[cell.row]?.[cell.col] >= 0) {
        remaining = this.distanceField[cell.row][cell.col] * TILE_SIZE;
      }
      e.distToBase = remaining;

      // Reached the castle base!
      if (e.pathIndex >= e.path.length || Math.hypot(basePos.x - e.x, basePos.y - e.y) < 14) {
        e.reachedBase = true;
        this.lives = Math.max(0, this.lives - e.livesCost);
        this.waveLivesLost += e.livesCost;
        this.baseHitFlash = 1;
        this.trauma = Math.min(1, this.trauma + 0.52);
        this.sound.playBaseHit();
        this.particles.burst(basePos.x - 10, basePos.y, 16, 18, ['#ef4444', '#fca5a5', '#f59e0b'], 135, 190, 4);
        this.particles.spawnPopup(basePos.x, basePos.y - 18, `-${e.livesCost} ♥`, '#f87171', 1.25);
        this.enemies.splice(i, 1);
        this.hudDirty = true;

        if (this.lives <= 0) {
          this.triggerDefeat();
          return;
        }
      }
    }
  }

  private updateTowers(dt: number): void {
    for (let i = 0; i < this.towers.length; i++) {
      const t = this.towers[i];
      if (t.placeAnim > 0) t.placeAnim = Math.max(0, t.placeAnim - dt * 3.8);
      if (t.upgradeFlash > 0) t.upgradeFlash = Math.max(0, t.upgradeFlash - dt * 2.2);
      if (t.recoil > 0) t.recoil = Math.max(0, t.recoil - dt * 6);
      if (t.cooldown > 0) t.cooldown = Math.max(0, t.cooldown - dt);

      const target = selectTargetEnemy(t, this.enemies);
      if (!target) continue;

      const aimAngle = Math.atan2(target.y - t.y, target.x - t.x);
      t.angle = rotateAngleToward(t.angle, aimAngle, dt * (t.type === TowerType.Mortar ? 4.8 : 9.5));

      const angleDiff = Math.abs(Math.atan2(Math.sin(aimAngle - t.angle), Math.cos(aimAngle - t.angle)));
      if (t.cooldown <= 0 && (t.type === TowerType.Frost || t.type === TowerType.Arc || angleDiff < 0.45)) {
        const stats = getTowerStats(t);
        t.cooldown = 1 / stats.fireRate;
        t.recoil = 1;

        // Instant chain lightning for Tesla Spire (Arc)
        if (t.type === TowerType.Arc) {
          const chainMax = stats.chainCount ?? 3;
          const armorPierce = stats.armorPierce ?? 0.5;
          const targets = findChainTargets(target, this.enemies, chainMax, 2.35 * TILE_SIZE);
          const arcPts: Array<{ x: number; y: number; z: number }> = [
            { x: t.x, y: t.y, z: 42 + t.tier * 3 },
          ];
          for (let j = 0; j < targets.length; j++) {
            const victim = targets[j];
            arcPts.push({ x: victim.x, y: victim.y, z: 18 });
            const falloff = Math.pow(0.86, j);
            this.damageEnemy(victim, stats.damage * falloff, t, { armorPierce });
            this.particles.burst(victim.x, victim.y, 16, 4, ['#a78bfa', '#67e8f9', '#f5f3ff'], 72, 120, 2.6);
          }
          this.lightningArcs.push({
            points: arcPts,
            life: 0.16,
            maxLife: 0.16,
            tier: t.tier,
          });
          this.sound.playLightning();
          continue;
        }

        // Slight lead prediction for mortar shells so artillery feels skillful and fair
        let leadX = target.x;
        let leadY = target.y;
        if (t.type === TowerType.Mortar) {
          const dist = Math.hypot(target.x - t.x, target.y - t.y);
          const flightTime = Math.max(0.4, Math.min(0.9, dist / stats.projectileSpeed));
          const spd = getEffectiveEnemySpeed(target) * TILE_SIZE * 0.55;
          leadX = Math.max(20, Math.min(1160, target.x + Math.cos(target.angle) * spd * flightTime));
          leadY = Math.max(20, Math.min(620, target.y + Math.sin(target.angle) * spd * flightTime));
        }

        const proj = createProjectile(this.nextEntityId++, t, leadX, leadY, target.id);
        this.projectiles.push(proj);

        if (t.type === TowerType.Archer) {
          this.sound.playArrow();
        } else if (t.type === TowerType.Mortar) {
          this.sound.playMortarFire();
          this.particles.burst(
            t.x + Math.cos(t.angle) * 16,
            t.y + Math.sin(t.angle) * 16,
            26,
            8,
            ['#cbd5e1', '#fbbf24', '#94a3b8'],
            65,
            40,
            4,
          );
          this.trauma = Math.min(1, this.trauma + 0.1);
        } else {
          this.sound.playFrost();
        }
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

      // Homing tracking for arrows & frost bolts while target lives
      if (p.kind !== 'mortar' && p.targetId !== null) {
        const tgt = this.enemies.find((e) => e.id === p.targetId && !e.dead && !e.reachedBase);
        if (tgt) {
          p.targetX = tgt.x;
          p.targetY = tgt.y;
        }
      }

      p.progress += dt / p.duration;
      const t = Math.min(1, p.progress);
      const prevX = p.x;
      const prevY = p.y;
      p.x = p.startX + (p.targetX - p.startX) * t;
      p.y = p.startY + (p.targetY - p.startY) * t;
      // Smooth parabolic arc height
      p.z = (1 - t) * 24 + 4 * p.arcHeight * t * (1 - t);
      p.angle = Math.atan2(p.y - prevY, p.x - prevX);

      if (t >= 1) {
        this.resolveProjectileImpact(p);
        p.active = false;
        this.projectiles.splice(i, 1);
      }
    }
  }

  private resolveProjectileImpact(p: ProjectileEntity): void {
    const sourceTower = this.towers.find((tw) => tw.id === p.sourceTowerId) ?? null;

    if (p.splashRadius > 0) {
      const splashPx = p.splashRadius * TILE_SIZE;
      const splashSq = splashPx * splashPx;
      let hitCount = 0;

      let shatterCount = 0;

      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (e.dead || e.reachedBase) continue;
        const dx = e.x - p.targetX;
        const dy = e.y - p.targetY;
        if (dx * dx + dy * dy <= splashSq) {
          hitCount++;
          const falloff = p.kind === 'mortar' ? Math.max(0.55, 1 - Math.hypot(dx, dy) / (splashPx * 1.35)) : 1;
          const isShatter = isFrostShatterCombo(p.kind, e.slowTimer);
          const dmg = isShatter ? p.damage * falloff * SHATTER_DAMAGE_MULTIPLIER : p.damage * falloff;
          this.damageEnemy(e, dmg, sourceTower, {
            armorPierce: isShatter ? SHATTER_ARMOR_PIERCE : 0,
            shredArmor: p.kind === 'mortar',
          });
          if (isShatter) {
            shatterCount++;
            this.particles.burst(e.x, e.y, 16, 10, ['#e0f2fe', '#67e8f9', '#38bdf8'], 110, 140, 3.8);
          }
          if (p.slowFactor > 0) {
            applySlowDebuff(e, p.slowFactor, p.slowDuration);
          }
        }
      }

      if (shatterCount > 0) {
        this.sound.playShatter();
        this.particles.spawnPopup(p.targetX, p.targetY - 22, 'SHATTER!', '#67e8f9', 1.2);
      }

      if (p.kind === 'mortar') {
        this.sound.playExplosion(hitCount >= 3 || shatterCount > 0);
        this.particles.burst(
          p.targetX,
          p.targetY,
          4,
          20,
          ['#f97316', '#facc15', '#785f47', '#57534e'],
          135,
          220,
          5,
        );
        this.particles.spawnShockwave(p.targetX, p.targetY, splashPx, '#fb923c', 0.36);
        this.trauma = Math.min(1, this.trauma + 0.24);
        if (hitCount >= 3) this.hitstopTimer = Math.max(this.hitstopTimer, 0.032);
      } else {
        this.particles.burst(
          p.targetX,
          p.targetY,
          8,
          12,
          ['#bae6fd', '#38bdf8', '#e0f2fe'],
          95,
          90,
          3.6,
        );
        this.particles.spawnShockwave(p.targetX, p.targetY, splashPx, '#7dd3fc', 0.32);
      }
    } else {
      // Single-target arrow impact
      let target = p.targetId !== null ? this.enemies.find((e) => e.id === p.targetId && !e.dead) : undefined;
      if (!target) {
        // Fallback nearest within short radius
        target = this.enemies.find(
          (e) => !e.dead && Math.hypot(e.x - p.targetX, e.y - p.targetY) < 24,
        );
      }
      if (target) {
        this.damageEnemy(target, p.damage, sourceTower);
      }
      this.particles.burst(p.targetX, p.targetY, 10, 5, ['#fde68a', '#f8fafc'], 65, 160, 2.6);
    }
  }

  private damageEnemy(
    enemy: EnemyEntity,
    rawDamage: number,
    source: TowerEntity | null,
    opts?: { armorPierce?: number; shredArmor?: boolean },
  ): void {
    const effectiveArmor = getEffectiveArmor(enemy, opts?.armorPierce ?? 0);
    const dealt = calculateMitigatedDamage(rawDamage, effectiveArmor);
    const def = ENEMY_DEFS[enemy.type];
    const shieldRes = applyShieldedDamage(enemy, dealt, def.shieldRegenDelay ?? 3.2);
    if (shieldRes.shieldBroken) {
      this.sound.playShieldBreak();
      this.particles.burst(enemy.x, enemy.y, 16, 12, ['#22d3ee', '#a5f3fc', '#f8fafc'], 110, 140, 3.6);
      this.particles.spawnPopup(enemy.x, enemy.y - 16, 'SHIELD BREAK', '#67e8f9', 1.0);
    }
    if (opts?.shredArmor && enemy.armor > 0) {
      enemy.armorShredTimer = ARMOR_SHRED_DURATION;
    }

    enemy.hitFlash = 1;
    enemy.squash = 0.85;
    if (source) source.damageDealt += dealt;

    // Phantom one-time phase blink burst below 55% HP
    if (
      def.phaseBlink &&
      !enemy.dead &&
      !enemy.phaseUsed &&
      enemy.hp > 0 &&
      enemy.hp / enemy.maxHp <= 0.55
    ) {
      enemy.phaseUsed = true;
      enemy.phaseTimer = 1.6;
      this.sound.playPhase();
      this.particles.burst(enemy.x, enemy.y, 14, 10, ['#67e8f9', '#e0f2fe', '#38bdf8'], 90, 100, 3);
      this.particles.spawnPopup(enemy.x, enemy.y - 16, 'PHASE!', '#67e8f9', 0.95);
    }

    if (enemy.hp <= 0 && !enemy.dead) {
      enemy.dead = true;
      enemy.deathTimer = 0.36;
      enemy.deathAngle = enemy.angle;
      if (source) source.kills++;

      // Broodmother splits into child Swarmers along the live path
      if (def.splitType && def.splitCount && def.splitCount > 0) {
        for (let k = 0; k < def.splitCount; k++) {
          const offset = (k - (def.splitCount - 1) * 0.5) * 14;
          this.spawnEnemy(def.splitType, {
            x: enemy.x - Math.sin(enemy.angle) * offset,
            y: enemy.y + Math.cos(enemy.angle) * offset,
            path: enemy.path.slice(),
            pathIndex: enemy.pathIndex,
            angle: enemy.angle,
          });
        }
        this.sound.playSplit();
        this.particles.burst(enemy.x, enemy.y, 14, 12, ['#c084fc', '#a855f7', '#fde047'], 95, 130, 3.6);
      }

      this.gold += enemy.reward;
      this.totalGoldEarned += enemy.reward;
      this.enemiesDefeated++;

      const isTitan = enemy.type === EnemyType.Titan;
      const isBoss = isBossEnemy(enemy.type);
      this.sound.playEnemyKill(isBoss);
      this.particles.burst(
        enemy.x,
        enemy.y,
        12,
        isTitan ? 44 : isBoss ? 32 : 12,
        isTitan
          ? ['#fef08a', '#f97316', '#ef4444', '#f8fafc']
          : isBoss
            ? ['#fde047', '#fb923c', '#e879f9', '#f8fafc']
            : ['#f87171', '#fca5a5', '#fde047'],
        isTitan ? 210 : isBoss ? 175 : 95,
        210,
        isTitan ? 6.5 : isBoss ? 5.5 : 3.5,
      );
      this.particles.spawnPopup(
        enemy.x,
        enemy.y - 6,
        `+${enemy.reward}g`,
        '#fde047',
        isTitan ? 1.55 : isBoss ? 1.35 : 0.96,
      );

      if (isBoss) {
        this.hitstopTimer = Math.max(this.hitstopTimer, isTitan ? 0.085 : 0.065);
        this.trauma = Math.min(1, this.trauma + (isTitan ? 0.72 : 0.55));
        this.particles.spawnShockwave(enemy.x, enemy.y, isTitan ? 105 : 78, isTitan ? '#fb923c' : '#fde047', 0.52);
      }
      this.hudDirty = true;
    }
  }

  private completeWave(): void {
    this.waveActive = false;
    const def = getWaveDefinition(this.wave, this.endlessMode);
    const bp = cellToWorld(this.map.base.col, this.map.base.row);
    const flawlessBonus = this.waveLivesLost === 0 ? 10 + this.wave * 2 : 0;
    this.wavesCleared = Math.max(this.wavesCleared, this.wave);
    const endlessDepth = this.endlessMode ? Math.max(0, this.wave - WAVES.length) : 0;
    const isMilestoneWave = this.endlessMode && endlessDepth > 0 && endlessDepth % 5 === 0;
    const milestoneBonus = isMilestoneWave ? 50 + endlessDepth * 5 : 0;
    const totalBonus = (def?.clearBonus ?? 0) + flawlessBonus + milestoneBonus;
    if (totalBonus > 0) {
      this.gold += totalBonus;
      this.totalGoldEarned += totalBonus;
      this.particles.spawnPopup(
        bp.x,
        bp.y - 24,
        isMilestoneWave
          ? `Endless +${endlessDepth}! +${totalBonus}g`
          : flawlessBonus > 0
            ? `Flawless! +${totalBonus}g`
            : `Wave Clear +${totalBonus}g`,
        isMilestoneWave ? '#c084fc' : flawlessBonus > 0 ? '#fde047' : '#4ade80',
        isMilestoneWave ? 1.32 : 1.22,
      );
    }

    const brokePersonalBest = this.wave > this.bestWave;
    if (brokePersonalBest) {
      this.bestWave = this.wave;
      saveBestWave(this.bestWave);
    }

    if (!this.endlessMode && this.wave >= WAVES.length) {
      this.triggerVictory();
      return;
    }

    this.betweenWaveTimer = BETWEEN_WAVE_DURATION;
    if (isMilestoneWave) {
      this.sound.playVictory();
      this.showToast(
        `Endless Milestone! Wave ${this.wave} (+${endlessDepth}) · +${totalBonus}g`,
        'good',
        3.4,
      );
    } else if (brokePersonalBest && this.endlessMode) {
      this.sound.playWaveClear(true);
      this.showToast(
        `New Record! Endless Wave ${this.wave} (+${endlessDepth}) · +${totalBonus}g`,
        'good',
        3.0,
      );
    } else {
      this.sound.playWaveClear(flawlessBonus > 0);
      this.showToast(
        flawlessBonus > 0
          ? `Flawless Wave ${this.wave}! +${totalBonus}g`
          : `Wave ${this.wave} cleared! +${totalBonus}g`,
        'good',
        2.6,
      );
    }
    this.hudDirty = true;
    this.pushHudSnapshot(true);
  }

  private triggerVictory(): void {
    this.phase = GamePhase.Victory;
    this.isVictory = true;
    this.waveActive = false;
    this.bestWave = Math.max(this.bestWave, this.wave);
    saveBestWave(this.bestWave);
    this.sound.playVictory();
    this.syncBodyState();
    this.pushHudSnapshot(true);
  }

  private triggerDefeat(): void {
    this.phase = GamePhase.GameOver;
    this.isVictory = false;
    this.waveActive = false;
    if (this.wave > this.bestWave) {
      this.bestWave = this.wave;
      saveBestWave(this.bestWave);
    }
    this.sound.playDefeat();
    this.syncBodyState();
    this.pushHudSnapshot(true);
  }

  private buildSelectedTowerSnapshot(): SelectedTowerSnapshot | null {
    const t = this.getSelectedTower();
    if (!t) return null;
    const def = TOWER_DEFS[t.type];
    const stats = getTowerStats(t);
    const nextStats = t.tier < 2 ? def.tiers[t.tier + 1] : null;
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
      sellRefund: getSellRefund(t),
      kills: t.kills,
      damageDealt: Math.round(t.damageDealt),
      canAffordUpgrade: canUpgradeTower(t, this.gold),
      nextTierDamage: nextStats ? nextStats.damage : null,
      nextTierRange: nextStats ? nextStats.range : null,
      nextTierFireRate: nextStats ? nextStats.fireRate : null,
      nextTierSplash: nextStats ? nextStats.splashRadius : null,
      nextTierSlowPercent: nextStats ? Math.round(nextStats.slowFactor * 100) : null,
      nextTierChainCount: nextStats ? (nextStats.chainCount ?? null) : null,
    };
  }

  private pushHudSnapshot(force: boolean): void {
    if (!force && !this.hudDirty && this.phase !== GamePhase.Playing) return;
    this.hudDirty = false;
    const enemiesRemaining =
      this.spawnQueue.length + this.enemies.filter((e) => !e.dead && !e.reachedBase).length;
    const canHaveNextWave = this.endlessMode || this.wave < WAVES.length;
    const earlySendBonus =
      !this.waveActive && this.wave > 0 && canHaveNextWave
        ? calculateEarlySendBonus(this.betweenWaveTimer, BETWEEN_WAVE_DURATION, this.wave + 1)
        : 0;

    const nextDef = !this.waveActive && canHaveNextWave ? getWaveDefinition(this.wave + 1, this.endlessMode) : null;
    let nextWaveTitle = '';
    let nextWaveSummary = '';
    let nextWaveIsBoss = false;
    let nextWaveModifier: WaveModifier = 'standard';
    if (nextDef) {
      nextWaveTitle = nextDef.title;
      nextWaveIsBoss = nextDef.groups.some((g) => isBossEnemy(g.type));
      nextWaveSummary = formatWaveSummary(nextDef);
      nextWaveModifier = nextDef.modifier ?? 'standard';
    }

    this.onHudUpdate({
      phase: this.phase,
      mapId: this.mapId,
      lives: this.lives,
      maxLives: this.maxLives,
      gold: Math.round(this.gold),
      wave: this.wave,
      totalWaves: WAVES.length,
      endlessMode: this.endlessMode,
      waveActive: this.waveActive,
      autoWave: this.autoWave,
      betweenWaveTimer: Math.max(0, this.betweenWaveTimer),
      earlySendBonus,
      enemiesRemaining,
      waveTotalEnemies: this.waveTotalEnemies,
      speed: this.speed,
      muted: this.sound.isMuted(),
      selectedBuildTower: this.selectedBuildTower,
      selectedTower: this.buildSelectedTowerSnapshot(),
      barrageCooldown: this.barrageCooldown,
      barrageMaxCooldown: SOLO_BARRAGE_COOLDOWN,
      barrageAiming: this.barrageAiming,
      pathLength: Math.max(0, this.currentPath.length - 1),
      enemiesDefeated: this.enemiesDefeated,
      totalGoldEarned: Math.round(this.totalGoldEarned),
      elapsedTime: this.elapsedTime,
      bestWave: this.bestWave,
      isNewBestWave: this.wave > this.runStartBestWave && this.wave > 0,
      endlessWavesCleared: Math.max(0, this.wavesCleared - WAVES.length),
      wavesCleared: this.wavesCleared,
      isVictory: this.isVictory,
      toast: this.toast,
      toastTone: this.toastTone,
      nextWaveTitle,
      nextWaveSummary,
      nextWaveIsBoss,
      nextWaveModifier,
    });
  }
}
