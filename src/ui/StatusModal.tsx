import { GamePhase, HudSnapshot } from '../types';

interface StatusModalProps {
  hud: HudSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function StatusModal({ hud, onResume, onRestart, onTitle }: StatusModalProps) {
  const isPause = hud.phase === GamePhase.Paused;
  const isVictory = hud.phase === GamePhase.Victory;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/55 p-4">
      <div className="panel-wood w-full max-w-sm rounded-lg p-6 text-center">
        <h2 className="font-display text-4xl font-extrabold tracking-wide text-[#f8ecd0]">
          {isPause ? 'Paused' : isVictory ? 'Victory!' : 'Citadel Fallen'}
        </h2>
        <p className="mt-1 text-sm text-[#cbbfa6]">
          {isPause
            ? 'Plan your next maze segment and resume.'
            : isVictory
              ? 'All enemy waves have been repelled from the valley.'
              : `Reached Wave ${hud.wave} of ${hud.totalWaves}.`}
        </p>

        <div className="mt-5 grid grid-cols-3 gap-2 border-y border-[#856c48]/35 py-3.5 tabular-nums">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-[#b8aa90]">Wave</div>
            <div className="font-display text-2xl font-bold text-[#f8f0dc]">
              {hud.wave}/{hud.totalWaves}
            </div>
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-wider text-[#b8aa90]">Defeated</div>
            <div className="font-display text-2xl font-bold text-[#fde07a]">{hud.enemiesDefeated}</div>
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-wider text-[#b8aa90]">
              {isVictory ? 'Time' : 'Best'}
            </div>
            <div className="font-display text-2xl font-bold text-[#f8f0dc]">
              {isVictory ? formatDuration(hud.elapsedTime) : `W${hud.bestWave}`}
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-2.5">
          {isPause ? (
            <button
              type="button"
              onClick={onResume}
              className="btn-brass cursor-pointer rounded-md py-2.5 font-display text-xl font-extrabold tracking-wide"
            >
              Resume
            </button>
          ) : (
            <button
              type="button"
              data-start="true"
              onClick={onRestart}
              className="btn-brass cursor-pointer rounded-md py-2.5 font-display text-xl font-extrabold tracking-wide"
            >
              {isVictory ? 'Play Again' : 'Try Again'}
            </button>
          )}

          <div className="flex gap-2">
            {isPause && (
              <button
                type="button"
                onClick={onRestart}
                className="btn-slate cursor-pointer flex-1 rounded-md py-2 text-sm font-bold"
              >
                Restart
              </button>
            )}
            <button
              type="button"
              onClick={onTitle}
              className="btn-slate cursor-pointer flex-1 rounded-md py-2 text-sm font-bold"
            >
              Title
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
