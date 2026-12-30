import { useState } from 'react';
import { TOWER_DEFS, TOWER_ORDER } from '../entities/towers';
import { MpHudState } from '../core/mpEngine';
import {
  ARENA_MAPS,
  getSiegePhaseSegments,
  MP_BARRAGE_COOLDOWN,
  MP_BARRAGE_COST,
  MP_EMOTE_ORDER,
  MP_EMOTES,
  MP_HASTE_COOLDOWN,
  MP_HASTE_COST,
  MP_UNIT_CARDS,
  MP_UNIT_ORDER,
  MpEmoteId,
} from '../shared/mpRules';
import { EnemyType, TargetingMode, TowerType } from '../types';
import {
  BarrageIcon,
  ClockIcon,
  CloseIcon,
  CoinIcon,
  EmoteIcon,
  EnemyUnitIcon,
  EssenceIcon,
  EyeIcon,
  HeartIcon,
  LeaveDoorIcon,
  RouteIcon,
  SellIcon,
  ShieldIcon,
  SoundIcon,
  SwordFlameIcon,
  TargetModeIcon,
  TowerIcon,
  UnitsIcon,
  UpgradeIcon,
  WaveHornIcon,
} from './Icons';

interface MpHudOverlayProps {
  mp: MpHudState;
  onSelectBuildTower: (type: TowerType) => void;
  onToggleBarrage: () => void;
  onSetTargeting: (mode: TargetingMode) => void;
  onUpgradeTower: () => void;
  onSellTower: () => void;
  onCloseInspector: () => void;
  onSendUnit: (type: EnemyType) => void;
  onTriggerHaste: () => void;
  onSendEmote: (emote: MpEmoteId) => void;
  onToggleMute: () => void;
  onLeave: () => void;
}

const TARGETING_OPTIONS: Array<{ mode: TargetingMode; label: string }> = [
  { mode: TargetingMode.First, label: 'First' },
  { mode: TargetingMode.Closest, label: 'Closest' },
  { mode: TargetingMode.Strongest, label: 'Strongest' },
];

function formatClock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

