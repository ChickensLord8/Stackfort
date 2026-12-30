import { useState } from 'react';
import { MpHudState } from '../core/mpEngine';
import { PlayerRole, sanitizeRoomCode } from '../shared/mpRules';
import { ShieldIcon, SwordFlameIcon } from './Icons';

interface MpLobbyOverlayProps {
  mp: MpHudState;
  initialRoomCode?: string;
  onQuickMatch: (name: string, role: PlayerRole | 'any') => void;
  onCreateRoom: (name: string, role: PlayerRole | 'any') => void;
  onJoinRoom: (code: string, name: string) => void;
  onSwapRole: () => void;
  onSetReady: (ready: boolean) => void;
  onLeaveRoom: () => void;
  onBackToTitle: () => void;
}

const NAME_STORAGE_KEY = 'stackfort_player_name_v1';

function loadSavedName(): string {
  try {
    return window.localStorage.getItem(NAME_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

function saveName(name: string): void {
  try {
    window.localStorage.setItem(NAME_STORAGE_KEY, name);
  } catch {
    // ignore storage errors
  }
}

export function MpLobbyOverlay({
  mp,
  initialRoomCode = '',
  onQuickMatch,
  onCreateRoom,
  onJoinRoom,
  onSwapRole,
  onSetReady,
  onLeaveRoom,
  onBackToTitle,
}: MpLobbyOverlayProps) {
  const [name, setName] = useState<string>(() => loadSavedName());
  const [preferredRole, setPreferredRole] = useState<PlayerRole | 'any'>('any');
  const [joinCode, setJoinCode] = useState<string>(() => sanitizeRoomCode(initialRoomCode));
  const [copied, setCopied] = useState(false);

  const effectiveName = name.trim() || 'Commander';

  const commitName = () => {
    if (name.trim()) saveName(name.trim());
  };

  const handleCopyInvite = async () => {
    if (!mp.room) return;
    const url = `${window.location.origin}${window.location.pathname}?room=${mp.room.code}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors inside restricted iframes
    }
  };

  const mySeat =
    mp.room && mp.role
      ? mp.role === 'defender'
        ? mp.room.defender
        : mp.room.attacker
      : null;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center p-4">
      <div
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          background:
            'radial-gradient(ellipse 75% 65% at 50% 45%, rgba(16, 20, 14, 0.78) 0%, rgba(12, 22, 26, 0.56) 100%)',
        }}
      />

      {!mp.room ? (
        /* ── Matchmaker / Create / Join Card ── */
        <div className="pointer-events-auto panel-wood w-full max-w-[460px] rounded-xl p-5 sm:p-6">
          <div className="flex items-center justify-between border-b border-[#9c7f52]/35 pb-3">
            <div>
              <h2 className="font-display text-3xl font-extrabold tracking-wide text-[#f8f0dc] leading-none">
                1v1 Multiplayer
              </h2>
              <p className="mt-1 text-xs text-[#cbbfa6]">
                Defender holds the keep · Attacker storms the gate
              </p>
            </div>
            <button
              type="button"
              onClick={onBackToTitle}
              className="btn-slate cursor-pointer rounded-md px-3 py-1.5 text-xs font-bold"
            >
              Back
            </button>
          </div>

          <div className="mt-4">
            <label htmlFor="mp-name" className="block text-[11px] font-semibold uppercase tracking-wider text-[#cbbfa6]">
              Your Callsign
            </label>
            <input
              id="mp-name"
              type="text"
              maxLength={18}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Commander"
              className="mt-1.5 w-full rounded-md border border-[#8a7048]/60 bg-[#17130f] px-3 py-2 text-sm font-semibold text-[#f8f0dc] placeholder-[#786b58] focus:border-[#f2c155] focus:outline-none"
            />
          </div>

          <div className="mt-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#cbbfa6]">
              Preferred Side
            </div>
            <div className="mt-1.5 grid grid-cols-3 gap-1.5">
              {(
                [
                  { value: 'any', label: 'Any Side' },
                  { value: 'defender', label: 'Defender' },
                  { value: 'attacker', label: 'Attacker' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setPreferredRole(opt.value)}
                  className={`cursor-pointer flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-bold border transition-colors ${
                    preferredRole === opt.value
                      ? opt.value === 'defender'
                        ? 'bg-[#22457a] border-[#60a5fa] text-[#e8f1ff]'
                        : opt.value === 'attacker'
                          ? 'bg-[#732d14] border-[#fb923c] text-[#fff1e8]'
                          : 'bg-[#5c4827] border-[#f2c155] text-[#fff6da]'
                      : 'bg-[#221d17] border-[#6b583d]/45 text-[#cbbfa6] hover:bg-[#2e271f]'
                  }`}
                >
                  {opt.value === 'defender' && <ShieldIcon className="w-4 h-4" />}
                  {opt.value === 'attacker' && <SwordFlameIcon className="w-4 h-4" />}
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>
          </div>

          {mp.errorMessage && (
            <div className="mt-3 rounded-md border border-[#e36860] bg-[#4f1f1d] px-3 py-2 text-xs font-semibold text-[#ffe1df]">
              {mp.errorMessage}
            </div>
          )}

          <div className="mt-5 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              data-quick-match="true"
              onClick={() => {
                commitName();
                onQuickMatch(effectiveName, preferredRole);
              }}
              className="btn-brass cursor-pointer rounded-lg py-2.5 font-display text-xl font-extrabold tracking-wide uppercase"
            >
              Quick Match
            </button>
            <button
              type="button"
              data-create-room="true"
              onClick={() => {
                commitName();
                onCreateRoom(effectiveName, preferredRole);
              }}
              className="btn-slate cursor-pointer rounded-lg py-2.5 font-display text-xl font-bold tracking-wide uppercase"
            >
              Create Room
            </button>
          </div>

          <div className="mt-4 flex items-center gap-2 border-t border-[#9c7f52]/30 pt-4">
            <input
              type="text"
              aria-label="Room code"
              maxLength={4}
              value={joinCode}
              onChange={(e) => setJoinCode(sanitizeRoomCode(e.target.value))}
              placeholder="CODE"
              className="w-28 rounded-md border border-[#8a7048]/60 bg-[#17130f] px-3 py-2 text-center font-display text-xl font-bold tracking-[0.22em] text-[#fde07a] placeholder-[#6e604b] focus:border-[#f2c155] focus:outline-none"
            />
            <button
              type="button"
              data-join-room="true"
              disabled={joinCode.length < 4}
              onClick={() => {
                commitName();
                onJoinRoom(joinCode, effectiveName);
              }}
              className="btn-slate cursor-pointer flex-1 rounded-md py-2 font-display text-lg font-bold tracking-wide uppercase disabled:cursor-not-allowed disabled:opacity-45"
            >
              Join Private Room
            </button>
          </div>
        </div>
      ) : (
        /* ── Active Waiting Room / Side Selection / Countdown ── */
        <div className="pointer-events-auto panel-wood w-full max-w-[540px] rounded-xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#9c7f52]/35 pb-3">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#cbbfa6]">
                Room Code
              </div>
              <div className="flex items-center gap-2.5">
                <span
                  data-room-code={mp.room.code}
                  className="font-display text-4xl font-extrabold tracking-[0.22em] text-[#fde07a] leading-none"
                >
                  {mp.room.code}
                </span>
                <button
                  type="button"
                  onClick={handleCopyInvite}
                  className="btn-slate cursor-pointer rounded-md px-2.5 py-1 text-[11px] font-bold"
                >
                  {copied ? 'Link Copied!' : 'Copy Invite'}
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={onLeaveRoom}
              className="btn-slate cursor-pointer rounded-md px-3 py-1.5 text-xs font-bold"
            >
              Leave
            </button>
          </div>

          {mp.room.phase === 'countdown' && (
            <div className="mt-4 rounded-lg border border-[#f2c155] bg-[#4a3714] py-2.5 text-center font-display text-3xl font-extrabold tracking-widest text-[#fff3c4]">
              SIEGE IN {Math.max(1, Math.ceil(mp.room.countdown))}…
            </div>
          )}

          {/* Side-by-side Defender vs Attacker Slots */}
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Defender Card */}
            <div
              className={`rounded-lg border-2 p-3.5 ${
                mp.role === 'defender'
                  ? 'border-[#60a5fa] bg-[#1a2c47]'
                  : 'border-[#4a5c78]/60 bg-[#172130]'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShieldIcon className="w-6 h-6" />
                  <span className="font-display text-xl font-extrabold tracking-wide text-[#dbeafe]">
                    DEFENDER
                  </span>
                </div>
                {mp.room.defender && (
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-extrabold uppercase ${
                      !mp.room.defender.connected
                        ? 'bg-[#6b4f12] text-[#fde68a]'
                        : mp.room.defender.ready
                          ? 'bg-[#266939] text-[#dcfce7]'
                          : 'bg-[#334155] text-[#cbd5e1]'
                    }`}
                  >
                    {!mp.room.defender.connected
                      ? 'Reconnecting'
                      : mp.room.defender.ready
                        ? 'Ready'
                        : 'Waiting'}
                  </span>
                )}
              </div>
              <div className="mt-2 font-display text-lg font-bold text-[#f8fafc] truncate">
                {mp.room.defender ? (
                  <>
                    {mp.room.defender.name}
                    {mp.role === 'defender' && <span className="ml-1.5 text-xs text-[#93c5fd]">(You)</span>}
                  </>
                ) : (
                  <span className="text-[#94a3b8]">Waiting for player…</span>
                )}
              </div>
              <p className="mt-1 text-[11px] text-[#bfdbfe]/85">
                Build tower mazes · Survive 4:00 · Q Arrow Rain
              </p>
            </div>

            {/* Attacker Card */}
            <div
              className={`rounded-lg border-2 p-3.5 ${
                mp.role === 'attacker'
                  ? 'border-[#fb923c] bg-[#452113]'
                  : 'border-[#734530]/60 bg-[#2e1a12]'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <SwordFlameIcon className="w-6 h-6" />
                  <span className="font-display text-xl font-extrabold tracking-wide text-[#ffedd5]">
                    ATTACKER
                  </span>
                </div>
                {mp.room.attacker && (
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-extrabold uppercase ${
                      !mp.room.attacker.connected
                        ? 'bg-[#6b4f12] text-[#fde68a]'
                        : mp.room.attacker.ready
                          ? 'bg-[#266939] text-[#dcfce7]'
                          : 'bg-[#4f3429] text-[#fed7aa]'
                    }`}
                  >
                    {!mp.room.attacker.connected
                      ? 'Reconnecting'
                      : mp.room.attacker.ready
                        ? 'Ready'
                        : 'Waiting'}
                  </span>
                )}
              </div>
              <div className="mt-2 font-display text-lg font-bold text-[#fff7ed] truncate">
                {mp.room.attacker ? (
                  <>
                    {mp.room.attacker.name}
                    {mp.role === 'attacker' && <span className="ml-1.5 text-xs text-[#fdba74]">(You)</span>}
                  </>
                ) : (
                  <span className="text-[#cbd5e1]/65">Waiting for player…</span>
                )}
              </div>
              <p className="mt-1 text-[11px] text-[#fed7aa]/85">
                Send units to grow income · Q Warhorn Haste
              </p>
            </div>
          </div>

          <div className="mt-5 flex items-center gap-2.5">
            <button
              type="button"
              data-swap-side="true"
              onClick={onSwapRole}
              disabled={mp.room.phase === 'countdown'}
              className="btn-slate cursor-pointer rounded-lg px-4 py-2.5 font-display text-lg font-bold tracking-wide uppercase disabled:opacity-45"
            >
              Swap Side
            </button>
            <button
              type="button"
              data-ready="true"
              onClick={() => onSetReady(!mySeat?.ready)}
              className={`cursor-pointer flex-1 rounded-lg py-2.5 font-display text-2xl font-extrabold tracking-wider uppercase ${
                mySeat?.ready ? 'btn-slate border-[#6ec27d] text-[#dcfce7]' : 'btn-brass'
              }`}
            >
              {mySeat?.ready ? 'Cancel Ready' : 'Ready for Siege'}
            </button>
          </div>
          {!mp.room.defender || !mp.room.attacker ? (
            <p className="mt-2.5 text-center text-[11px] text-[#cbbfa6]">
              Share code <strong className="text-[#fde07a]">{mp.room.code}</strong> or open a second browser tab and click Quick Match!
            </p>
          ) : null}
        </div>
      )}
    </div>
  );
}
