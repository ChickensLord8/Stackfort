import { MpHudState } from '../core/mpEngine';
import { ShieldIcon, SwordFlameIcon } from './Icons';

interface MpEndModalProps {
  mp: MpHudState;
  onRematch: (swapSides: boolean) => void;
  onLeave: () => void;
}

export function MpEndModal({ mp, onRematch, onLeave }: MpEndModalProps) {
  if (!mp.room || mp.room.phase !== 'ended') return null;

  const won = mp.room.winner === mp.role;
  const winnerLabel = mp.room.winner === 'defender' ? 'Defender' : 'Attacker';
  const reasonText =
    mp.room.winReason === 'survived'
      ? 'The castle held out for the full 4:00 siege!'
      : mp.room.winReason === 'breach'
        ? 'The war portal shattered the castle gates!'
        : 'Opponent left the battlefield.';
  const stats = mp.match?.stats;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0d1410]/65 p-4">
      <div className="panel-wood w-full max-w-[440px] rounded-xl p-6 text-center">
        <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#e6b85c]/60 bg-[#1e1913]">
          {mp.room.winner === 'defender' ? (
            <ShieldIcon className="w-8 h-8" />
          ) : (
            <SwordFlameIcon className="w-8 h-8" />
          )}
        </div>

        <h2
          className={`font-display text-5xl font-extrabold tracking-wider uppercase leading-none ${
            won ? 'text-[#fde047]' : 'text-[#f87171]'
          }`}
        >
          {won ? 'Victory!' : 'Defeat'}
        </h2>
        <p className="mt-1 text-sm font-bold text-[#e6d7b8]">
          {winnerLabel} Wins — {reasonText}
        </p>

        {stats && (
          <div className="mt-5 grid grid-cols-3 gap-2 rounded-lg border border-[#9c7f52]/35 bg-[#17130f] p-3 text-center tabular-nums">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-[#b8aa90]">Lives Left</div>
              <div className="font-display text-2xl font-bold text-[#f8f0dc]">{mp.match?.lives ?? 0}</div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-[#b8aa90]">Towers</div>
              <div className="font-display text-2xl font-bold text-[#93c5fd]">{stats.towersBuilt}</div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-[#b8aa90]">Units Sent</div>
              <div className="font-display text-2xl font-bold text-[#fdba74]">{stats.unitsSent}</div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-[#b8aa90]">Peak Path</div>
              <div className="font-display text-xl font-bold text-[#f9e39e]">{stats.peakPathLength}</div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-[#b8aa90]">Def. Gold</div>
              <div className="font-display text-xl font-bold text-[#fde07a]">{stats.totalDefenderGold}g</div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-[#b8aa90]">Atk. Ess.</div>
              <div className="font-display text-xl font-bold text-[#fb923c]">{stats.totalAttackerEssence}</div>
            </div>
          </div>
        )}

        <div className="mt-5 flex flex-col gap-2">
          <button
            type="button"
            data-rematch-swap="true"
            onClick={() => onRematch(true)}
            className="btn-brass cursor-pointer rounded-lg py-2.5 font-display text-xl font-extrabold tracking-wider uppercase"
          >
            Rematch (Swap Sides)
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onRematch(false)}
              className="btn-slate cursor-pointer rounded-lg py-2 font-display text-lg font-bold uppercase"
            >
              Same Sides
            </button>
            <button
              type="button"
              onClick={onLeave}
              className="btn-slate cursor-pointer rounded-lg py-2 font-display text-lg font-bold uppercase"
            >
              Leave Room
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
