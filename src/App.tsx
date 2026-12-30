import { useEffect, useRef, useState } from 'react';
import { GameEngine } from './core/engine';
import { MpGameEngine, MpHudState } from './core/mpEngine';
import { createInitialHudSnapshot, loadBestWave } from './core/state';
import { GameRenderer } from './rendering/renderer';
import { GameMode } from './shared/mpRules';
import type { FavoriteModeId } from './shared/survey';
import { GamePhase, HudSnapshot } from './types';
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
        />
      )}

      {mode === 'solo' && hud.phase === GamePhase.Playing && (
        <HudOverlay
          hud={hud}
          onSelectBuildTower={(type) => soloEngineRef.current?.selectBuildTower(type)}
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
            onTitle={() => soloEngineRef.current?.returnToTitle()}
            onOpenSurvey={() => openSurvey('solo')}
          />
        )}

      {/* ── MULTIPLAYER MODE (1v1 Defense vs Offense) ── */}
      {mode === 'multiplayer' && (!mp.room || mp.room.phase === 'lobby' || mp.room.phase === 'countdown') && (
        <MpLobbyOverlay
          mp={mp}
          initialRoomCode={initialRoom}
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

      <SurveyModal
        open={surveyOpen}
        defaultMode={surveyDefaultMode}
        onClose={() => setSurveyOpen(false)}
      />
    </main>
  );
}
