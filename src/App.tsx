import { onAuthStateChanged, type User } from 'firebase/auth';
import { useEffect, useMemo, useRef, useState } from 'react';
import { GameEngine } from './core/engine';
import {
  auth,
  ensurePlayerProfile,
  savePlayerProfileProgress,
} from './core/firebase';
import { MpGameEngine, MpHudState } from './core/mpEngine';
import { createInitialHudSnapshot, loadBestWave, saveBestWave } from './core/state';
import { GameRenderer } from './rendering/renderer';
import { GameMode } from './shared/mpRules';
import {
  computeCommanderRank,
  mergeEndlessExtensionIntoProfile,
  mergeMpMatchIntoProfile,
  mergeSoloMatchIntoProfile,
  type PlayerProfile,
} from './shared/playerProfile';
import type { FavoriteModeId } from './shared/survey';
import { GamePhase, HudSnapshot } from './types';
import { AccountModal } from './ui/AccountModal';
import { HudOverlay } from './ui/HudOverlay';
import { MpEndModal } from './ui/MpEndModal';
import { MpHudOverlay } from './ui/MpHudOverlay';
import { MpLobbyOverlay } from './ui/MpLobbyOverlay';
import { StatusModal } from './ui/StatusModal';
import { SurveyModal } from './ui/SurveyModal';
import { TitleOverlay } from './ui/TitleOverlay';
import { WAVES } from './world/waves';

function getInitialRoomFromUrl(): string {
  if (typeof window === 'undefined') return '';
  const params = new URLSearchParams(window.location.search);
  return params.get('room') ?? '';
}

const NAME_STORAGE_KEY = 'stackfort_player_name_v1';

