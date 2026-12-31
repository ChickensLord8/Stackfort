import { CAMPAIGN_WAVE_COUNT, computeEndlessStats } from '../shared/playerProfile';
import { GamePhase, HudSnapshot } from '../types';
import {
  BackArrowIcon,
  BrokenKeepIcon,
  CrownIcon,
  InfinityIcon,
  PauseIcon,
  PlayIcon,
  RestartIcon,
  ScrollVoteIcon,
  TrophyIcon,
} from './Icons';

interface StatusModalProps {
  hud: HudSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onContinueEndless?: () => void;
  onTitle: () => void;
  onOpenSurvey: () => void;
  onOpenAccount?: () => void;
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
  onOpenAccount,
}: StatusModalProps) {
  const isPause = hud.phase === GamePhase.Paused;
  const isVictory = hud.phase === GamePhase.Victory;
  const isEndlessDefeat = !isPause && !isVictory && hud.endlessMode;
  const endlessDepth = Math.max(0, hud.wave - CAMPAIGN_WAVE_COUNT);
  const endlessStats = computeEndlessStats(Math.max(hud.wave, hud.bestWave));
  const heading = isPause
    ? 'Paused'
    : isVictory
      ? 'Victory'
      : isEndlessDefeat
        ? 'Endless Run Ended'
        : 'Citadel Fallen';
  const subtitle = isPause
    ? hud.endlessMode
      ? `Endless Wave ${hud.wave} (+${endlessDepth}) · plan your next move.`
      : 'Plan your next move and resume when ready.'
    : isVictory
      ? 'Every campaign wave has been driven back — Endless awaits.'
      : isEndlessDefeat
        ? `Survived to Wave ${hud.wave} (+${endlessDepth} Endless).`
        : `Reached Wave ${hud.wave} of ${hud.totalWaves}.`;

  return (
    <div className="safe-hud fixed inset-0 z-30 flex items-center justify-center overflow-y-auto bg-black/62 p-4">
      <div className="panel-wood my-auto max-h-[92vh] w-full max-w-sm overflow-y-auto rounded-[14px] p-6 text-center animate-modal-in">
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full border border-[#e6b85c]/50 bg-[#18130e]">
          {isPause ? (
            <PauseIcon className="w-6 h-6 text-[#fde07a]" />
          ) : isVictory ? (
            <CrownIcon className="w-9 h-9" />
          ) : isEndlessDefeat ? (
            <TrophyIcon className="w-8 h-8" />
          ) : (
            <BrokenKeepIcon className="w-9 h-9" />
          )}
        </div>

        <h2 className="font-display text-4xl font-extrabold tracking-wide text-[#f8ecd0] leading-none">
          {heading}
        </h2>
        <p className="mt-1.5 text-sm text-[#cbbfa6] text-balance">{subtitle}</p>

        {!isPause && (hud.isNewBestWave || isEndlessDefeat) && (
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs font-bold">
            {hud.isNewBestWave && (
              <span className="inline-flex items-center gap-1 rounded-md border border-[#fde047]/65 bg-[#3d2f11] px-2 py-0.5 text-[#fde68a]">
                <CrownIcon className="h-3.5 w-3.5 shrink-0" />
                <span>New Personal Best</span>
              </span>
            )}
            {isEndlessDefeat && endlessStats.tierLabel && (
              <span className="inline-flex items-center gap-1 rounded-md border border-[#c084fc]/60 bg-[#2d1c3d] px-2 py-0.5 text-[#e9d5ff]">
                <InfinityIcon className="h-3.5 w-3.5 shrink-0 text-[#c084fc]" />
                <span>{endlessStats.tierLabel}</span>
              </span>
            )}
          </div>
        )}

        <div className="mt-5 grid grid-cols-3 gap-2 border-y divider-brass py-3.5 tabular-nums">
          <div>
            <div className="text-[11px] font-medium text-[#b8aa90]">
              {hud.endlessMode ? 'Endless' : 'Wave'}
            </div>
            <div className="font-display text-2xl font-bold text-[#f8f0dc] inline-flex items-center gap-1">
              <span>{hud.endlessMode ? `Wave ${hud.wave}` : `${hud.wave}/${hud.totalWaves}`}</span>
              {hud.endlessMode && <InfinityIcon className="h-4 w-4 text-[#c084fc]" />}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-medium text-[#b8aa90]">Defeated</div>
            <div className="font-display text-2xl font-bold text-[#fde07a]">{hud.enemiesDefeated}</div>
          </div>
          <div>
            <div className="text-[11px] font-medium text-[#b8aa90]">
              {isVictory || isEndlessDefeat ? 'Time' : isPause ? 'Path' : 'Best'}
            </div>
            <div className="font-display text-2xl font-bold text-[#f8f0dc]">
              {isVictory || isEndlessDefeat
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
                <InfinityIcon className="w-5 h-5 shrink-0 text-[#3b2404]" />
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
            <div className="mt-1 flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
              {onOpenAccount && (
                <button
                  type="button"
                  data-status-achievements="true"
                  onClick={onOpenAccount}
                  className="btn-ghost cursor-pointer flex min-h-[36px] items-center justify-center gap-1.5 px-2 py-1 text-xs font-semibold text-[#fde68a]"
                >
                  <TrophyIcon className="w-3.5 h-3.5 shrink-0" />
                  <span className="underline-offset-4 hover:underline">Achievements</span>
                </button>
              )}
              <button
                type="button"
                onClick={onOpenSurvey}
                className="btn-ghost cursor-pointer flex min-h-[36px] items-center justify-center gap-1.5 px-2 py-1 text-xs font-semibold text-[#f2dfb0]"
              >
                <ScrollVoteIcon className="w-3.5 h-3.5 shrink-0" />
                <span className="underline-offset-4 hover:underline">Vote next feature</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
