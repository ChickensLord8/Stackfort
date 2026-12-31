import { GamePhase, HudSnapshot } from '../types';
import { BackArrowIcon, BrokenKeepIcon, CrownIcon, PauseIcon, PlayIcon, RestartIcon, ScrollVoteIcon } from './Icons';

interface StatusModalProps {
  hud: HudSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onContinueEndless?: () => void;
  onTitle: () => void;
  onOpenSurvey: () => void;
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function StatusModal({
  hud,
  onResume,
  onRestart,
  onContinueEndless,
  onTitle,
  onOpenSurvey,
}: StatusModalProps) {
  const isPause = hud.phase === GamePhase.Paused;
  const isVictory = hud.phase === GamePhase.Victory;

  return (
    <div className="safe-hud fixed inset-0 z-30 flex items-center justify-center overflow-y-auto bg-black/62 p-4">
      <div className="panel-wood my-auto max-h-[92vh] w-full max-w-sm overflow-y-auto rounded-[14px] p-6 text-center animate-modal-in">
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full border border-[#e6b85c]/50 bg-[#18130e]">
          {isPause ? (
            <PauseIcon className="w-6 h-6 text-[#fde07a]" />
          ) : isVictory ? (
            <CrownIcon className="w-9 h-9" />
          ) : (
            <BrokenKeepIcon className="w-9 h-9" />
          )}
        </div>

        <h2 className="font-display text-4xl font-extrabold tracking-wide text-[#f8ecd0] leading-none">
          {isPause ? 'Paused' : isVictory ? 'Victory' : 'Citadel Fallen'}
        </h2>
        <p className="mt-1.5 text-sm text-[#cbbfa6] text-balance">
          {isPause
            ? 'Plan your next move and resume when ready.'
            : isVictory
              ? 'Every enemy wave has been driven back from the keep.'
              : `Reached Wave ${hud.wave} of ${hud.totalWaves}.`}
        </p>

        <div className="mt-5 grid grid-cols-3 gap-2 border-y divider-brass py-3.5 tabular-nums">
          <div>
            <div className="text-[11px] font-medium text-[#b8aa90]">Wave</div>
            <div className="font-display text-2xl font-bold text-[#f8f0dc]">
              {hud.endlessMode ? `${hud.wave} ∞` : `${hud.wave}/${hud.totalWaves}`}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-medium text-[#b8aa90]">Defeated</div>
            <div className="font-display text-2xl font-bold text-[#fde07a]">{hud.enemiesDefeated}</div>
          </div>
          <div>
            <div className="text-[11px] font-medium text-[#b8aa90]">
              {isVictory ? 'Time' : isPause ? 'Path' : 'Best'}
            </div>
            <div className="font-display text-2xl font-bold text-[#f8f0dc]">
              {isVictory
                ? formatDuration(hud.elapsedTime)
                : isPause
                  ? `${hud.pathLength} tiles`
                  : hud.bestWave > 0
                    ? `Wave ${hud.bestWave}`
                    : '—'}
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-2.5">
          {isPause ? (
            <button
              type="button"
              onClick={onResume}
              className="btn-brass cursor-pointer flex min-h-[48px] items-center justify-center gap-2 rounded-lg py-2.5 font-display text-xl font-extrabold tracking-wide"
            >
              <PlayIcon className="w-4 h-4 shrink-0" />
              <span>Resume</span>
            </button>
          ) : isVictory && !hud.endlessMode && onContinueEndless ? (
            <>
              <button
                type="button"
                data-endless="true"
                onClick={onContinueEndless}
                className="btn-brass cursor-pointer flex min-h-[48px] items-center justify-center gap-2 rounded-lg py-2.5 font-display text-xl font-extrabold tracking-wide"
              >
                <PlayIcon className="w-4 h-4 shrink-0" />
                <span>Continue Endless</span>
              </button>
              <button
                type="button"
                data-start="true"
                onClick={onRestart}
                className="btn-slate cursor-pointer flex min-h-[44px] items-center justify-center gap-2 rounded-lg py-2 font-display text-lg font-bold tracking-wide"
              >
                <RestartIcon className="w-4 h-4 shrink-0" />
                <span>Play Again</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              data-start="true"
              onClick={onRestart}
              className="btn-brass cursor-pointer flex min-h-[48px] items-center justify-center gap-2 rounded-lg py-2.5 font-display text-xl font-extrabold tracking-wide"
            >
              <RestartIcon className="w-4 h-4 shrink-0" />
              <span>{isVictory ? 'Play Again' : 'Try Again'}</span>
            </button>
          )}

          <div className="flex gap-2">
            {isPause && (
              <button
                type="button"
                onClick={onRestart}
                className="btn-slate cursor-pointer flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-bold"
              >
                <RestartIcon className="w-4 h-4 shrink-0" />
                <span>Restart</span>
              </button>
            )}
            <button
              type="button"
              onClick={onTitle}
              className="btn-slate cursor-pointer flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-bold"
            >
              <BackArrowIcon className="w-4 h-4 shrink-0" />
              <span>Title</span>
            </button>
          </div>

          {!isPause && (
            <button
              type="button"
              onClick={onOpenSurvey}
              className="btn-ghost mt-1 cursor-pointer flex min-h-[38px] items-center justify-center gap-1.5 py-1.5 text-xs font-semibold text-[#f2dfb0]"
            >
              <ScrollVoteIcon className="w-4 h-4 shrink-0" />
              <span className="underline-offset-4 hover:underline">Vote on what we add next</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
