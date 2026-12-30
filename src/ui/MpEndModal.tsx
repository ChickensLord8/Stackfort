import { MpHudState } from '../core/mpEngine';
import {
  BrokenKeepIcon,
  CheckReadyIcon,
  CrownIcon,
  LeaveDoorIcon,
  RestartIcon,
  ScrollVoteIcon,
  ShieldIcon,
  SwapSidesIcon,
  SwordFlameIcon,
} from './Icons';

interface MpEndModalProps {
  mp: MpHudState;
  onRematch: (swapSides: boolean) => void;
  onLeave: () => void;
  onOpenSurvey: () => void;
}

export function MpEndModal({ mp, onRematch, onLeave, onOpenSurvey }: MpEndModalProps) {
  if (!mp.room || mp.room.phase !== 'ended') return null;

  const isSpectator = mp.role === 'spectator';
  const won = !isSpectator && mp.room.winner === mp.role;
  const winnerLabel = mp.room.winner === 'defender' ? 'Defender' : 'Attacker';
  const reasonText =
    mp.room.winReason === 'survived'
      ? 'The castle held out for the full 4:00 siege.'
      : mp.room.winReason === 'breach'
        ? 'The war portal shattered the castle gates.'
        : 'Opponent left the battlefield.';
  const stats = mp.match?.stats;

  const myVote =
    mp.role === 'defender'
      ? mp.room.defenderRematchVote
      : mp.role === 'attacker'
        ? mp.room.attackerRematchVote
        : null;
  const oppVote =
    mp.role === 'defender'
      ? mp.room.attackerRematchVote
      : mp.role === 'attacker'
        ? mp.room.defenderRematchVote
        : null;
  const oppName =
    mp.role === 'defender'
      ? mp.room.attacker?.name || 'Opponent'
      : mp.room.defender?.name || 'Opponent';

  return (
    <div className="safe-hud fixed inset-0 z-30 flex items-center justify-center overflow-y-auto bg-[#0c1410]/70 p-4">
      <div className="panel-wood my-auto max-h-[92vh] w-full max-w-[448px] overflow-y-auto rounded-xl p-5 sm:p-6 text-center animate-modal-in">
        <div className="mx-auto mb-2.5 flex h-16 w-16 items-center justify-center rounded-full border-2 border-[#e6b85c]/65 bg-[#1b1610] shadow-inner">
          {won || (isSpectator && mp.room.winner === 'defender') ? (
            <CrownIcon className="w-10 h-10" />
          ) : mp.room.winner === 'defender' ? (
            <ShieldIcon className="w-9 h-9" />
          ) : (
            <BrokenKeepIcon className="w-10 h-10" />
          )}
        </div>

        <h2
          className={`font-display text-5xl font-extrabold tracking-wider uppercase leading-none ${
            isSpectator
              ? mp.room.winner === 'defender'
                ? 'text-[#93c5fd]'
                : 'text-[#fdba74]'
              : won
                ? 'text-[#fde047]'
                : 'text-[#f87171]'
          }`}
        >
          {isSpectator ? `${winnerLabel} Wins` : won ? 'Victory' : 'Defeat'}
        </h2>
        <p className="mt-1.5 inline-flex items-center justify-center gap-1.5 text-sm font-medium text-[#e6d7b8]">
          {mp.room.winner === 'defender' ? (
            <ShieldIcon className="w-4 h-4 shrink-0" />
          ) : (
            <SwordFlameIcon className="w-4 h-4 shrink-0" />
          )}
          <span>
            {isSpectator ? reasonText : `${winnerLabel} wins · ${reasonText}`}
          </span>
        </p>

        <div className="mt-3.5 inline-flex items-center justify-center gap-2 text-xs font-bold tracking-wide text-[#e6d7b8] tabular-nums">
          <span className="text-[#93c5fd]">
            Defender {mp.room.defenderWins}
          </span>
          <span className="text-[#b8aa90]">–</span>
          <span className="text-[#fdba74]">
            {mp.room.attackerWins} Attacker
          </span>
          <span aria-hidden="true" className="opacity-50">·</span>
          <span className="text-[#cbbfa6]">Match #{mp.room.matchNumber}</span>
        </div>

        {stats && (
          <div className="mt-3.5 grid grid-cols-3 gap-x-2 gap-y-3 border-y border-[#a68656]/30 py-4 text-center tabular-nums">
            <div>
              <div className="text-[11px] font-medium text-[#b8aa90]">Lives Left</div>
              <div className="font-display text-2xl font-bold text-[#f8f0dc]">{mp.match?.lives ?? 0}</div>
            </div>
            <div>
              <div className="text-[11px] font-medium text-[#b8aa90]">Towers</div>
              <div className="font-display text-2xl font-bold text-[#93c5fd]">{stats.towersBuilt}</div>
            </div>
            <div>
              <div className="text-[11px] font-medium text-[#b8aa90]">Units Sent</div>
              <div className="font-display text-2xl font-bold text-[#fdba74]">{stats.unitsSent}</div>
            </div>
            <div>
              <div className="text-[11px] font-medium text-[#b8aa90]">Peak Path</div>
              <div className="font-display text-xl font-bold text-[#f9e39e]">{stats.peakPathLength}</div>
            </div>
            <div>
              <div className="text-[11px] font-medium text-[#b8aa90]">Def. Gold</div>
              <div className="font-display text-xl font-bold text-[#fde07a]">{stats.totalDefenderGold}g</div>
            </div>
            <div>
              <div className="text-[11px] font-medium text-[#b8aa90]">Atk. Ess.</div>
              <div className="font-display text-xl font-bold text-[#fb923c]">{stats.totalAttackerEssence}</div>
            </div>
          </div>
        )}

        {isSpectator ? (
          <div className="mt-5">
            <p className="mb-3 text-xs font-medium text-[#cbbfa6]">
              Stay tuned for a rematch, or return to the arena browser.
            </p>
            <button
              type="button"
              onClick={onLeave}
              className="btn-slate cursor-pointer flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg py-2 font-display text-lg font-bold uppercase whitespace-nowrap"
            >
              <LeaveDoorIcon className="w-4 h-4 shrink-0" />
              <span>Leave Arena</span>
            </button>
          </div>
        ) : (
          <div className="mt-4 flex flex-col gap-2.5">
            {(myVote || oppVote) && (
              <div
                role="status"
                aria-live="polite"
                className="rounded-lg border border-[#a68656]/55 bg-[#201a13] px-3 py-2 text-xs font-semibold text-[#f5e6bf]"
              >
                {oppVote && !myVote
                  ? `${oppName} voted for ${oppVote.swapSides ? 'Swap Sides' : 'Same Sides'} rematch!`
                  : myVote
                    ? `Voted ${myVote.swapSides ? 'Swap Sides' : 'Same Sides'} · Waiting for ${oppName}…`
                    : null}
              </div>
            )}

            <button
              type="button"
              data-rematch-swap="true"
              onClick={() => onRematch(true)}
              className={`cursor-pointer flex min-h-[48px] items-center justify-center gap-2 rounded-lg py-2.5 font-display text-xl font-extrabold tracking-wider uppercase whitespace-nowrap ${
                myVote?.swapSides
                  ? 'btn-slate border-[#6ec27d] text-[#dcfce7]'
                  : oppVote?.swapSides
                    ? 'btn-brass ring-2 ring-[#fde047]'
                    : 'btn-brass'
              }`}
            >
              {myVote?.swapSides ? (
                <CheckReadyIcon className="w-5 h-5 shrink-0" />
              ) : (
                <SwapSidesIcon className="w-5 h-5 shrink-0" />
              )}
              <span>{myVote?.swapSides ? 'Voted Swap Rematch' : 'Rematch & Swap Sides'}</span>
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                data-rematch-same="true"
                onClick={() => onRematch(false)}
                className={`cursor-pointer flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg py-2 font-display text-lg font-bold uppercase whitespace-nowrap ${
                  myVote && !myVote.swapSides
                    ? 'btn-slate border-[#6ec27d] text-[#dcfce7]'
                    : oppVote && !oppVote.swapSides
                      ? 'btn-brass'
                      : 'btn-slate'
                }`}
              >
                {myVote && !myVote.swapSides ? (
                  <CheckReadyIcon className="w-4 h-4 shrink-0" />
                ) : (
                  <RestartIcon className="w-4 h-4 shrink-0" />
                )}
                <span>Same Sides</span>
              </button>
              <button
                type="button"
                onClick={onLeave}
                className="btn-slate cursor-pointer flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg py-2 font-display text-lg font-bold uppercase whitespace-nowrap"
              >
                <LeaveDoorIcon className="w-4 h-4 shrink-0" />
                <span>Leave</span>
              </button>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={onOpenSurvey}
          className="mt-3.5 cursor-pointer flex w-full min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-[#e6b85c]/45 bg-[#201911]/85 py-1.5 text-xs font-bold text-[#f7e2a8] transition-colors hover:border-[#fde047] hover:bg-[#3a2c16]"
        >
          <ScrollVoteIcon className="w-4 h-4 shrink-0" />
          <span>What should we add next? Vote</span>
        </button>
      </div>
    </div>
  );
}
