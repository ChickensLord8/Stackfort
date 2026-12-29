import { useEffect, useRef, useState } from 'react';
import { GameEngine } from './core/engine';
import { createInitialHudSnapshot, loadBestWave } from './core/state';
import { GamePhase, HudSnapshot } from './types';
import { HudOverlay } from './ui/HudOverlay';
import { StatusModal } from './ui/StatusModal';
import { TitleOverlay } from './ui/TitleOverlay';
import { WAVES } from './world/waves';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(() =>
    createInitialHudSnapshot(WAVES.length, loadBestWave()),
  );

  // Mount GameEngine once so React state updates never recreate the canvas or reset the simulation
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new GameEngine(canvas, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  return (
    <main className="relative h-full w-full overflow-hidden bg-[#1d4d66]">
      <canvas
        ref={canvasRef}
        data-testid="game-canvas"
        aria-label="Stackfort Maze Tower Defense game board"
        className="block h-full w-full cursor-crosshair touch-none"
      />

      {hud.phase === GamePhase.Title && (
        <TitleOverlay
          onStart={() => engineRef.current?.startGame()}
          bestWave={hud.bestWave}
        />
      )}

      {hud.phase === GamePhase.Playing && (
        <HudOverlay
          hud={hud}
          onSelectBuildTower={(type) => engineRef.current?.selectBuildTower(type)}
          onSendNextWave={() => engineRef.current?.sendNextWave()}
          onToggleAutoWave={() => engineRef.current?.toggleAutoWave()}
          onToggleSpeed={() => engineRef.current?.toggleSpeed()}
          onTogglePause={() => engineRef.current?.togglePause()}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onRestart={() => engineRef.current?.restartGame()}
          onSetTargeting={(mode) => engineRef.current?.setSelectedTowerTargeting(mode)}
          onUpgradeTower={() => engineRef.current?.upgradeSelectedTower()}
          onSellTower={() => engineRef.current?.sellSelectedTower()}
          onCloseInspector={() => engineRef.current?.cancelSelection()}
        />
      )}

      {(hud.phase === GamePhase.Paused ||
        hud.phase === GamePhase.Victory ||
        hud.phase === GamePhase.GameOver) && (
        <StatusModal
          hud={hud}
          onResume={() => engineRef.current?.togglePause()}
          onRestart={() => engineRef.current?.restartGame()}
          onTitle={() => engineRef.current?.returnToTitle()}
        />
      )}
    </main>
  );
}
