import {
  GamePhase,
  HudSnapshot,
  INITIAL_GOLD,
  INITIAL_LIVES,
  SOLO_BARRAGE_COOLDOWN,
} from '../types';

export function mapPhaseToBodyState(phase: GamePhase): 'title' | 'playing' | 'paused' | 'gameover' {
  switch (phase) {
    case GamePhase.Title:
      return 'title';
    case GamePhase.Playing:
      return 'playing';
    case GamePhase.Paused:
      return 'paused';
    case GamePhase.Victory:
    case GamePhase.GameOver:
      return 'gameover';
  }
}

export function createInitialHudSnapshot(totalWaves: number, bestWave: number): HudSnapshot {
  return {
    phase: GamePhase.Title,
    mapId: 'valley',
    lives: INITIAL_LIVES,
    maxLives: INITIAL_LIVES,
    gold: INITIAL_GOLD,
    wave: 0,
    totalWaves,
    endlessMode: false,
    waveActive: false,
    autoWave: false,
    betweenWaveTimer: 0,
    earlySendBonus: 0,
    enemiesRemaining: 0,
    waveTotalEnemies: 0,
    speed: 1,
    muted: false,
    selectedBuildTower: null,
    selectedTower: null,
    barrageCooldown: 0,
    barrageMaxCooldown: SOLO_BARRAGE_COOLDOWN,
    barrageAiming: false,
    pathLength: 0,
    enemiesDefeated: 0,
    totalGoldEarned: INITIAL_GOLD,
    elapsedTime: 0,
    bestWave,
    isNewBestWave: false,
    endlessWavesCleared: 0,
    wavesCleared: 0,
    isVictory: false,
    toast: null,
    toastTone: 'info',
    nextWaveTitle: '',
    nextWaveSummary: '',
    nextWaveIsBoss: false,
    nextWaveModifier: 'standard',
  };
}

const BEST_WAVE_STORAGE_KEY = 'stackfort_best_wave_v1';

export function loadBestWave(): number {
  try {
    const raw = window.localStorage.getItem(BEST_WAVE_STORAGE_KEY);
    const parsed = raw ? Number.parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

export function saveBestWave(wave: number): void {
  try {
    const current = loadBestWave();
    if (wave > current) {
      window.localStorage.setItem(BEST_WAVE_STORAGE_KEY, String(wave));
    }
  } catch {
    // ignore storage failures in private iframes
  }
}
