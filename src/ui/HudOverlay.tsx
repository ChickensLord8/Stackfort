import { TOWER_DEFS, TOWER_ORDER } from '../entities/towers';
import { HudSnapshot, TargetingMode, TowerType } from '../types';
import {
  AutoWaveIcon,
  CloseIcon,
  CoinIcon,
  HeartIcon,
  PauseIcon,
  PlayIcon,
  RestartIcon,
  RouteIcon,
  SellIcon,
  SoundIcon,
  SpeedIcon,
  TargetModeIcon,
  TowerIcon,
  UpgradeIcon,
  WaveHornIcon,
} from './Icons';

interface HudOverlayProps {
  hud: HudSnapshot;
  onSelectBuildTower: (type: TowerType) => void;
  onSendNextWave: () => void;
  onToggleAutoWave: () => void;
  onToggleSpeed: () => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onRestart: () => void;
  onSetTargeting: (mode: TargetingMode) => void;
  onUpgradeTower: () => void;
  onSellTower: () => void;
  onCloseInspector: () => void;
}

const TARGETING_OPTIONS: Array<{ mode: TargetingMode; label: string }> = [
  { mode: TargetingMode.First, label: 'First' },
  { mode: TargetingMode.Closest, label: 'Closest' },
  { mode: TargetingMode.Strongest, label: 'Strongest' },
];

