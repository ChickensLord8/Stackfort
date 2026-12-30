import { TOWER_DEFS, TOWER_ORDER } from '../entities/towers';
import { MpHudState } from '../core/mpEngine';
import {
  MP_BARRAGE_COST,
  MP_HASTE_COST,
  MP_UNIT_CARDS,
  MP_UNIT_ORDER,
} from '../shared/mpRules';
import { EnemyType, TargetingMode, TowerType } from '../types';
import {
  BarrageIcon,
  CoinIcon,
  EnemyUnitIcon,
  EssenceIcon,
  HeartIcon,
  RouteIcon,
  SellIcon,
  ShieldIcon,
  SoundIcon,
  SwordFlameIcon,
  TowerIcon,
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
  onToggleMute,
  onLeave,
}: MpHudOverlayProps) {
  const m = mp.match;
  if (!m || !mp.role || !mp.room) return null;

  const isDefender = mp.role === 'defender';
  const oppSeat = isDefender ? mp.room.attacker : mp.room.defender;
  const st = mp.selectedTower;
  const livesLow = m.lives <= 5;
  const timeLow = m.timeRemaining <= 30;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-2 sm:p-2.5">
      {/* ── Top Shared Battle Status Bar ── */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="pointer-events-auto panel-wood flex items-center gap-3 sm:gap-4 rounded-lg px-3 py-1.5">
          {/* Player Role Pill */}
          <div
            className={`flex items-center gap-1.5 rounded px-2 py-0.5 border text-xs font-extrabold uppercase tracking-wider ${
              isDefender
                ? 'bg-[#1d3966] border-[#60a5fa] text-[#dbeafe]'
                : 'bg-[#5c2212] border-[#fb923c] text-[#ffedd5]'
            }`}
          >
            {isDefender ? <ShieldIcon className="w-4 h-4" /> : <SwordFlameIcon className="w-4 h-4" />}
            <span>{isDefender ? 'Defender' : 'Attacker'}</span>
          </div>

          <div className="h-5 w-px bg-[#9c7f52]/35" aria-hidden="true" />

          {/* Castle Lives */}
          <div className="flex items-center gap-1.5" aria-label={`Castle lives ${m.lives}`}>
            <HeartIcon className="w-[18px] h-[18px] shrink-0" />
            <span
              className={`font-display text-xl font-bold tabular-nums leading-none ${
                livesLow ? 'text-[#f87171]' : 'text-[#f8f0dc]'
              }`}
            >
              {m.lives}/{m.maxLives}
            </span>
          </div>

          <div className="h-5 w-px bg-[#9c7f52]/35" aria-hidden="true" />

          {/* Siege Timer + Escalation Phase */}
          <div className="flex items-center gap-1.5" aria-label={`Time left ${formatClock(m.timeRemaining)}`}>
            <span
              className={`font-display text-xl font-extrabold tabular-nums leading-none ${
                timeLow ? 'text-[#fde047]' : 'text-[#f8f0dc]'
              }`}
            >
              {formatClock(m.timeRemaining)}
            </span>
            <span
              className={`hidden md:inline rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                m.siegePhase >= 4
                  ? 'bg-[#7a211e] text-[#fee2e2]'
                  : m.siegePhase >= 3
                    ? 'bg-[#6b3b13] text-[#fed7aa]'
                    : 'bg-[#362e23] text-[#e6d7b8]'
              }`}
            >
              P{m.siegePhase} · {m.siegeLabel}
            </span>
          </div>

          <div className="hidden sm:block h-5 w-px bg-[#9c7f52]/35" aria-hidden="true" />

          <div className="hidden sm:flex items-center gap-1.5" aria-label={`Path length ${m.pathLength}`}>
            <RouteIcon className="w-4 h-4 shrink-0" />
            <span className="font-display text-xl font-bold tabular-nums leading-none text-[#f9e39e]">
              {m.pathLength}
            </span>
          </div>
        </div>

        {/* Right: Active Units, Opponent Connection & Utilities */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          <div className="panel-wood flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-bold tabular-nums">
            <span className="text-[#cbbfa6] hidden sm:inline">Units</span>
            <span className="font-display text-lg font-bold text-[#f8f0dc] leading-none">
              {m.activeEnemies}
            </span>
          </div>

          <div
            className="panel-wood flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold"
            title={oppSeat?.connected ? `${oppSeat.name} connected` : 'Waiting for opponent'}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                oppSeat?.connected ? 'bg-[#4ade80]' : 'bg-[#facc15]'
              }`}
            />
            <span className="hidden sm:inline max-w-[96px] truncate text-[#f8f0dc]">
              {oppSeat?.connected ? oppSeat.name : 'Reconnecting'}
            </span>
          </div>

          <button
            type="button"
            tabIndex={-1}
            aria-label={mp.muted ? 'Unmute audio' : 'Mute audio'}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="btn-slate cursor-pointer flex h-[34px] w-[34px] items-center justify-center rounded-lg"
          >
            <SoundIcon muted={mp.muted} />
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onLeave();
            }}
            className="btn-slate cursor-pointer h-[34px] rounded-lg px-2.5 text-xs font-bold"
          >
            Leave
          </button>
        </div>
      </div>

      <div className="flex-1" />

      {/* Transient Toast */}
      {mp.toast && (
        <div className="mx-auto mb-1.5 pointer-events-none">
          <div
            className={`rounded-full px-3.5 py-1 text-xs font-semibold tracking-wide shadow-lg border ${
              mp.toastTone === 'warn'
                ? 'bg-[#4f1f1d]/95 border-[#e36860] text-[#ffe1df]'
                : mp.toastTone === 'good'
                  ? 'bg-[#1d3f26]/95 border-[#5ec276] text-[#e1ffea]'
                  : 'bg-[#241f18]/94 border-[#9a7d52] text-[#f5e6bf]'
            }`}
          >
            {mp.toast}
          </div>
        </div>
      )}

      {/* ── Bottom Asymmetric Role Dock + Contextual Tower Inspector ── */}
      <div className="flex flex-col-reverse sm:flex-row items-center sm:items-end justify-between gap-2">
        <div className="hidden lg:block w-[240px]" />

        {isDefender ? (
          /* ── DEFENDER DOCK: Gold/Income + Towers 1–3 + Q Arrow Rain ── */
          <div className="pointer-events-auto panel-wood flex flex-wrap justify-center max-w-full items-center gap-1.5 rounded-lg p-1.5">
            <div className="flex flex-col items-end justify-center px-2.5 pr-3 border-r border-[#9c7f52]/35 leading-tight shrink-0">
              <div className="flex items-center gap-1">
                <CoinIcon className="w-4 h-4" />
                <span className="font-display text-2xl font-extrabold tabular-nums text-[#fde07a] leading-none">
                  {m.defenderGold}
                </span>
              </div>
              <span className="text-[10px] font-bold text-[#86efac] tabular-nums">
                +{m.defenderIncome.toFixed(1)}/s
              </span>
              <div className="mt-0.5 h-1 w-12 overflow-hidden rounded-full bg-[#1a150f]">
                <div
                  className="h-full bg-[#fde07a]/80 transition-[width] duration-150"
                  style={{ width: `${Math.round(((m.elapsed % 1) || 0) * 100)}%` }}
                />
              </div>
            </div>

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
                  className={`cursor-pointer relative flex items-center gap-2 rounded-md px-2.5 py-1.5 transition-all shrink-0 ${
                    selected
                      ? 'bg-gradient-to-b from-[#4f422d] to-[#3a3020] border-[1.5px] border-[#f2c155] -translate-y-0.5'
                      : affordable
                        ? 'bg-[#2a241d] border border-[#735e40]/60 hover:bg-[#383026] hover:border-[#c49d5e]'
                        : 'bg-[#221e19] border border-[#4a3f30]/50 opacity-55'
                  }`}
                >
                  <span className="keycap absolute left-1 top-1 rounded px-1 py-px text-[9px] font-bold leading-none text-[#c7b99e]">
                    {def.hotkey}
                  </span>
                  <TowerIcon type={type} className="w-8 h-8 shrink-0 ml-1" />
                  <div className="flex flex-col items-start leading-tight text-left">
                    <span className="font-display text-base font-bold text-[#f8f0dc]">{def.name}</span>
                    <span
                      className={`font-display text-sm font-extrabold tabular-nums ${
                        affordable ? 'text-[#fde07a]' : 'text-[#f87171]'
                      }`}
                    >
                      {def.cost}g
                    </span>
                  </div>
                </button>
              );
            })}

            <div className="h-9 w-px bg-[#9c7f52]/35 mx-0.5" aria-hidden="true" />

            {/* Defender Q Ability: Arrow Rain Barrage */}
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleBarrage();
              }}
              className={`cursor-pointer relative flex items-center gap-1.5 rounded-md px-2.5 py-1.5 border transition-all shrink-0 ${
                mp.barrageAiming
                  ? 'bg-[#6e3315] border-[#fb923c] -translate-y-0.5'
                  : m.barrageCooldown <= 0 && m.defenderGold >= MP_BARRAGE_COST
                    ? 'bg-[#36281c] border-[#e69a4c] hover:bg-[#4a3624]'
                    : 'bg-[#221e19] border-[#4a3f30]/50 opacity-60'
              }`}
              title="Arrow Rain AoE strike (Q)"
            >
              <span className="keycap absolute left-1 top-1 rounded px-1 py-px text-[9px] font-bold leading-none text-[#fde68a]">
                Q
              </span>
              <BarrageIcon className="w-7 h-7 ml-1.5" />
              <div className="flex flex-col items-start leading-tight text-left">
                <span className="font-display text-sm font-bold text-[#ffedd5]">Rain</span>
                <span className="font-display text-xs font-extrabold tabular-nums text-[#fde07a]">
                  {m.barrageCooldown > 0 ? `${Math.ceil(m.barrageCooldown)}s` : `${MP_BARRAGE_COST}g`}
                </span>
              </div>
            </button>
          </div>
        ) : (
          /* ── ATTACKER DOCK: Essence/Income + Units 1–4 + Q Warhorn Haste ── */
          <div className="pointer-events-auto panel-wood flex flex-wrap justify-center max-w-full items-center gap-1.5 rounded-lg p-1.5">
            <div className="flex flex-col items-end justify-center px-2.5 pr-3 border-r border-[#9c7f52]/35 leading-tight shrink-0">
              <div className="flex items-center gap-1">
                <EssenceIcon className="w-4 h-4" />
                <span className="font-display text-2xl font-extrabold tabular-nums text-[#fdba74] leading-none">
                  {m.attackerEssence}
                </span>
              </div>
              <span className="text-[10px] font-bold text-[#86efac] tabular-nums">
                +{m.attackerIncome.toFixed(1)}/s
              </span>
              <div className="mt-0.5 h-1 w-12 overflow-hidden rounded-full bg-[#1a150f]">
                <div
                  className="h-full bg-[#fdba74]/85 transition-[width] duration-150"
                  style={{ width: `${Math.round(((m.elapsed % 1) || 0) * 100)}%` }}
                />
              </div>
            </div>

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
                  className={`cursor-pointer relative flex items-center gap-1.5 rounded-md px-2 sm:px-2.5 py-1.5 transition-all shrink-0 ${
                    affordable
                      ? 'bg-[#362018] border border-[#b8673e]/70 hover:bg-[#4c2b1e] hover:border-[#fb923c] active:translate-y-0.5'
                      : 'bg-[#221a16] border border-[#4a3228]/50 opacity-55'
                  }`}
                  title={`${card.name} (${card.hotkey}) — ${card.role}`}
                >
                  <span className="keycap absolute left-1 top-1 rounded px-1 py-px text-[9px] font-bold leading-none text-[#fed7aa]">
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
                  <EnemyUnitIcon type={type} className="w-8 h-8 shrink-0 ml-1" />
                  <div className="flex flex-col items-start leading-tight text-left">
                    <span className="font-display text-sm sm:text-base font-bold text-[#fff7ed] whitespace-nowrap">
                      {type === EnemyType.Swarmer ? 'Swarm ×2' : type === EnemyType.Boss ? 'Boss' : card.name.split(' ')[0]}
                    </span>
                    <div className="flex items-baseline gap-1.5 tabular-nums">
                      <span
                        className={`font-display text-sm font-extrabold ${
                          affordable ? 'text-[#fde07a]' : 'text-[#f87171]'
                        }`}
                      >
                        {card.cost}
                      </span>
                      <span className="hidden md:inline text-[10px] font-bold text-[#86efac]">
                        +{card.incomeGain}/s
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}

            <div className="h-9 w-px bg-[#9c7f52]/35 mx-0.5" aria-hidden="true" />

            {/* Attacker Q Ability: Warhorn Haste */}
            <button
              type="button"
              tabIndex={-1}
              data-use-haste="true"
              onClick={(e) => {
                e.currentTarget.blur();
                onTriggerHaste();
              }}
              className={`cursor-pointer relative flex items-center gap-1.5 rounded-md px-2.5 py-1.5 border transition-all shrink-0 ${
                m.hasteActiveTimer > 0
                  ? 'bg-[#7c2d12] border-[#fde047]'
                  : m.hasteCooldown <= 0 && m.attackerEssence >= MP_HASTE_COST
                    ? 'bg-[#452414] border-[#fb923c] hover:bg-[#5c301a]'
                    : 'bg-[#221a16] border-[#4a3228]/50 opacity-55'
              }`}
              title="Warhorn: +48% invader speed for 4.5s (Q)"
            >
              <span className="keycap absolute left-1 top-1 rounded px-1 py-px text-[9px] font-bold leading-none text-[#fde68a]">
                Q
              </span>
              <WaveHornIcon className="w-6 h-6 ml-1.5" />
              <div className="flex flex-col items-start leading-tight text-left">
                <span className="font-display text-sm font-bold text-[#ffedd5]">Haste</span>
                <span className="font-display text-xs font-extrabold tabular-nums text-[#fde07a]">
                  {m.hasteActiveTimer > 0
                    ? `${Math.ceil(m.hasteActiveTimer)}s!`
                    : m.hasteCooldown > 0
                      ? `${Math.ceil(m.hasteCooldown)}s`
                      : `${MP_HASTE_COST}`}
                </span>
              </div>
            </button>
          </div>
        )}

        {/* Contextual Tower Inspector (Writable for Defender, Scout Read-Only for Attacker) */}
        <div className="w-full sm:w-[248px] flex justify-center sm:justify-end">
          {st && (
            <div className="pointer-events-auto panel-wood w-[248px] rounded-lg p-2.5 text-xs">
              <div className="flex items-center justify-between border-b border-[#9c7f52]/35 pb-1.5">
                <div className="flex items-center gap-2">
                  <TowerIcon type={st.type} className="w-7 h-7 shrink-0" />
                  <div className="leading-tight">
                    <div className="flex items-center gap-1.5">
                      <span className="font-display text-base font-bold text-[#f8f0dc]">{st.name}</span>
                      <span className="flex items-center gap-0.5">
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
                    <div className="text-[10px] text-[#cbbfa6] tabular-nums">
                      {mp.selectedTowerReadOnly ? 'Enemy Tower · ' : ''}
                      {st.kills} kills · {st.damageDealt} dmg
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={onCloseInspector}
                  className="cursor-pointer rounded px-1.5 py-0.5 text-sm font-bold text-[#cbbfa6] hover:bg-[#3d342a] hover:text-white"
                >
                  ×
                </button>
              </div>

              <div className="mt-2 grid grid-cols-3 gap-1.5 text-center tabular-nums">
                <div className="rounded bg-[#1a1611] px-1 py-1 border border-[#735d3f]/30">
                  <div className="text-[9px] uppercase text-[#b8aa90]">Dmg</div>
                  <div className="font-display text-sm font-bold text-[#f8f0dc]">
                    {st.damage}
                    {!mp.selectedTowerReadOnly && st.nextTierDamage !== null && st.nextTierDamage !== st.damage && (
                      <span className="ml-0.5 text-[10px] text-[#4ade80]">→{st.nextTierDamage}</span>
                    )}
                  </div>
                </div>
                <div className="rounded bg-[#1a1611] px-1 py-1 border border-[#735d3f]/30">
                  <div className="text-[9px] uppercase text-[#b8aa90]">
                    {st.type === TowerType.Frost ? 'Slow' : st.type === TowerType.Mortar ? 'Splash' : 'Rate'}
                  </div>
                  <div className="font-display text-sm font-bold text-[#f8f0dc]">
                    {st.type === TowerType.Frost
                      ? `${st.slowPercent}%`
                      : st.type === TowerType.Mortar
                        ? st.splashRadius.toFixed(1)
                        : `${st.fireRate.toFixed(1)}/s`}
                  </div>
                </div>
                <div className="rounded bg-[#1a1611] px-1 py-1 border border-[#735d3f]/30">
                  <div className="text-[9px] uppercase text-[#b8aa90]">Range</div>
                  <div className="font-display text-sm font-bold text-[#f8f0dc]">
                    {st.range.toFixed(1)}
                    {!mp.selectedTowerReadOnly && st.nextTierRange !== null && st.nextTierRange !== st.range && (
                      <span className="ml-0.5 text-[10px] text-[#4ade80]">→{st.nextTierRange.toFixed(1)}</span>
                    )}
                  </div>
                </div>
              </div>

              {!mp.selectedTowerReadOnly && (
                <>
                  <div className="mt-2 grid grid-cols-3 gap-1 rounded-md bg-[#181410] p-0.5 border border-[#735d3f]/30">
                    {TARGETING_OPTIONS.map((opt) => (
                      <button
                        key={opt.mode}
                        type="button"
                        tabIndex={-1}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onSetTargeting(opt.mode);
                        }}
                        className={`cursor-pointer rounded py-1 text-[10px] font-bold transition-colors ${
                          st.targeting === opt.mode
                            ? 'bg-[#c9922b] text-[#1c150c]'
                            : 'text-[#cbbfa6] hover:bg-[#2f2820]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <div className="mt-2 flex items-center gap-1.5">
                    {st.tier < st.maxTier ? (
                      <button
                        type="button"
                        tabIndex={-1}
                        disabled={!st.canAffordUpgrade}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onUpgradeTower();
                        }}
                        className="btn-brass cursor-pointer flex flex-1 items-center justify-center gap-1 rounded-md py-1.5 text-xs font-extrabold disabled:opacity-45 tabular-nums"
                      >
                        <UpgradeIcon className="w-3.5 h-3.5" />
                        <span>Upgrade {st.upgradeCost}g</span>
                        <span className="hidden sm:inline rounded bg-[#2a1f0f]/35 px-1 text-[9px] font-bold text-[#3a260a]">
                          U
                        </span>
                      </button>
                    ) : (
                      <div className="flex-1 rounded-md border border-[#9c7f52]/45 bg-[#262018] py-1.5 text-center text-xs font-bold text-[#e6c470]">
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
                      className="cursor-pointer flex items-center justify-center gap-1 rounded-md border border-[#a84b44] bg-[#4a221f] px-2.5 py-1.5 text-xs font-bold text-[#ffd6d2] hover:bg-[#612c27] tabular-nums"
                    >
                      <SellIcon className="w-3.5 h-3.5" />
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
    </div>
  );
}