export function MpHudOverlay({
  mp,
  onSelectBuildTower,
  onToggleBarrage,
  onSetTargeting,
  onUpgradeTower,
  onSellTower,
  onCloseInspector,
  onSendUnit,
  onTriggerHaste,
  onSendEmote,
  onToggleMute,
  onLeave,
}: MpHudOverlayProps) {
  const [emoteOpen, setEmoteOpen] = useState(false);
  const m = mp.match;
  if (!m || !mp.role || !mp.room) return null;

  const isSpectator = mp.role === 'spectator';
  const isDefender = mp.role === 'defender';
  const oppSeat = isDefender ? mp.room.attacker : mp.room.defender;
  const mapShort = ARENA_MAPS[mp.room.mapId]?.shortName ?? mp.room.mapId;
  const st = mp.selectedTower;
  const livesLow = m.lives <= 5;
  const timeLow = m.timeRemaining <= 30;
  const barrageCdPct = m.barrageCooldown > 0 ? Math.min(100, (m.barrageCooldown / MP_BARRAGE_COOLDOWN) * 100) : 0;
  const hasteCdPct = m.hasteCooldown > 0 ? Math.min(100, (m.hasteCooldown / MP_HASTE_COOLDOWN) * 100) : 0;
  const siegeSegments = getSiegePhaseSegments(m.elapsed);
  const rttColor =
    mp.rttMs === null
      ? 'text-[#cbbfa6]'
      : mp.rttMs < 80
        ? 'text-[#86efac]'
        : mp.rttMs < 160
          ? 'text-[#fde68a]'
          : 'text-[#f87171]';

  return (
    <div className="pointer-events-none safe-hud fixed inset-0 z-10 flex flex-col justify-between">
      {/* ── Top Shared Battle Status Bar ── */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
        <div className="pointer-events-auto panel-wood flex items-center gap-2 sm:gap-3.5 rounded-lg px-2.5 sm:px-3.5 py-1.5">
          {/* Player Role Indicator */}
          <div
            className={`flex items-center gap-1 text-xs font-extrabold tracking-wide whitespace-nowrap ${
              isSpectator
                ? 'text-[#7dd3fc]'
                : isDefender
                  ? 'text-[#93c5fd]'
                  : 'text-[#fdba74]'
            }`}
          >
            {isSpectator ? (
              <EyeIcon className="w-[18px] h-[18px] shrink-0" />
            ) : isDefender ? (
              <ShieldIcon className="w-[18px] h-[18px] shrink-0" />
            ) : (
              <SwordFlameIcon className="w-[18px] h-[18px] shrink-0" />
            )}
            <span className="hidden sm:inline">
              {isSpectator ? 'Live' : isDefender ? 'Defender' : 'Attacker'}
            </span>
          </div>

          <div className="h-5 w-px bg-[#a68656]/30" aria-hidden="true" />

          {/* Castle Lives */}
          <div className="flex items-center gap-1" aria-label={`Castle lives ${m.lives} of ${m.maxLives}`}>
            <HeartIcon className="w-[18px] h-[18px] shrink-0" />
            <span
              className={`font-display text-lg sm:text-xl font-bold tabular-nums leading-none whitespace-nowrap ${
                livesLow ? 'text-[#f87171]' : 'text-[#f8f0dc]'
              }`}
            >
              {m.lives}/{m.maxLives}
            </span>
          </div>

          <div className="h-5 w-px bg-[#a68656]/30" aria-hidden="true" />

          {/* Siege Timer + Phase */}
          <div className="flex items-center gap-1.5" aria-label={`Time remaining ${formatClock(m.timeRemaining)}`}>
            <ClockIcon className="w-[17px] h-[17px] shrink-0" />
            <span
              className={`font-display text-lg sm:text-xl font-extrabold tabular-nums leading-none whitespace-nowrap ${
                timeLow ? 'text-[#fde047]' : 'text-[#f8f0dc]'
              }`}
            >
              {formatClock(m.timeRemaining)}
            </span>
            <span
              className={`hidden md:inline text-xs font-semibold whitespace-nowrap ${
                m.siegePhase >= 4
                  ? 'text-[#fca5a5]'
                  : m.siegePhase >= 3
                    ? 'text-[#fdba74]'
                    : 'text-[#cbbfa6]'
              }`}
            >
              · P{m.siegePhase} {m.siegeLabel}
            </span>
          </div>

          <div className="hidden sm:block h-5 w-px bg-[#a68656]/30" aria-hidden="true" />

          <div className="hidden sm:flex items-center gap-1.5" aria-label={`Path length ${m.pathLength}`}>
            <RouteIcon className="w-[18px] h-[18px] shrink-0" />
            <span className="font-display text-xl font-bold tabular-nums leading-none text-[#f9e39e]">
              {m.pathLength}
            </span>
          </div>
          <span className="hidden lg:inline text-[11px] font-semibold text-[#cbbfa6] whitespace-nowrap">
            · {mapShort}
          </span>
        </div>

        {/* Right: Active Units, Opponent Connection & Controls */}
        <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5">
          <div className="panel-wood flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold tabular-nums">
            <UnitsIcon className="w-4 h-4 shrink-0" />
            <span className="font-display text-lg font-bold text-[#f8f0dc] leading-none">
              {m.activeEnemies}
            </span>
          </div>

          {mp.room.spectatorCount > 0 && (
            <div
              className="panel-wood flex min-h-[36px] items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold text-[#7dd3fc] tabular-nums"
              title={`${mp.room.spectatorCount} watching live`}
            >
              <EyeIcon className="w-4 h-4 shrink-0" />
              <span className="font-display text-base font-bold leading-none">
                {mp.room.spectatorCount}
              </span>
            </div>
          )}

          {/* Live WebSocket connection indicator & RTT latency */}
          <div
            className="panel-wood flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold tabular-nums"
            title={
              isSpectator
                ? `Watching ${mp.room.code}${mp.rttMs !== null ? ` (${mp.rttMs}ms)` : ''}`
                : oppSeat?.connected
                  ? `${oppSeat.name} connected${mp.rttMs !== null ? ` (${mp.rttMs}ms ping)` : ''}`
                  : 'Reconnecting'
            }
          >
            <span
              className={`h-2 w-2 rounded-full shrink-0 ${
                isSpectator
                  ? 'bg-[#38bdf8]'
                  : oppSeat?.connected
                    ? 'bg-[#4ade80]'
                    : 'bg-[#facc15]'
              }`}
            />
            <span className="hidden sm:inline max-w-[88px] truncate text-[#f8f0dc]">
              {isSpectator ? mp.room.code : oppSeat?.connected ? oppSeat.name : 'Reconnecting'}
            </span>
            {mp.rttMs !== null && (
              <span className={`hidden md:inline text-[10px] font-bold ${rttColor}`}>
                {mp.rttMs}ms
              </span>
            )}
          </div>

          {/* Quick Emote Picker Toggle (players only) */}
          {!isSpectator && (
            <div className="relative">
              <button
                type="button"
                tabIndex={-1}
                aria-label="Send quick emote"
                aria-expanded={emoteOpen}
                onClick={(e) => {
                  e.currentTarget.blur();
                  setEmoteOpen((prev) => !prev);
                }}
                className={`cursor-pointer flex h-[36px] w-[36px] items-center justify-center rounded-lg shrink-0 ${
                  emoteOpen ? 'bg-[#5c4827] border-[1.5px] border-[#f2c155]' : 'btn-slate'
                }`}
                title="Quick Emotes"
              >
                <EmoteIcon className="w-[18px] h-[18px]" />
              </button>
              {emoteOpen && (
                <div className="panel-wood absolute right-0 top-[42px] z-30 flex flex-col gap-1 rounded-xl p-1.5 min-w-[132px] animate-toast-in">
                  {MP_EMOTE_ORDER.map((id) => (
                    <button
                      key={id}
                      type="button"
                      data-emote={id}
                      onClick={() => {
                        onSendEmote(id);
                        setEmoteOpen(false);
                      }}
                      className="cursor-pointer flex min-h-[34px] items-center justify-start rounded-md px-2.5 py-1 text-xs font-bold text-[#f8f0dc] hover:bg-[#4a3c2a] hover:text-[#fde07a] transition-colors whitespace-nowrap"
                    >
                      {MP_EMOTES[id].label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            tabIndex={-1}
            aria-label={mp.muted ? 'Unmute audio' : 'Mute audio'}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="btn-slate cursor-pointer flex h-[36px] w-[36px] items-center justify-center rounded-lg shrink-0"
          >
            <SoundIcon muted={mp.muted} className="w-4 h-4" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Leave match"
            onClick={(e) => {
              e.currentTarget.blur();
              onLeave();
            }}
            className="btn-slate cursor-pointer flex h-[36px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-bold shrink-0 whitespace-nowrap"
          >
            <LeaveDoorIcon className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">Leave</span>
          </button>
        </div>
      </div>

      {/* Segmented 4-Phase Siege Timeline Bar */}
      <div className="pointer-events-none mx-auto mt-1.5 flex w-full max-w-[260px] sm:max-w-[320px] items-center gap-1">
        {siegeSegments.map((seg) => (
          <div
            key={seg.phase}
            style={{ width: `${seg.widthPct}%` }}
            title={`Phase ${seg.phase}: ${seg.label}`}
            className={`relative h-1.5 overflow-hidden rounded-full border border-[#1a140d]/90 bg-[#17130d]/85 ${
              seg.active ? 'ring-1 ring-[#f2c155]/70' : ''
            }`}
          >
            <div
              className={`h-full transition-[width] duration-200 ${
                seg.phase === 4
                  ? 'bg-[#ef4444]'
                  : seg.phase === 3
                    ? 'bg-[#f97316]'
                    : seg.phase === 2
                      ? 'bg-[#eab308]'
                      : 'bg-[#60a5fa]'
              }`}
              style={{ width: `${seg.fillPct}%` }}
            />
          </div>
        ))}
      </div>

      {/* Active Warhorn Haste Surge Banner */}
      {m.hasteActiveTimer > 0 && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none mx-auto mt-1.5 animate-toast-in"
        >
          <div className="inline-flex items-center gap-1.5 rounded-md border border-[#fde047] bg-[#7c2d12]/92 px-3 py-1 text-xs font-extrabold tracking-wide text-[#fef08a] shadow-md tabular-nums">
            <WaveHornIcon className="w-4 h-4 shrink-0" />
            <span>Warhorn Haste Active · {Math.ceil(m.hasteActiveTimer)}s</span>
          </div>
        </div>
      )}

      {/* Live Battle Emote Banner */}
      {mp.activeEmote && (
        <div
          key={mp.activeEmote.id}
          role="status"
          aria-live="polite"
          className="pointer-events-none mx-auto mt-2 animate-toast-in"
        >
          <div
            className={`emote-banner inline-flex items-center gap-2 rounded-lg border-[1.5px] px-3.5 py-1.5 text-xs sm:text-sm font-bold ${
              mp.activeEmote.role === 'defender'
                ? 'border-[#60a5fa] text-[#dbeafe]'
                : 'border-[#fb923c] text-[#ffedd5]'
            }`}
          >
            {mp.activeEmote.role === 'defender' ? (
              <ShieldIcon className="w-4 h-4 shrink-0" />
            ) : (
              <SwordFlameIcon className="w-4 h-4 shrink-0" />
            )}
            <span className="opacity-80">{mp.activeEmote.name}:</span>
            <span className="text-[#fde07a]">{mp.activeEmote.label}</span>
          </div>
        </div>
      )}

      <div className="flex-1" />

      {/* Transient live toast */}
      {mp.toast && (
        <div role="status" aria-live="polite" className="mx-auto mb-1.5 pointer-events-none animate-toast-in">
          <div
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold tracking-wide shadow-lg border ${
              mp.toastTone === 'warn'
                ? 'bg-[#4f1f1d]/96 border-[#e36860] text-[#ffe1df]'
                : mp.toastTone === 'good'
                  ? 'bg-[#1d3f26]/96 border-[#5ec276] text-[#e1ffea]'
                  : 'bg-[#241f18]/96 border-[#a68656] text-[#f5e6bf]'
            }`}
          >
            {mp.toast}
          </div>
        </div>
      )}

      {/* ── Bottom Asymmetric Role Dock + Contextual Tower Inspector ── */}
      <div className="flex flex-col-reverse sm:flex-row items-center sm:items-end justify-between gap-2">
        <div className="hidden lg:block w-[256px]" />

        {isSpectator ? (
          /* ── SPECTATOR BROADCAST BAR (Read-only) ── */
          <div
            data-spectator-bar="true"
            className="pointer-events-auto panel-wood flex w-full max-w-[560px] flex-wrap sm:flex-nowrap items-center justify-between gap-2 sm:gap-4 rounded-xl px-4 py-2.5"
          >
            <div className="flex items-center gap-2 min-w-0">
              <ShieldIcon className="w-5 h-5 shrink-0" />
              <div className="min-w-0 leading-tight">
                <div className="truncate text-xs font-bold text-[#dbeafe]">
                  {mp.room.defender?.name ?? 'Defender'}
                </div>
                <div className="flex items-center gap-1 text-[11px] font-bold text-[#fde07a] tabular-nums">
                  <CoinIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>{m.defenderGold}g</span>
                  <span className="text-[#86efac] font-normal">+{m.defenderIncome.toFixed(1)}/s</span>
                </div>
              </div>
            </div>

            <div className="flex flex-col items-center leading-tight shrink-0">
              <span className="text-[10px] font-extrabold tracking-widest uppercase text-[#7dd3fc]">
                Spectating · {mapShort}
              </span>
              <span className="text-[10px] text-[#cbbfa6] tabular-nums">
                Series {mp.room.defenderWins}–{mp.room.attackerWins}
              </span>
            </div>

            <div className="flex items-center gap-2 min-w-0 text-right">
              <div className="min-w-0 leading-tight">
                <div className="truncate text-xs font-bold text-[#ffedd5]">
                  {mp.room.attacker?.name ?? 'Attacker'}
                </div>
                <div className="flex items-center justify-end gap-1 text-[11px] font-bold text-[#fdba74] tabular-nums">
                  <span className="text-[#86efac] font-normal">+{m.attackerIncome.toFixed(1)}/s</span>
                  <span>{m.attackerEssence}</span>
                  <EssenceIcon className="w-3.5 h-3.5 shrink-0" />
                </div>
              </div>
              <SwordFlameIcon className="w-5 h-5 shrink-0" />
            </div>
          </div>
        ) : isDefender ? (
          /* ── DEFENDER DOCK ── */
          <div className="pointer-events-auto panel-wood flex w-full max-w-[520px] flex-col sm:w-auto sm:max-w-none sm:flex-row items-stretch sm:items-center gap-1.5 rounded-xl p-1.5">
            {/* Compact Resource Header */}
            <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-2 sm:gap-0 px-2 sm:px-2.5 sm:pr-3 border-b sm:border-b-0 sm:border-r border-[#a68656]/30 pb-1 sm:pb-0 leading-tight shrink-0">
              <div className="flex items-center gap-1">
                <CoinIcon className="w-[18px] h-[18px] shrink-0" />
                <span className="font-display text-xl sm:text-2xl font-extrabold tabular-nums text-[#fde07a] leading-none">
                  {m.defenderGold}
                </span>
              </div>
              <div className="flex items-center sm:flex-col sm:items-end gap-1.5 sm:gap-0">
                <span className="text-[10px] font-bold text-[#86efac] tabular-nums">
                  +{m.defenderIncome.toFixed(1)}/s
                </span>
                <div className="h-1 w-12 overflow-hidden rounded-full bg-[#1a150f]">
                  <div
                    className="h-full bg-[#fde07a]/85 transition-[width] duration-150"
                    style={{ width: `${Math.round(((m.elapsed % 1) || 0) * 100)}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Balanced 4-col grid on phones, horizontal strip on desktop */}
            <div className="grid grid-cols-4 sm:flex items-stretch gap-1.5">
              {TOWER_ORDER.map((type) => {
                const def = TOWER_DEFS[type];
                const selected = mp.selectedBuildTower === type;
                const affordable = m.defenderGold >= def.cost;
                return (
                  <button
                    key={type}
                    type="button"
                    tabIndex={-1}
                    aria-pressed={selected}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onSelectBuildTower(type);
                    }}
                    className={`cursor-pointer relative flex min-h-[48px] flex-col sm:flex-row items-center justify-center sm:justify-start gap-0.5 sm:gap-2 rounded-lg px-1.5 sm:px-2.5 py-1.5 transition-all shrink-0 ${
                      selected
                        ? 'bg-gradient-to-b from-[#52432d] to-[#3a3020] border-[1.5px] border-[#f2c155] -translate-y-0.5'
                        : affordable
                          ? 'bg-[#2a231b] border border-[#7c6544]/55 hover:bg-[#383026] hover:border-[#c9a15d]'
                          : 'bg-[#221d18] border border-[#4a3f30]/45 opacity-55'
                    }`}
                  >
                    <span className="keycap hidden sm:inline absolute left-1 top-1 rounded px-1 py-px text-[9px] font-bold leading-none text-[#c7b99e]">
                      {def.hotkey}
                    </span>
                    <TowerIcon type={type} className="w-7 h-7 sm:w-9 sm:h-9 shrink-0 sm:ml-1" />
                    <div className="flex flex-col items-center sm:items-start leading-tight sm:text-left">
                      <span className="font-display text-xs sm:text-base font-bold text-[#f8f0dc] whitespace-nowrap">
                        {def.name}
                      </span>
                      <span
                        className={`font-display text-[11px] sm:text-sm font-extrabold tabular-nums ${
                          affordable ? 'text-[#fde07a]' : 'text-[#f87171]'
                        }`}
                      >
                        {def.cost}g
                      </span>
                    </div>
                  </button>
                );
              })}

              <div className="hidden sm:block h-10 w-px self-center bg-[#a68656]/30 mx-0.5" aria-hidden="true" />

              {/* Defender Q Ability: Arrow Rain */}
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleBarrage();
                }}
                className={`cursor-pointer relative overflow-hidden flex min-h-[48px] flex-col sm:flex-row items-center justify-center sm:justify-start gap-0.5 sm:gap-1.5 rounded-lg px-1.5 sm:px-2.5 py-1.5 border transition-all shrink-0 ${
                  mp.barrageAiming
                    ? 'bg-[#6e3315] border-[#fb923c] -translate-y-0.5'
                    : m.barrageCooldown <= 0 && m.defenderGold >= MP_BARRAGE_COST
                      ? 'bg-[#36281c] border-[#e69a4c] hover:bg-[#4a3624]'
                      : 'bg-[#221d18] border-[#4a3f30]/45 opacity-65'
                }`}
                title="Arrow Rain AoE strike (Q)"
              >
                {barrageCdPct > 0 && (
                  <div
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-1 bg-[#14100b]"
                    aria-hidden="true"
                  >
                    <div
                      className="h-full bg-[#fb923c]/85 transition-[width] duration-150"
                      style={{ width: `${100 - barrageCdPct}%` }}
                    />
                  </div>
                )}
                <span className="keycap hidden sm:inline absolute left-1 top-1 rounded px-1 py-px text-[9px] font-bold leading-none text-[#fde68a]">
                  Q
                </span>
                <BarrageIcon className="w-7 h-7 sm:w-8 sm:h-8 shrink-0 sm:ml-1.5" />
                <div className="flex flex-col items-center sm:items-start leading-tight sm:text-left">
                  <span className="font-display text-xs sm:text-sm font-bold text-[#ffedd5] whitespace-nowrap">
                    Rain
                  </span>
                  <span className="font-display text-[11px] sm:text-xs font-extrabold tabular-nums text-[#fde07a]">
                    {m.barrageCooldown > 0 ? `${Math.ceil(m.barrageCooldown)}s` : `${MP_BARRAGE_COST}g`}
                  </span>
                </div>
              </button>
            </div>
          </div>
        ) : (
          /* ── ATTACKER DOCK ── */
          <div className="pointer-events-auto panel-wood flex w-full max-w-[600px] flex-col sm:w-auto sm:max-w-none sm:flex-row items-stretch sm:items-center gap-1.5 rounded-xl p-1.5">
            {/* Compact Resource Header */}
            <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-2 sm:gap-0 px-2 sm:px-2.5 sm:pr-3 border-b sm:border-b-0 sm:border-r border-[#a68656]/30 pb-1 sm:pb-0 leading-tight shrink-0">
              <div className="flex items-center gap-1">
                <EssenceIcon className="w-[18px] h-[18px] shrink-0" />
                <span className="font-display text-xl sm:text-2xl font-extrabold tabular-nums text-[#fdba74] leading-none">
                  {m.attackerEssence}
                </span>
              </div>
              <div className="flex items-center sm:flex-col sm:items-end gap-1.5 sm:gap-0">
                <span className="text-[10px] font-bold text-[#86efac] tabular-nums">
                  +{m.attackerIncome.toFixed(1)}/s
                </span>
                <div className="h-1 w-12 overflow-hidden rounded-full bg-[#1a150f]">
                  <div
                    className="h-full bg-[#fdba74]/85 transition-[width] duration-150"
                    style={{ width: `${Math.round(((m.elapsed % 1) || 0) * 100)}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Balanced 5-col grid on phones, crisp row on desktop */}
            <div className="grid grid-cols-5 sm:flex items-stretch gap-1 sm:gap-1.5">
              {MP_UNIT_ORDER.map((type) => {
                const card = MP_UNIT_CARDS[type];
                const affordable = m.attackerEssence >= card.cost;
                const queuedCount = m.spawnQueueCounts[type] ?? 0;
                return (
                  <button
                    key={type}
                    type="button"
                    tabIndex={-1}
                    data-send-unit={type}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onSendUnit(type);
                    }}
                    className={`cursor-pointer relative flex min-h-[48px] flex-col sm:flex-row items-center justify-center sm:justify-start gap-0.5 sm:gap-1.5 rounded-lg px-1 sm:px-2.5 py-1.5 transition-all shrink-0 ${
                      affordable
                        ? type === EnemyType.Boss
                          ? 'bg-[#421933] border boss-ready-glow hover:bg-[#572244] active:translate-y-0.5'
                          : 'bg-[#362018] border border-[#b8673e]/70 hover:bg-[#4c2b1e] hover:border-[#fb923c] active:translate-y-0.5'
                        : 'bg-[#221a16] border border-[#4a3228]/45 opacity-55'
                    }`}
                    title={`${card.name} (${card.hotkey}) — ${card.role}`}
                  >
                    <span className="keycap hidden sm:inline absolute left-1 top-1 rounded px-1 py-px text-[9px] font-bold leading-none text-[#fed7aa]">
                      {card.hotkey}
                    </span>
                    {queuedCount > 0 && (
                      <span
                        data-queue-badge={type}
                        className="absolute -right-1 -top-1.5 z-10 min-w-[18px] rounded-full border border-[#1a120b] bg-[#fb923c] px-1 py-px text-center text-[10px] font-extrabold leading-none text-[#1c1008] tabular-nums shadow"
                      >
                        {queuedCount}
                      </span>
                    )}
                    <EnemyUnitIcon type={type} className="w-7 h-7 sm:w-9 sm:h-9 shrink-0 sm:ml-1" />
                    <div className="flex flex-col items-center sm:items-start leading-tight sm:text-left">
                      <span className="font-display text-[11px] sm:text-base font-bold text-[#fff7ed] whitespace-nowrap">
                        {type === EnemyType.Swarmer ? (
                          <>
                            <span className="sm:hidden">Swarm</span>
                            <span className="hidden sm:inline">Swarm ×2</span>
                          </>
                        ) : type === EnemyType.Boss ? (
                          'Boss'
                        ) : (
                          card.name.split(' ')[0]
                        )}
                      </span>
                      <div className="flex items-baseline gap-1 tabular-nums">
                        <span
                          className={`font-display text-[11px] sm:text-sm font-extrabold ${
                            affordable ? 'text-[#fde07a]' : 'text-[#f87171]'
                          }`}
                        >
                          {card.cost}
                        </span>
                        <span className="hidden lg:inline text-[10px] font-bold text-[#86efac]">
                          +{card.incomeGain}/s
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}

              <div className="hidden sm:block h-10 w-px self-center bg-[#a68656]/30 mx-0.5" aria-hidden="true" />

              {/* Attacker Q Ability: Warhorn Haste */}
              <button
                type="button"
                tabIndex={-1}
                data-use-haste="true"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onTriggerHaste();
                }}
                className={`cursor-pointer relative overflow-hidden flex min-h-[48px] flex-col sm:flex-row items-center justify-center sm:justify-start gap-0.5 sm:gap-1.5 rounded-lg px-1 sm:px-2.5 py-1.5 border transition-all shrink-0 ${
                  m.hasteActiveTimer > 0
                    ? 'bg-[#7c2d12] border-[#fde047]'
                    : m.hasteCooldown <= 0 && m.attackerEssence >= MP_HASTE_COST
                      ? 'bg-[#452414] border-[#fb923c] hover:bg-[#5c301a]'
                      : 'bg-[#221a16] border-[#4a3228]/45 opacity-60'
                }`}
                title="Warhorn: +48% invader speed for 4.5s (Q)"
              >
                {hasteCdPct > 0 && (
                  <div
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-1 bg-[#14100b]"
                    aria-hidden="true"
                  >
                    <div
                      className="h-full bg-[#fde047]/85 transition-[width] duration-150"
                      style={{ width: `${100 - hasteCdPct}%` }}
                    />
                  </div>
                )}
                <span className="keycap hidden sm:inline absolute left-1 top-1 rounded px-1 py-px text-[9px] font-bold leading-none text-[#fde68a]">
                  Q
                </span>
                <WaveHornIcon className="w-6 h-6 sm:w-7 sm:h-7 shrink-0 sm:ml-1.5" />
                <div className="flex flex-col items-center sm:items-start leading-tight sm:text-left">
                  <span className="font-display text-[11px] sm:text-sm font-bold text-[#ffedd5] whitespace-nowrap">
                    Haste
                  </span>
                  <span className="font-display text-[11px] sm:text-xs font-extrabold tabular-nums text-[#fde07a]">
                    {m.hasteActiveTimer > 0
                      ? `${Math.ceil(m.hasteActiveTimer)}s!`
                      : m.hasteCooldown > 0
                        ? `${Math.ceil(m.hasteCooldown)}s`
                        : `${MP_HASTE_COST}`}
                  </span>
                </div>
              </button>
            </div>
          </div>
        )}

        {/* Contextual Tower Inspector */}
        <div className="w-full sm:w-[256px] flex justify-center sm:justify-end">
          {st && (
            <div className="pointer-events-auto panel-wood w-full max-w-[360px] sm:w-[256px] rounded-xl p-3 text-xs animate-toast-in">
              <div className="flex items-center justify-between border-b border-[#a68656]/30 pb-2">
                <div className="flex items-center gap-2 min-w-0">
                  <TowerIcon type={st.type} className="w-8 h-8 shrink-0" />
                  <div className="leading-tight min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-display text-lg font-bold text-[#f8f0dc] truncate">{st.name}</span>
                      <span className="flex items-center gap-0.5 shrink-0">
                        {[1, 2, 3].map((pip) => (
                          <span
                            key={pip}
                            className={`h-2 w-2 rounded-full border border-[#1a140d] ${
                              pip <= st.tier ? 'bg-[#f5c654]' : 'bg-[#3c3328]'
                            }`}
                          />
                        ))}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#cbbfa6] tabular-nums whitespace-nowrap">
                      {mp.selectedTowerReadOnly ? 'Scout · ' : ''}
                      {st.kills} kills · {st.damageDealt} dmg
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label="Close inspector"
                  onClick={onCloseInspector}
                  className="cursor-pointer flex h-8 w-8 items-center justify-center rounded-md text-[#cbbfa6] hover:bg-[#3d342a] hover:text-white shrink-0"
                >
                  <CloseIcon className="w-4 h-4" />
                </button>
              </div>

              <div className="mt-2.5 grid grid-cols-3 gap-1.5 text-center tabular-nums">
                <div className="panel-recess rounded-md px-1 py-1.5">
                  <div className="text-[10px] font-medium text-[#b8aa90]">Dmg</div>
                  <div className="font-display text-base font-bold text-[#f8f0dc]">
                    {st.damage}
                    {!mp.selectedTowerReadOnly && st.nextTierDamage !== null && st.nextTierDamage !== st.damage && (
                      <span className="ml-0.5 text-[11px] text-[#4ade80]">→{st.nextTierDamage}</span>
                    )}
                  </div>
                </div>
                <div className="panel-recess rounded-md px-1 py-1.5">
                  <div className="text-[10px] font-medium text-[#b8aa90]">
                    {st.type === TowerType.Frost ? 'Slow' : st.type === TowerType.Mortar ? 'Splash' : 'Rate'}
                  </div>
                  <div className="font-display text-base font-bold text-[#f8f0dc] leading-tight">
                    {st.type === TowerType.Frost ? (
                      <>
                        {st.slowPercent}%
                        {!mp.selectedTowerReadOnly &&
                          st.nextTierSlowPercent !== null &&
                          st.nextTierSlowPercent !== st.slowPercent && (
                            <span className="ml-0.5 text-[11px] font-bold text-[#38bdf8]">
                              →{st.nextTierSlowPercent}%
                            </span>
                          )}
                      </>
                    ) : st.type === TowerType.Mortar ? (
                      <>
                        {st.splashRadius.toFixed(1)}
                        {!mp.selectedTowerReadOnly &&
                          st.nextTierSplash !== null &&
                          st.nextTierSplash !== st.splashRadius && (
                            <span className="ml-0.5 text-[11px] font-bold text-[#4ade80]">
                              →{st.nextTierSplash.toFixed(1)}
                            </span>
                          )}
                      </>
                    ) : (
                      <>
                        {st.fireRate.toFixed(1)}/s
                        {!mp.selectedTowerReadOnly &&
                          st.nextTierFireRate !== null &&
                          st.nextTierFireRate !== st.fireRate && (
                            <span className="ml-0.5 text-[11px] font-bold text-[#4ade80]">
                              →{st.nextTierFireRate.toFixed(1)}
                            </span>
                          )}
                      </>
                    )}
                  </div>
                </div>
                <div className="panel-recess rounded-md px-1 py-1.5">
                  <div className="text-[10px] font-medium text-[#b8aa90]">Range</div>
                  <div className="font-display text-base font-bold text-[#f8f0dc]">
                    {st.range.toFixed(1)}
                    {!mp.selectedTowerReadOnly && st.nextTierRange !== null && st.nextTierRange !== st.range && (
                      <span className="ml-0.5 text-[11px] text-[#4ade80]">→{st.nextTierRange.toFixed(1)}</span>
                    )}
                  </div>
                </div>
              </div>

              {!mp.selectedTowerReadOnly && (
                <>
                  <div className="mt-2.5 grid grid-cols-3 gap-1 rounded-lg bg-[#16120d] p-0.5 border border-[#735d3f]/30">
                    {TARGETING_OPTIONS.map((opt) => (
                      <button
                        key={opt.mode}
                        type="button"
                        tabIndex={-1}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onSetTargeting(opt.mode);
                        }}
                        className={`cursor-pointer flex min-h-[32px] items-center justify-center gap-1 rounded-md py-1 text-[11px] font-bold transition-colors whitespace-nowrap ${
                          st.targeting === opt.mode
                            ? 'bg-[#c9922b] text-[#1c150c]'
                            : 'text-[#cbbfa6] hover:bg-[#2f2820]'
                        }`}
                      >
                        <TargetModeIcon mode={opt.mode} className="w-3 h-3 shrink-0" />
                        <span>{opt.label}</span>
                      </button>
                    ))}
                  </div>

                  <div className="mt-2.5 flex items-center gap-1.5">
                    {st.tier < st.maxTier ? (
                      <button
                        type="button"
                        tabIndex={-1}
                        disabled={!st.canAffordUpgrade}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onUpgradeTower();
                        }}
                        className="btn-brass cursor-pointer flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-extrabold disabled:opacity-45 tabular-nums whitespace-nowrap"
                      >
                        <UpgradeIcon className="w-4 h-4 shrink-0" />
                        <span>Upgrade {st.upgradeCost}g</span>
                        <span className="hidden sm:inline rounded bg-[#2a1f0f]/30 px-1 text-[9px] font-bold text-[#3a260a]">
                          U
                        </span>
                      </button>
                    ) : (
                      <div className="flex min-h-[40px] flex-1 items-center justify-center rounded-lg border border-[#a68656]/40 bg-[#262018] text-xs font-bold text-[#e6c470]">
                        Max Tier
                      </div>
                    )}

                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onSellTower();
                      }}
                      className="cursor-pointer flex min-h-[40px] items-center justify-center gap-1 rounded-lg border border-[#a84b44] bg-[#4a221f] px-3 py-1.5 text-xs font-bold text-[#ffd6d2] hover:bg-[#612c27] tabular-nums whitespace-nowrap"
                    >
                      <SellIcon className="w-4 h-4 shrink-0" />
                      <span>{st.sellRefund}g</span>
                      <span className="hidden sm:inline rounded bg-[#1f0d0c]/45 px-1 text-[9px] font-bold text-[#fca5a5]">
                        X
                      </span>
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="pointer-events-none hidden md:block text-center text-[10px] font-medium tracking-wide text-[#efe4cb]/70 hud-stroke mt-1">
        {isSpectator
          ? 'Spectating Live · Click any tower to inspect its stats & range'
          : isDefender
            ? '1–3 Towers · Q Arrow Rain · U/X Upgrade/Sell · Shift+Click Ping'
            : '1–4 Send Units · Q Warhorn Haste · Click Tower to Scout · Shift+Click Ping'}
      </div>
    </div>
  );
}