export function HudOverlay({
  hud,
  onSelectBuildTower,
  onSendNextWave,
  onToggleAutoWave,
  onToggleSpeed,
  onTogglePause,
  onToggleMute,
  onRestart,
  onSetTargeting,
  onUpgradeTower,
  onSellTower,
  onCloseInspector,
}: HudOverlayProps) {
  const waveReady = !hud.waveActive && hud.wave < hud.totalWaves;
  const st = hud.selectedTower;
  const livesLow = hud.lives <= 5;
  const waveProgressPct =
    hud.waveTotalEnemies > 0
      ? Math.max(0, Math.min(100, ((hud.waveTotalEnemies - hud.enemiesRemaining) / hud.waveTotalEnemies) * 100))
      : 0;

  return (
    <div className="pointer-events-none safe-hud fixed inset-0 z-10 flex flex-col justify-between">
      {/* ── Top Perimeter Status & Controls Strip ── */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
        {/* Left: Compact Resource Readouts */}
        <div className="pointer-events-auto panel-wood flex items-center gap-2.5 sm:gap-3.5 rounded-lg px-2.5 sm:px-3.5 py-1.5">
          <div className="flex items-center gap-1.5" aria-label={`Lives: ${hud.lives}`}>
            <HeartIcon className="w-[18px] h-[18px] sm:w-5 sm:h-5 shrink-0" />
            <div className="flex items-baseline gap-1 leading-none">
              <span className="hidden lg:inline text-[11px] font-medium text-[#cbbfa6]">Lives</span>
              <span
                className={`font-display text-xl font-bold tabular-nums leading-none ${
                  livesLow ? 'text-[#f87171]' : 'text-[#f8f0dc]'
                }`}
              >
                {hud.lives}
              </span>
            </div>
          </div>

          <div className="h-5 w-px bg-[#a68656]/30" aria-hidden="true" />

          <div className="flex items-center gap-1.5" aria-label={`Gold: ${hud.gold}`}>
            <CoinIcon className="w-[18px] h-[18px] sm:w-5 sm:h-5 shrink-0" />
            <div className="flex items-baseline gap-1 leading-none">
              <span className="hidden lg:inline text-[11px] font-medium text-[#cbbfa6]">Gold</span>
              <span className="font-display text-xl font-bold tabular-nums leading-none text-[#fde07a]">
                {hud.gold}
              </span>
            </div>
          </div>

          <div className="h-5 w-px bg-[#a68656]/30" aria-hidden="true" />

          <div className="flex items-center gap-1.5" aria-label={`Wave ${hud.wave} of ${hud.totalWaves}`}>
            <WaveHornIcon className="w-[18px] h-[18px] sm:w-5 sm:h-5 shrink-0" />
            <div className="flex items-baseline gap-1 leading-none">
              <span className="hidden lg:inline text-[11px] font-medium text-[#cbbfa6]">Wave</span>
              <span className="font-display text-xl font-bold tabular-nums leading-none text-[#f8f0dc]">
                {hud.wave}/{hud.totalWaves}
              </span>
            </div>
          </div>

          <div className="hidden sm:block h-5 w-px bg-[#a68656]/30" aria-hidden="true" />

          <div className="hidden sm:flex items-center gap-1.5" aria-label={`Path length: ${hud.pathLength} tiles`}>
            <RouteIcon className="w-[18px] h-[18px] shrink-0" />
            <div className="flex items-baseline gap-1 leading-none">
              <span className="hidden lg:inline text-[11px] font-medium text-[#cbbfa6]">Path</span>
              <span className="font-display text-xl font-bold tabular-nums leading-none text-[#f9e39e]">
                {hud.pathLength}
              </span>
            </div>
          </div>
        </div>

        {/* Right: Wave Trigger / Progress + Utility Buttons */}
        <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5">
          {waveReady ? (
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onSendNextWave();
              }}
              className={`btn-brass cursor-pointer flex min-h-[38px] sm:min-h-[36px] items-center gap-1.5 rounded-lg px-3 sm:px-3.5 py-1.5 font-display text-base sm:text-lg font-extrabold tracking-wide whitespace-nowrap shrink-0 ${
                hud.wave === 0 ? 'btn-brass-pulse' : ''
              }`}
              title="Launch next wave (Space)"
            >
              <PlayIcon className="w-3.5 h-3.5 shrink-0" />
              <span>{hud.wave === 0 ? 'Start Wave' : `Wave ${hud.wave + 1}`}</span>
              {hud.earlySendBonus > 0 && (
                <span className="ml-0.5 text-xs font-extrabold tabular-nums text-[#3b2404]">
                  +{hud.earlySendBonus}g
                </span>
              )}
            </button>
          ) : (
            <div className="panel-wood flex min-h-[38px] sm:min-h-[36px] items-center gap-2 rounded-lg px-2.5 sm:px-3 py-1.5 whitespace-nowrap">
              <span className="font-display text-base font-bold tracking-wide text-[#f8f0dc] tabular-nums leading-none">
                {hud.enemiesRemaining} left
              </span>
              <div className="w-14 sm:w-20 h-2 rounded-full bg-[#14110c] overflow-hidden border border-[#8c7046]/40">
                <div
                  className="h-full bg-gradient-to-r from-[#d99b26] to-[#f7d469] transition-all duration-150"
                  style={{ width: `${waveProgressPct}%` }}
                />
              </div>
            </div>
          )}

          <button
            type="button"
            tabIndex={-1}
            aria-pressed={hud.autoWave}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleAutoWave();
            }}
            className={`cursor-pointer flex min-h-[38px] sm:min-h-[36px] items-center gap-1 rounded-lg px-2 sm:px-2.5 text-xs font-bold tracking-wide whitespace-nowrap shrink-0 transition-colors ${
              hud.autoWave
                ? 'bg-[#2f663a] text-[#eaffea] border-[1.5px] border-[#6ec27d]'
                : 'btn-slate'
            }`}
            title="Automatically send the next wave when the timer ends"
          >
            <AutoWaveIcon className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">Auto</span>
            {hud.autoWave && !hud.waveActive && hud.betweenWaveTimer > 0 && (
              <span className="tabular-nums">{Math.ceil(hud.betweenWaveTimer)}s</span>
            )}
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label={`Game speed ${hud.speed}x`}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleSpeed();
            }}
            className={`cursor-pointer flex min-h-[38px] sm:min-h-[36px] items-center gap-1 rounded-lg px-2 sm:px-2.5 font-display text-base font-bold tabular-nums shrink-0 ${
              hud.speed === 2
                ? 'bg-[#b87d24] text-[#fff6db] border-[1.5px] border-[#f5d078]'
                : 'btn-slate'
            }`}
            title="Toggle Speed (F)"
          >
            <SpeedIcon fast={hud.speed === 2} className="w-3.5 h-3.5 shrink-0" />
            <span>{hud.speed}x</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="btn-slate cursor-pointer flex h-[38px] w-[38px] sm:h-[36px] sm:w-[36px] items-center justify-center rounded-lg shrink-0"
            title="Mute (M)"
          >
            <SoundIcon muted={hud.muted} className="w-4 h-4" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Pause game"
            onClick={(e) => {
              e.currentTarget.blur();
              onTogglePause();
            }}
            className="btn-slate cursor-pointer flex h-[38px] w-[38px] sm:h-[36px] sm:w-[36px] items-center justify-center rounded-lg shrink-0"
            title="Pause (P / Esc)"
          >
            <PauseIcon className="w-4 h-4" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Restart game"
            onClick={(e) => {
              e.currentTarget.blur();
              onRestart();
            }}
            className="btn-slate cursor-pointer hidden sm:flex h-[36px] w-[36px] items-center justify-center rounded-lg shrink-0"
            title="Restart (R)"
          >
            <RestartIcon className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Next-wave preview readout between waves */}
      {waveReady && hud.nextWaveSummary && (
        <div className="pointer-events-none mx-auto mt-1.5 max-w-[96vw] text-center animate-toast-in">
          <div
            className={`inline-flex flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5 text-[11px] sm:text-xs font-semibold tracking-wide hud-stroke tabular-nums ${
              hud.nextWaveIsBoss ? 'text-[#fde047]' : 'text-[#f2e8cf]/92'
            }`}
          >
            <span className="font-bold">
              {hud.nextWaveIsBoss ? `BOSS Wave ${hud.wave + 1}` : `Next · Wave ${hud.wave + 1}`}
            </span>
            <span aria-hidden="true" className="opacity-60">·</span>
            <span>{hud.nextWaveTitle}</span>
            <span aria-hidden="true" className="opacity-60">·</span>
            <span className={hud.nextWaveIsBoss ? 'text-[#f5d0fe]' : 'text-[#fde68a]'}>
              {hud.nextWaveSummary}
            </span>
          </div>
        </div>
      )}

      <div className="flex-1" />

      {/* Transient non-blocking toast message tucked above the tower dock */}
      {hud.toast && (
        <div role="status" aria-live="polite" className="mx-auto mb-1.5 pointer-events-none animate-toast-in">
          <div
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold tracking-wide shadow-lg border ${
              hud.toastTone === 'warn'
                ? 'bg-[#4f1f1d]/96 border-[#e36860] text-[#ffe1df]'
                : hud.toastTone === 'good'
                  ? 'bg-[#1d3f26]/96 border-[#5ec276] text-[#e1ffea]'
                  : 'bg-[#241f18]/96 border-[#a68656] text-[#f5e6bf]'
            }`}
          >
            {hud.toast}
          </div>
        </div>
      )}

      {/* ── Bottom Row: Responsive Tower Dock + Contextual Inspector ── */}
      <div className="flex flex-col-reverse sm:flex-row items-center sm:items-end justify-between gap-2">
        <div className="hidden lg:block w-[262px]" />

        {/* Tower Build Dock — full-width balanced 3-col grid on phones, compact row on desktop */}
        <div className="pointer-events-auto panel-wood grid w-full max-w-[440px] grid-cols-3 sm:flex sm:w-auto sm:max-w-none items-stretch gap-1.5 rounded-xl p-1.5">
          {TOWER_ORDER.map((type) => {
            const def = TOWER_DEFS[type];
            const selected = hud.selectedBuildTower === type;
            const affordable = hud.gold >= def.cost;
            const baseStats = def.tiers[0];
            const quickTag =
              type === TowerType.Mortar
                ? `AoE · ${baseStats.damage} dmg`
                : type === TowerType.Frost
                  ? `${Math.round(baseStats.slowFactor * 100)}% slow`
                  : `${baseStats.fireRate.toFixed(1)}/s · ${baseStats.damage} dmg`;

            return (
              <button
                key={type}
                type="button"
                tabIndex={-1}
                aria-pressed={selected}
                aria-label={`${def.name} tower, ${def.cost} gold, key ${def.hotkey}`}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSelectBuildTower(type);
                }}
                className={`cursor-pointer relative flex min-h-[50px] flex-col sm:flex-row items-center justify-center sm:justify-start gap-1 sm:gap-2 rounded-lg px-2 sm:px-3 py-1.5 transition-all duration-150 shrink-0 ${
                  selected
                    ? 'bg-gradient-to-b from-[#52432d] to-[#3a3020] border-[1.5px] border-[#f2c155] -translate-y-0.5 shadow-[0_3px_10px_rgba(242,193,85,0.28)]'
                    : affordable
                      ? 'bg-[#2a231b] border border-[#7c6544]/55 hover:bg-[#383026] hover:border-[#c9a15d]'
                      : 'bg-[#221d18] border border-[#4a3f30]/45 opacity-55'
                }`}
                title={`${def.name} (${def.hotkey}) — ${def.role}`}
              >
                <span
                  className={`keycap hidden sm:inline absolute left-1 top-1 rounded px-1 py-px text-[9px] font-bold leading-none ${
                    selected ? 'text-[#fde07a] border-[#e6b85c]/60' : 'text-[#c7b99e]'
                  }`}
                >
                  {def.hotkey}
                </span>
                <TowerIcon type={type} className="w-8 h-8 sm:w-10 sm:h-10 shrink-0 sm:ml-1" />
                <div className="flex flex-col items-center sm:items-start leading-tight sm:text-left">
                  <div className="flex items-baseline gap-1 sm:gap-1.5">
                    <span className="font-display text-sm sm:text-base font-bold tracking-wide text-[#f8f0dc] whitespace-nowrap">
                      {def.name}
                    </span>
                    <span
                      className={`font-display text-xs sm:text-sm font-extrabold tabular-nums ${
                        affordable ? 'text-[#fde07a]' : 'text-[#f87171]'
                      }`}
                    >
                      {def.cost}g
                    </span>
                  </div>
                  <span className="hidden sm:block text-[11px] font-medium text-[#cbbfa6] whitespace-nowrap tabular-nums">
                    {quickTag}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Contextual Tower Inspector Panel */}
        <div className="w-full sm:w-[262px] flex justify-center sm:justify-end">
          {st && (
            <div className="pointer-events-auto panel-wood w-full max-w-[360px] sm:w-[262px] rounded-xl p-3 text-xs animate-toast-in">
              <div className="flex items-center justify-between border-b border-[#a68656]/30 pb-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <TowerIcon type={st.type} className="w-9 h-9 shrink-0" />
                  <div className="leading-tight min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-display text-lg font-bold text-[#f8f0dc] truncate">{st.name}</span>
                      <span className="flex items-center gap-0.5 shrink-0" aria-label={`Tier ${st.tier} of ${st.maxTier}`}>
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

              {/* Stats Grid with Next-Tier Upgrade Delta Previews */}
              <div className="mt-2.5 grid grid-cols-3 gap-1.5 text-center tabular-nums">
                <div className="panel-recess rounded-md px-1 py-1.5">
                  <div className="text-[10px] font-medium text-[#b8aa90]">Dmg</div>
                  <div className="font-display text-base font-bold text-[#f8f0dc] leading-tight">
                    {st.damage}
                    {st.nextTierDamage !== null && st.nextTierDamage !== st.damage && (
                      <span className="ml-0.5 text-[11px] font-bold text-[#4ade80]">→{st.nextTierDamage}</span>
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
                        {st.nextTierSlowPercent !== null && st.nextTierSlowPercent !== st.slowPercent && (
                          <span className="ml-0.5 text-[11px] font-bold text-[#38bdf8]">
                            →{st.nextTierSlowPercent}%
                          </span>
                        )}
                      </>
                    ) : st.type === TowerType.Mortar ? (
                      <>
                        {st.splashRadius.toFixed(1)}
                        {st.nextTierSplash !== null && st.nextTierSplash !== st.splashRadius && (
                          <span className="ml-0.5 text-[11px] font-bold text-[#4ade80]">
                            →{st.nextTierSplash.toFixed(1)}
                          </span>
                        )}
                      </>
                    ) : (
                      <>
                        {st.fireRate.toFixed(1)}/s
                        {st.nextTierFireRate !== null && st.nextTierFireRate !== st.fireRate && (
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
                  <div className="font-display text-base font-bold text-[#f8f0dc] leading-tight">
                    {st.range.toFixed(1)}
                    {st.nextTierRange !== null && st.nextTierRange !== st.range && (
                      <span className="ml-0.5 text-[11px] font-bold text-[#4ade80]">
                        →{st.nextTierRange.toFixed(1)}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Targeting Priority */}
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
                    className={`cursor-pointer flex min-h-[32px] items-center justify-center gap-1 rounded-md py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                      st.targeting === opt.mode
                        ? 'bg-[#c9922b] text-[#1c150c] font-bold'
                        : 'text-[#cbbfa6] hover:bg-[#2f2820]'
                    }`}
                  >
                    <TargetModeIcon mode={opt.mode} className="w-3 h-3 shrink-0" />
                    <span>{opt.label}</span>
                  </button>
                ))}
              </div>

              {/* Upgrade & Sell Actions */}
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
                    className="btn-brass cursor-pointer flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-extrabold disabled:cursor-not-allowed disabled:opacity-45 tabular-nums whitespace-nowrap"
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
                  title="Sell Tower (X)"
                >
                  <SellIcon className="w-4 h-4 shrink-0" />
                  <span>{st.sellRefund}g</span>
                  <span className="hidden sm:inline rounded bg-[#1f0d0c]/45 px-1 text-[9px] font-bold text-[#fca5a5]">
                    X
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="pointer-events-none hidden md:block text-center text-[10px] font-medium tracking-wide text-[#efe4cb]/70 hud-stroke mt-1">
        1–3 Towers · Space Send Wave · F Speed · U Upgrade · X Sell · Esc Cancel
      </div>
    </div>
  );
}
