import { useEffect, useState } from 'react';
import { MpHudState } from '../core/mpEngine';
import {
  ARENA_MAP_ORDER,
  ARENA_MAPS,
  MapId,
  PlayerRole,
  sanitizeRoomCode,
} from '../shared/mpRules';
import {
  BackArrowIcon,
  CheckReadyIcon,
  CopyLinkIcon,
  EyeIcon,
  LeaveDoorIcon,
  RefreshIcon,
  ShieldIcon,
  SwapSidesIcon,
  SwordFlameIcon,
  UsersIcon,
} from './Icons';

interface MpLobbyOverlayProps {
  mp: MpHudState;
  initialRoomCode?: string;
  defaultPlayerName?: string;
  defaultMapId?: MapId;
  onQuickMatch: (name: string, role: PlayerRole | 'any', mapId: MapId) => void;
  onCreateRoom: (name: string, role: PlayerRole | 'any', mapId: MapId) => void;
  onJoinRoom: (code: string, name: string) => void;
  onSpectateRoom: (code: string, name: string) => void;
  onSetMap: (mapId: MapId) => void;
  onRefreshRooms: () => void;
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
  defaultPlayerName = '',
  defaultMapId = 'valley',
  onQuickMatch,
  onCreateRoom,
  onJoinRoom,
  onSpectateRoom,
  onSetMap,
  onRefreshRooms,
  onSwapRole,
  onSetReady,
  onLeaveRoom,
  onBackToTitle,
}: MpLobbyOverlayProps) {
  const [name, setName] = useState<string>(() => loadSavedName() || defaultPlayerName);
  const [preferredRole, setPreferredRole] = useState<PlayerRole | 'any'>('any');
  const [selectedMap, setSelectedMap] = useState<MapId>(defaultMapId);
  const [joinCode, setJoinCode] = useState<string>(() => sanitizeRoomCode(initialRoomCode));
  const [copied, setCopied] = useState(false);
  const [showInviteFallback, setShowInviteFallback] = useState(false);

  useEffect(() => {
    if (!name.trim() && defaultPlayerName.trim()) {
      setName(defaultPlayerName.trim());
    }
  }, [defaultPlayerName, name]);

  useEffect(() => {
    if (mp.room) return;
    onRefreshRooms();
    const timer = window.setInterval(() => {
      onRefreshRooms();
    }, 5000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Boolean(mp.room)]);

  const effectiveName = name.trim() || 'Commander';
  const inviteUrl = mp.room
    ? `${window.location.origin}${window.location.pathname}?room=${mp.room.code}`
    : '';

  const commitName = () => {
    if (name.trim()) saveName(name.trim());
  };

  const handleCopyInvite = async () => {
    if (!mp.room) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setShowInviteFallback(false);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in restricted iframe — expose selectable URL input
      setShowInviteFallback(true);
    }
  };

  const handleJoinSubmit = () => {
    if (joinCode.length < 4) return;
    commitName();
    onJoinRoom(joinCode, effectiveName);
  };

  const mySeat =
    mp.room && (mp.role === 'defender' || mp.role === 'attacker')
      ? mp.role === 'defender'
        ? mp.room.defender
        : mp.room.attacker
      : null;

  return (
    <div className="pointer-events-none safe-hud fixed inset-0 z-20 flex items-center justify-center overflow-y-auto p-4">
      <div
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          background:
            'radial-gradient(ellipse 75% 65% at 50% 45%, rgba(15, 20, 14, 0.8) 0%, rgba(11, 22, 26, 0.56) 100%)',
        }}
      />

      {!mp.room ? (
        /* ── Matchmaker / Create / Join Card ── */
        <div className="pointer-events-auto panel-wood my-auto max-h-[92vh] w-full max-w-[468px] overflow-y-auto rounded-xl p-5 sm:p-6 animate-modal-in">
          <div className="flex items-start justify-between gap-3 border-b border-[#a68656]/30 pb-3.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <UsersIcon className="w-7 h-7 shrink-0" />
              <div className="min-w-0">
                <h2 className="font-display text-3xl font-extrabold tracking-wide text-[#f8f0dc] leading-none">
                  1v1 Multiplayer
                </h2>
                <p className="mt-1 text-xs text-[#cbbfa6]">
                  Defender holds the keep · Attacker storms the gate
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onBackToTitle}
              className="btn-slate cursor-pointer flex min-h-[40px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold shrink-0 whitespace-nowrap"
            >
              <BackArrowIcon className="w-3.5 h-3.5 shrink-0" />
              <span>Back</span>
            </button>
          </div>

          <div className="mt-4">
            <label htmlFor="mp-name" className="block text-xs font-medium text-[#cbbfa6]">
              Callsign
            </label>
            <input
              id="mp-name"
              type="text"
              maxLength={18}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Commander"
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#8a7048]/60 bg-[#17130f] px-3.5 py-2 text-sm font-semibold text-[#f8f0dc] placeholder-[#786b58] focus:border-[#f2c155] focus:outline-none"
            />
          </div>

          <div className="mt-4">
            <div className="text-xs font-medium text-[#cbbfa6]">Preferred Side</div>
            <div className="mt-1.5 grid grid-cols-3 gap-1.5">
              {(
                [
                  { value: 'any', label: 'Any' },
                  { value: 'defender', label: 'Defender' },
                  { value: 'attacker', label: 'Attacker' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setPreferredRole(opt.value)}
                  className={`cursor-pointer flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold border transition-colors whitespace-nowrap ${
                    preferredRole === opt.value
                      ? opt.value === 'defender'
                        ? 'bg-[#22457a] border-[#60a5fa] text-[#e8f1ff]'
                        : opt.value === 'attacker'
                          ? 'bg-[#732d14] border-[#fb923c] text-[#fff1e8]'
                          : 'bg-[#5c4827] border-[#f2c155] text-[#fff6da]'
                      : 'bg-[#221d17] border-[#6b583d]/45 text-[#cbbfa6] hover:bg-[#2e271f]'
                  }`}
                >
                  {opt.value === 'defender' && <ShieldIcon className="w-4 h-4 shrink-0" />}
                  {opt.value === 'attacker' && <SwordFlameIcon className="w-4 h-4 shrink-0" />}
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="mt-3.5">
            <div className="text-xs font-medium text-[#cbbfa6]">Arena Map</div>
            <div className="mt-1.5 grid grid-cols-3 gap-1.5">
              {ARENA_MAP_ORDER.map((id) => {
                const def = ARENA_MAPS[id];
                const active = selectedMap === id;
                return (
                  <button
                    key={id}
                    type="button"
                    data-mp-map={id}
                    onClick={() => setSelectedMap(id)}
                    className={`cursor-pointer flex min-h-[40px] flex-col items-center justify-center rounded-lg px-1.5 py-1.5 text-center border transition-colors ${
                      active
                        ? 'bg-[#4f3d20] border-[#f2c155] text-[#fff6da]'
                        : 'bg-[#221d17] border-[#6b583d]/45 text-[#cbbfa6] hover:bg-[#2e271f]'
                    }`}
                  >
                    <span className="text-xs font-bold leading-tight whitespace-nowrap">
                      {def.shortName}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {mp.errorMessage && (
            <div
              role="alert"
              className="mt-3.5 rounded-lg border border-[#e36860] bg-[#4f1f1d] px-3.5 py-2.5 text-xs font-semibold text-[#ffe1df]"
            >
              {mp.errorMessage}
            </div>
          )}

          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              data-quick-match="true"
              onClick={() => {
                commitName();
                onQuickMatch(effectiveName, preferredRole, selectedMap);
              }}
              className="btn-brass cursor-pointer flex min-h-[48px] items-center justify-center gap-2 rounded-lg py-2.5 font-display text-xl font-extrabold tracking-wide uppercase whitespace-nowrap"
            >
              <SwordFlameIcon className="w-5 h-5 shrink-0" />
              <span>Quick Match</span>
            </button>
            <button
              type="button"
              data-create-room="true"
              onClick={() => {
                commitName();
                onCreateRoom(effectiveName, preferredRole, selectedMap);
              }}
              className="btn-slate cursor-pointer flex min-h-[48px] items-center justify-center gap-2 rounded-lg py-2.5 font-display text-xl font-bold tracking-wide uppercase whitespace-nowrap"
            >
              <ShieldIcon className="w-5 h-5 shrink-0" />
              <span>Create Room</span>
            </button>
          </div>

          <div className="mt-4 flex items-stretch gap-2 border-t border-[#a68656]/25 pt-4">
            <input
              type="text"
              aria-label="Room code"
              maxLength={4}
              value={joinCode}
              onChange={(e) => setJoinCode(sanitizeRoomCode(e.target.value))}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleJoinSubmit();
              }}
              placeholder="CODE"
              className="min-h-[44px] w-24 sm:w-28 rounded-lg border border-[#8a7048]/60 bg-[#17130f] px-3 py-2 text-center font-display text-xl font-bold tracking-[0.22em] text-[#fde07a] placeholder-[#6e604b] focus:border-[#f2c155] focus:outline-none uppercase"
            />
            <button
              type="button"
              data-join-room="true"
              disabled={joinCode.length < 4}
              onClick={handleJoinSubmit}
              className="btn-slate cursor-pointer min-h-[44px] flex-1 rounded-lg px-4 py-2 font-display text-lg font-bold tracking-wide uppercase disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap"
            >
              Join Room
            </button>
          </div>

          {/* Live Arenas & Open Rooms Browser */}
          <div className="mt-4 border-t border-[#a68656]/25 pt-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#e6d7b8]">
                <span>Live Arenas</span>
                <span className="text-[11px] font-normal text-[#b8aa90] tabular-nums">
                  · {mp.openRooms.length}
                </span>
              </div>
              <button
                type="button"
                data-refresh-rooms="true"
                onClick={onRefreshRooms}
                className="cursor-pointer inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-[#cbbfa6] hover:bg-[#2f2820] hover:text-[#fde07a] transition-colors"
                aria-label="Refresh open rooms"
              >
                <RefreshIcon className="w-3.5 h-3.5 shrink-0" />
                <span>Refresh</span>
              </button>
            </div>

            {mp.openRooms.length === 0 ? (
              <p className="mt-2 text-center text-[11px] text-[#a99b82] py-2 panel-recess rounded-lg">
                No active arenas right now · Create a room or tap Quick Match
              </p>
            ) : (
              <div className="mt-2 flex max-h-[144px] flex-col gap-1.5 overflow-y-auto pr-0.5">
                {mp.openRooms.map((rm) => {
                  const isLive = rm.openRole === null;
                  const mapLabel = ARENA_MAPS[rm.mapId]?.shortName ?? rm.mapId;
                  return (
                    <button
                      key={rm.code}
                      type="button"
                      data-open-room={rm.code}
                      data-room-mode={isLive ? 'spectate' : 'join'}
                      onClick={() => {
                        commitName();
                        if (isLive) {
                          onSpectateRoom(rm.code, effectiveName);
                        } else {
                          onJoinRoom(rm.code, effectiveName);
                        }
                      }}
                      className="panel-recess cursor-pointer flex min-h-[44px] items-center justify-between gap-2 rounded-lg px-3 py-1.5 text-left transition-colors hover:border-[#f2c155]/70 hover:bg-[#2b241c]"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-display text-lg font-extrabold tracking-[0.14em] text-[#fde07a] shrink-0">
                          {rm.code}
                        </span>
                        <div className="min-w-0 leading-tight">
                          <div className="truncate text-xs font-semibold text-[#f2e8cf]">
                            {isLive && rm.playerNames.length >= 2
                              ? `${rm.playerNames[0]} vs ${rm.playerNames[1]}`
                              : rm.hostName}
                          </div>
                          <div className="flex items-center gap-1.5 text-[10px] text-[#b8aa90]">
                            <span>{mapLabel}</span>
                            {rm.spectatorCount > 0 && (
                              <span className="inline-flex items-center gap-0.5 tabular-nums text-[#7dd3fc]">
                                · {rm.spectatorCount} watching
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      {isLive ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#7dd3fc] shrink-0 whitespace-nowrap">
                          <EyeIcon className="w-3.5 h-3.5 shrink-0" />
                          <span>Watch</span>
                        </span>
                      ) : (
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-bold shrink-0 whitespace-nowrap ${
                            rm.openRole === 'defender' ? 'text-[#93c5fd]' : 'text-[#fdba74]'
                          }`}
                        >
                          {rm.openRole === 'defender' ? (
                            <ShieldIcon className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <SwordFlameIcon className="w-3.5 h-3.5 shrink-0" />
                          )}
                          <span>Join {rm.openRole === 'defender' ? 'Def' : 'Atk'}</span>
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* ── Active Waiting Room / Side Selection / Countdown ── */
        <div className="pointer-events-auto panel-wood my-auto max-h-[92vh] w-full max-w-[548px] overflow-y-auto rounded-xl p-5 sm:p-6 animate-modal-in">
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#a68656]/30 pb-3.5">
            <div>
              <div className="text-[11px] font-medium text-[#cbbfa6]">Room Code</div>
              <div className="flex flex-wrap items-center gap-2.5">
                <span
                  data-room-code={mp.room.code}
                  className="font-display text-4xl font-extrabold tracking-[0.22em] text-[#fde07a] leading-none"
                >
                  {mp.room.code}
                </span>
                <button
                  type="button"
                  onClick={handleCopyInvite}
                  className="btn-slate cursor-pointer flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap"
                >
                  <CopyLinkIcon copied={copied} className="w-4 h-4 shrink-0" />
                  <span>{copied ? 'Copied' : 'Copy Invite'}</span>
                </button>
                {(mp.room.defenderWins > 0 || mp.room.attackerWins > 0) && (
                  <span className="text-xs font-bold text-[#e6d7b8] tabular-nums">
                    Series {mp.room.defenderWins}–{mp.room.attackerWins}
                  </span>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={onLeaveRoom}
              className="btn-slate cursor-pointer flex min-h-[40px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap"
            >
              <LeaveDoorIcon className="w-4 h-4 shrink-0" />
              <span>Leave</span>
            </button>
          </div>

          {showInviteFallback && (
            <div className="mt-3">
              <label className="block text-[11px] font-medium text-[#cbbfa6] mb-1">
                Copy this link to invite a friend
              </label>
              <input
                type="text"
                readOnly
                value={inviteUrl}
                onFocus={(e) => e.currentTarget.select()}
                className="w-full rounded-lg border border-[#a68656]/50 bg-[#17130f] px-3 py-2 text-xs text-[#fde07a]"
              />
            </div>
          )}

          {mp.room.phase === 'countdown' && (
            <div className="mt-4 rounded-lg border border-[#f2c155] bg-[#4a3714] py-2.5 text-center font-display text-3xl font-extrabold tracking-widest text-[#fff3c4] tabular-nums">
              Starting in {Math.max(1, Math.ceil(mp.room.countdown))}…
            </div>
          )}

          {/* Synchronized Lobby Map Selector */}
          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-b border-[#a68656]/25 pb-3">
            <span className="text-xs font-semibold text-[#e6d7b8]">
              Arena · <span className="text-[#fde07a]">{ARENA_MAPS[mp.room.mapId]?.name ?? mp.room.mapId}</span>
            </span>
            <div className="flex items-center gap-1">
              {ARENA_MAP_ORDER.map((id) => {
                const active = mp.room?.mapId === id;
                const locked = mp.room?.phase !== 'lobby' || mp.role === 'spectator';
                return (
                  <button
                    key={id}
                    type="button"
                    data-lobby-map={id}
                    disabled={locked}
                    onClick={() => onSetMap(id)}
                    className={`cursor-pointer min-h-[32px] rounded-md px-2.5 py-1 text-[11px] font-bold border transition-colors disabled:cursor-not-allowed disabled:opacity-55 whitespace-nowrap ${
                      active
                        ? 'bg-[#4f3d20] border-[#f2c155] text-[#fff6da]'
                        : 'bg-[#221d17] border-[#6b583d]/45 text-[#cbbfa6] hover:bg-[#2e271f]'
                    }`}
                  >
                    {ARENA_MAPS[id].shortName}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Side-by-side Defender vs Attacker Slots */}
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Defender Card */}
            <div
              className={`rounded-lg border-2 p-3.5 transition-colors ${
                mp.role === 'defender'
                  ? 'border-[#60a5fa] bg-[#1a2c47]'
                  : 'border-[#4a5c78]/55 bg-[#172130]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldIcon className="w-6 h-6 shrink-0" />
                  <span className="font-display text-xl font-extrabold tracking-wide text-[#dbeafe]">
                    Defender
                  </span>
                </div>
                {mp.room.defender && (
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-bold ${
                      !mp.room.defender.connected
                        ? 'text-[#fde68a]'
                        : mp.room.defender.ready
                          ? 'text-[#86efac]'
                          : 'text-[#cbd5e1]'
                    }`}
                  >
                    {mp.room.defender.connected && mp.room.defender.ready && (
                      <CheckReadyIcon className="w-3.5 h-3.5 shrink-0" />
                    )}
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
              <p className="mt-1 text-xs text-[#bfdbfe]/85">
                Build tower mazes · Hold 4:00 · Q Rain
              </p>
            </div>

            {/* Attacker Card */}
            <div
              className={`rounded-lg border-2 p-3.5 transition-colors ${
                mp.role === 'attacker'
                  ? 'border-[#fb923c] bg-[#452113]'
                  : 'border-[#734530]/55 bg-[#2e1a12]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <SwordFlameIcon className="w-6 h-6 shrink-0" />
                  <span className="font-display text-xl font-extrabold tracking-wide text-[#ffedd5]">
                    Attacker
                  </span>
                </div>
                {mp.room.attacker && (
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-bold ${
                      !mp.room.attacker.connected
                        ? 'text-[#fde68a]'
                        : mp.room.attacker.ready
                          ? 'text-[#86efac]'
                          : 'text-[#fed7aa]'
                    }`}
                  >
                    {mp.room.attacker.connected && mp.room.attacker.ready && (
                      <CheckReadyIcon className="w-3.5 h-3.5 shrink-0" />
                    )}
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
              <p className="mt-1 text-xs text-[#fed7aa]/85">
                Send waves for income · Q Haste
              </p>
            </div>
          </div>

          {mp.role !== 'spectator' ? (
            <div className="mt-5 flex flex-col sm:flex-row items-stretch gap-2.5">
              <button
                type="button"
                data-swap-side="true"
                onClick={onSwapRole}
                disabled={mp.room.phase === 'countdown'}
                className="btn-slate cursor-pointer flex min-h-[48px] items-center justify-center gap-2 rounded-lg px-4 py-2.5 font-display text-lg font-bold tracking-wide uppercase disabled:opacity-45 whitespace-nowrap"
              >
                <SwapSidesIcon className="w-4 h-4 shrink-0" />
                <span>Swap Side</span>
              </button>
              <button
                type="button"
                data-ready="true"
                onClick={() => onSetReady(!mySeat?.ready)}
                className={`cursor-pointer flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-lg py-2.5 font-display text-2xl font-extrabold tracking-wider uppercase whitespace-nowrap ${
                  mySeat?.ready ? 'btn-slate border-[#6ec27d] text-[#dcfce7]' : 'btn-brass'
                }`}
              >
                {mySeat?.ready && <CheckReadyIcon className="w-5 h-5 shrink-0" />}
                <span>{mySeat?.ready ? 'Cancel Ready' : 'Ready'}</span>
              </button>
            </div>
          ) : (
            <p className="mt-4 text-center text-xs font-semibold text-[#7dd3fc]">
              Spectating lobby · The match will broadcast live once both players ready up
            </p>
          )}
          {!mp.room.defender || !mp.room.attacker ? (
            <p className="mt-3 text-center text-xs text-[#cbbfa6]">
              Share code <strong className="text-[#fde07a]">{mp.room.code}</strong> or open another tab and select Quick Match.
            </p>
          ) : null}
        </div>
      )}
    </div>
  );
}