const INITIAL_MP_STATE: MpHudState = {
  connection: 'disconnected',
  room: null,
  role: null,
  playerName: 'Commander',
  errorMessage: null,
  match: null,
  selectedBuildTower: null,
  barrageAiming: false,
  selectedTower: null,
  selectedTowerReadOnly: false,
  muted: false,
  toast: null,
  toastTone: 'info',
  rttMs: null,
  openRooms: [],
  activeEmote: null,
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sharedRendererRef = useRef<GameRenderer | null>(null);
  const soloEngineRef = useRef<GameEngine | null>(null);
  const mpEngineRef = useRef<MpGameEngine | null>(null);

  const initialRoom = getInitialRoomFromUrl();
  const [mode, setMode] = useState<GameMode>(() => (initialRoom ? 'multiplayer' : 'solo'));
  const [hud, setHud] = useState<HudSnapshot>(() =>
    createInitialHudSnapshot(WAVES.length, loadBestWave()),
  );
  const [mp, setMp] = useState<MpHudState>(INITIAL_MP_STATE);
  const [surveyOpen, setSurveyOpen] = useState(false);
  const [surveyDefaultMode, setSurveyDefaultMode] = useState<FavoriteModeId>('solo');

  const [authUser, setAuthUser] = useState<User | null>(() => auth.currentUser);
  const [playerProfile, setPlayerProfile] = useState<PlayerProfile | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');

  const hudRef = useRef(hud);
  hudRef.current = hud;
  const playerProfileRef = useRef<PlayerProfile | null>(null);
  playerProfileRef.current = playerProfile;
  const soloSaveRef = useRef<{
    baseSaved: boolean;
    endlessFinalSaved: boolean;
    savedKills: number;
    savedGold: number;
    lastSyncedWave: number;
  }>({
    baseSaved: false,
    endlessFinalSaved: false,
    savedKills: 0,
    savedGold: 0,
    lastSyncedWave: 0,
  });
  const savedMpMatchKeyRef = useRef<string | null>(null);
  const appliedMapForUidRef = useRef<string | null>(null);

  const openSurvey = (preferredMode: FavoriteModeId = 'solo') => {
    setSurveyDefaultMode(preferredMode);
    setSurveyOpen(true);
  };

  // Mount exactly one engine (Solo or Multiplayer) reusing the shared baked GameRenderer
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (!sharedRendererRef.current) {
      sharedRendererRef.current = new GameRenderer();
    }

    if (mode === 'solo') {
      const engine = new GameEngine(
        canvas,
        (snapshot) => setHud(snapshot),
        sharedRendererRef.current,
      );
      soloEngineRef.current = engine;
      if (playerProfileRef.current) {
        engine.syncBestWave(playerProfileRef.current.bestWave);
      }
      return () => {
        engine.dispose();
        soloEngineRef.current = null;
      };
    } else {
      const mpEngine = new MpGameEngine(
        canvas,
        sharedRendererRef.current,
        (state) => setMp(state),
      );
      mpEngineRef.current = mpEngine;
      return () => {
        mpEngine.dispose();
        mpEngineRef.current = null;
      };
    }
  }, [mode]);

  // Listen to Firebase Auth state once & auto-sync PlayerProfile on sign-in
  useEffect(() => {
    let active = true;
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      if (!active) return;
      setAuthUser(nextUser);
      if (!nextUser) {
        setPlayerProfile(null);
        setLoadingProfile(false);
        setSyncStatus('idle');
        appliedMapForUidRef.current = null;
        return;
      }

      setLoadingProfile(true);
      setSyncStatus('saving');
      void ensurePlayerProfile(nextUser, loadBestWave(), hudRef.current.mapId)
        .then((loaded) => {
          if (!active) return;
          setPlayerProfile(loaded);
          setSyncStatus('saved');
          saveBestWave(loaded.bestWave);
          soloEngineRef.current?.syncBestWave(loaded.bestWave);

          try {
            if (!window.localStorage.getItem(NAME_STORAGE_KEY)?.trim()) {
              window.localStorage.setItem(NAME_STORAGE_KEY, loaded.displayName);
            }
          } catch {
            // ignore storage errors
          }

          if (
            appliedMapForUidRef.current !== nextUser.uid &&
            hudRef.current.phase === GamePhase.Title
          ) {
            appliedMapForUidRef.current = nextUser.uid;
            soloEngineRef.current?.setMap(loaded.preferredMapId);
          }
        })
        .catch(() => {
          if (!active) return;
          setSyncStatus('error');
        })
        .finally(() => {
          if (active) setLoadingProfile(false);
        });
    });

    return () => {
      active = false;
      unsub();
    };
  }, []);

  // Auto-save Solo campaign runs AND Endless wave extensions cleanly (zero double-counting!)
  useEffect(() => {
    if (mode !== 'solo') return;

    // Reset tracker only when truly starting a fresh run or returning to Title
    if (hud.phase === GamePhase.Title || (hud.phase === GamePhase.Playing && hud.wave === 0 && !hud.endlessMode)) {
      soloSaveRef.current = {
        baseSaved: false,
        endlessFinalSaved: false,
        savedKills: 0,
        savedGold: 0,
        lastSyncedWave: 0,
      };
      return;
    }

    if (!authUser || !playerProfileRef.current) return;

    const persistProfile = (next: PlayerProfile) => {
      playerProfileRef.current = next;
      setPlayerProfile(next);
      saveBestWave(next.bestWave);
      soloEngineRef.current?.syncBestWave(next.bestWave);
      setSyncStatus('saving');
      void savePlayerProfileProgress(authUser.uid, next)
        .then(() => setSyncStatus('saved'))
        .catch(() => setSyncStatus('error'));
    };

    // 1. Live-sync new Endless wave records immediately after clearing each record wave
    if (
      hud.phase === GamePhase.Playing &&
      hud.endlessMode &&
      hud.wavesCleared > playerProfileRef.current.bestWave &&
      hud.wavesCleared > soloSaveRef.current.lastSyncedWave
    ) {
      const killDelta = Math.max(0, hud.enemiesDefeated - soloSaveRef.current.savedKills);
      const goldDelta = Math.max(0, hud.totalGoldEarned - soloSaveRef.current.savedGold);
      soloSaveRef.current.savedKills = Math.max(soloSaveRef.current.savedKills, hud.enemiesDefeated);
      soloSaveRef.current.savedGold = Math.max(soloSaveRef.current.savedGold, hud.totalGoldEarned);
      soloSaveRef.current.lastSyncedWave = hud.wavesCleared;

      const next = mergeEndlessExtensionIntoProfile(playerProfileRef.current, {
        wave: hud.wavesCleared,
        enemiesDefeatedDelta: killDelta,
        totalGoldEarnedDelta: goldDelta,
      });
      persistProfile(next);
      return;
    }

    // 2. Campaign Victory (saved once; unlocks Continue Endless cleanly)
    if (hud.phase === GamePhase.Victory && !soloSaveRef.current.baseSaved) {
      soloSaveRef.current = {
        baseSaved: true,
        endlessFinalSaved: false,
        savedKills: hud.enemiesDefeated,
        savedGold: hud.totalGoldEarned,
        lastSyncedWave: hud.wave,
      };
      const next = mergeSoloMatchIntoProfile(playerProfileRef.current, {
        mapId: hud.mapId,
        wave: hud.wave,
        enemiesDefeated: hud.enemiesDefeated,
        totalGoldEarned: hud.totalGoldEarned,
        isVictory: true,
      });
      persistProfile(next);
      return;
    }

    // 3. Defeat: either normal campaign loss OR Endless continuation finale (delta-only!)
    if (hud.phase === GamePhase.GameOver) {
      if (hud.endlessMode && soloSaveRef.current.baseSaved) {
        if (soloSaveRef.current.endlessFinalSaved) return;
        soloSaveRef.current.endlessFinalSaved = true;
        const killDelta = Math.max(0, hud.enemiesDefeated - soloSaveRef.current.savedKills);
        const goldDelta = Math.max(0, hud.totalGoldEarned - soloSaveRef.current.savedGold);
        const next = mergeEndlessExtensionIntoProfile(playerProfileRef.current, {
          wave: Math.max(hud.wavesCleared, hud.wave),
          enemiesDefeatedDelta: killDelta,
          totalGoldEarnedDelta: goldDelta,
        });
        persistProfile(next);
      } else if (!soloSaveRef.current.baseSaved) {
        soloSaveRef.current.baseSaved = true;
        soloSaveRef.current.savedKills = hud.enemiesDefeated;
        soloSaveRef.current.savedGold = hud.totalGoldEarned;
        soloSaveRef.current.lastSyncedWave = hud.wave;
        const next = mergeSoloMatchIntoProfile(playerProfileRef.current, {
          mapId: hud.mapId,
          wave: hud.wave,
          enemiesDefeated: hud.enemiesDefeated,
          totalGoldEarned: hud.totalGoldEarned,
          isVictory: false,
        });
        persistProfile(next);
      }
    }
  }, [
    mode,
    hud.phase,
    hud.endlessMode,
    hud.mapId,
    hud.wave,
    hud.wavesCleared,
    hud.enemiesDefeated,
    hud.totalGoldEarned,
    hud.isVictory,
    authUser,
  ]);

  // Auto-save completed 1v1 Multiplayer match once per room matchNumber (skip spectators)
  useEffect(() => {
    if (mode !== 'multiplayer' || !mp.room || mp.room.phase !== 'ended') return;
    if (mp.role !== 'defender' && mp.role !== 'attacker') return;
    if (!authUser || !playerProfileRef.current) return;

    const matchKey = `${mp.room.code}:${mp.room.matchNumber}`;
    if (savedMpMatchKeyRef.current === matchKey) return;
    savedMpMatchKeyRef.current = matchKey;

    const next = mergeMpMatchIntoProfile(playerProfileRef.current, {
      won: mp.room.winner === mp.role,
    });
    setPlayerProfile(next);
    setSyncStatus('saving');
    void savePlayerProfileProgress(authUser.uid, next)
      .then(() => setSyncStatus('saved'))
      .catch(() => setSyncStatus('error'));
  }, [mode, mp.room, mp.role, authUser]);

  const accountRankTitle = useMemo(() => {
    if (!playerProfile) return null;
    return computeCommanderRank(playerProfile).title;
  }, [playerProfile]);

  const accountLabel = authUser
    ? playerProfile?.displayName || authUser.displayName?.split(' ')[0] || 'Commander'
    : null;

  const handleProfileUpdated = (next: PlayerProfile) => {
    setPlayerProfile(next);
    setSyncStatus('saved');
    try {
      window.localStorage.setItem(NAME_STORAGE_KEY, next.displayName);
    } catch {
      // ignore storage errors
    }
  };

  const handleProfileDeleted = () => {
    setPlayerProfile(null);
    setSyncStatus('idle');
    appliedMapForUidRef.current = null;
  };

  return (
    <main className="relative h-full w-full overflow-hidden bg-[#1d688b]">
      <canvas
        ref={canvasRef}
        data-testid="game-canvas"
        aria-label="Stackfort Maze Tower Defense game board"
        className="block h-full w-full cursor-crosshair touch-none"
      />

      {/* ── SOLO MODE ── */}
      {mode === 'solo' && hud.phase === GamePhase.Title && (
        <TitleOverlay
          onStartSolo={() => soloEngineRef.current?.startGame()}
          onOpenMultiplayer={() => setMode('multiplayer')}
          bestWave={hud.bestWave}
          mapId={hud.mapId}
          onSelectMap={(mapId) => soloEngineRef.current?.setMap(mapId)}
          onOpenSurvey={() => openSurvey('solo')}
          onOpenAccount={() => setAccountOpen(true)}
          accountLabel={accountLabel}
          accountRank={accountRankTitle}
        />
      )}

      {mode === 'solo' && hud.phase === GamePhase.Playing && (
        <HudOverlay
          hud={hud}
          onSelectBuildTower={(type) => soloEngineRef.current?.selectBuildTower(type)}
          onToggleBarrage={() => soloEngineRef.current?.toggleBarrageAim()}
          onSendNextWave={() => soloEngineRef.current?.sendNextWave()}
          onToggleAutoWave={() => soloEngineRef.current?.toggleAutoWave()}
          onToggleSpeed={() => soloEngineRef.current?.toggleSpeed()}
          onTogglePause={() => soloEngineRef.current?.togglePause()}
          onToggleMute={() => soloEngineRef.current?.toggleMute()}
          onRestart={() => soloEngineRef.current?.restartGame()}
          onSetTargeting={(modeValue) => soloEngineRef.current?.setSelectedTowerTargeting(modeValue)}
          onUpgradeTower={() => soloEngineRef.current?.upgradeSelectedTower()}
          onSellTower={() => soloEngineRef.current?.sellSelectedTower()}
          onCloseInspector={() => soloEngineRef.current?.cancelSelection()}
        />
      )}

      {mode === 'solo' &&
        (hud.phase === GamePhase.Paused ||
          hud.phase === GamePhase.Victory ||
          hud.phase === GamePhase.GameOver) && (
          <StatusModal
            hud={hud}
            onResume={() => soloEngineRef.current?.togglePause()}
            onRestart={() => soloEngineRef.current?.restartGame()}
            onContinueEndless={() => soloEngineRef.current?.continueEndless()}
            onTitle={() => soloEngineRef.current?.returnToTitle()}
            onOpenSurvey={() => openSurvey('solo')}
            onOpenAccount={() => setAccountOpen(true)}
          />
        )}

      {/* ── MULTIPLAYER MODE (1v1 Defense vs Offense) ── */}
      {mode === 'multiplayer' && (!mp.room || mp.room.phase === 'lobby' || mp.room.phase === 'countdown') && (
        <MpLobbyOverlay
          mp={mp}
          initialRoomCode={initialRoom}
          defaultPlayerName={playerProfile?.displayName ?? ''}
          defaultMapId={playerProfile?.preferredMapId ?? hud.mapId}
          onQuickMatch={(name, role, mapId) => mpEngineRef.current?.quickMatch(name, role, mapId)}
          onCreateRoom={(name, role, mapId) => mpEngineRef.current?.createRoom(name, role, mapId)}
          onJoinRoom={(code, name) => mpEngineRef.current?.joinRoom(code, name)}
          onSpectateRoom={(code, name) => mpEngineRef.current?.spectateRoom(code, name)}
          onSetMap={(mapId) => mpEngineRef.current?.setMap(mapId)}
          onRefreshRooms={() => mpEngineRef.current?.requestRoomsList()}
          onSwapRole={() => mpEngineRef.current?.swapRole()}
          onSetReady={(ready) => mpEngineRef.current?.setReady(ready)}
          onLeaveRoom={() => mpEngineRef.current?.leaveRoom()}
          onBackToTitle={() => {
            mpEngineRef.current?.leaveRoom();
            setMp(INITIAL_MP_STATE);
            setMode('solo');
          }}
        />
      )}

      {mode === 'multiplayer' && mp.room?.phase === 'playing' && (
        <MpHudOverlay
          mp={mp}
          onSelectBuildTower={(type) => mpEngineRef.current?.selectBuildTower(type)}
          onToggleBarrage={() => mpEngineRef.current?.toggleBarrageAim()}
          onSetTargeting={(modeValue) => mpEngineRef.current?.setSelectedTowerTargeting(modeValue)}
          onUpgradeTower={() => mpEngineRef.current?.upgradeSelectedTower()}
          onSellTower={() => mpEngineRef.current?.sellSelectedTower()}
          onCloseInspector={() => mpEngineRef.current?.cancelSelection()}
          onSendUnit={(type) => mpEngineRef.current?.sendUnit(type)}
          onTriggerHaste={() => mpEngineRef.current?.triggerHaste()}
          onSendEmote={(emote) => mpEngineRef.current?.sendEmote(emote)}
          onToggleMute={() => mpEngineRef.current?.toggleMute()}
          onLeave={() => mpEngineRef.current?.leaveRoom()}
        />
      )}

      {mode === 'multiplayer' && mp.room?.phase === 'ended' && (
        <MpEndModal
          mp={mp}
          onRematch={(swap) => mpEngineRef.current?.requestRematch(swap)}
          onLeave={() => mpEngineRef.current?.leaveRoom()}
          onOpenSurvey={() =>
            openSurvey(
              mp.role === 'defender' || mp.role === 'attacker' || mp.role === 'spectator'
                ? mp.role
                : 'solo',
            )
          }
        />
      )}

      <AccountModal
        open={accountOpen}
        user={authUser}
        profile={playerProfile}
        loadingProfile={loadingProfile}
        syncStatus={syncStatus}
        localBestWave={hud.bestWave}
        onClose={() => setAccountOpen(false)}
        onProfileUpdated={handleProfileUpdated}
        onProfileDeleted={handleProfileDeleted}
        onApplyPreferredMap={(mapId) => soloEngineRef.current?.setMap(mapId)}
      />

      <SurveyModal
        open={surveyOpen}
        defaultMode={surveyDefaultMode}
        onClose={() => setSurveyOpen(false)}
      />
    </main>
  );
}
