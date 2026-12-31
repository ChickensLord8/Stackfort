import { TOWER_DEFS, TOWER_ORDER } from '../entities/towers';
import { CAMPAIGN_WAVE_COUNT } from '../shared/playerProfile';
import { HudSnapshot, TargetingMode, TowerType } from '../types';
import { getActLabel, getWaveModifierLabel } from '../world/waves';
import {
  AutoWaveIcon,
  BarrageIcon,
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
  onToggleBarrage: () => void;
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
  onToggleBarrage,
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
  const waveReady = !hud.waveActive && (hud.endlessMode || hud.wave < hud.totalWaves);
  const st = hud.selectedTower;
  const livesLow = hud.lives <= 5;
  const barrageReady = hud.barrageCooldown <= 0.05;
  const modifierLabel = getWaveModifierLabel(hud.nextWaveModifier);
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

          <div
            className="flex items-center gap-1.5"
            aria-label={hud.endlessMode ? `Endless Wave ${hud.wave}` : `Wave ${hud.wave} of ${hud.totalWaves}`}
          >
            <WaveHornIcon className="w-[18px] h-[18px] sm:w-5 sm:h-5 shrink-0" />
            <div className="flex items-baseline gap-1 leading-none">
              <span className="hidden lg:inline text-[11px] font-medium text-[#cbbfa6]">
                {hud.endlessMode ? 'Endless' : 'Wave'}
              </span>
              <span className="font-display text-xl font-bold tabular-nums leading-none text-[#f8f0dc]">
                {hud.endlessMode
                  ? `${hud.wave} (+${Math.max(0, hud.wave - CAMPAIGN_WAVE_COUNT)})`
                  : `${hud.wave}/${hud.totalWaves}`}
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
              hud.speed === 3
                ? 'bg-[#c25420] text-[#fff6e6] border-[1.5px] border-[#fdba74]'
                : hud.speed === 2
                  ? 'bg-[#b87d24] text-[#fff6db] border-[1.5px] border-[#f5d078]'
                  : 'btn-slate'
            }`}
            title="Cycle Speed 1x / 2x / 3x (F)"
          >
            <SpeedIcon fast={hud.speed > 1} className="w-3.5 h-3.5 shrink-0" />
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

      {/* Next-wave preview tucked in legible dark ribbon */}
      {waveReady && hud.nextWaveSummary && (
        <div className="pointer-events-none mx-auto mt-1.5 max-w-[96vw] text-center animate-toast-in">
          <div
            className={`ribbon-dark inline-flex flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5 rounded-lg px-3 py-1 text-[11px] sm:text-xs font-semibold tabular-nums ${
              hud.nextWaveIsBoss ? 'text-[#fde047] border-[#e879f9]/55' : 'text-[#f2e8cf]'
            }`}
          >
            <span className="font-bold">
              {hud.nextWaveIsBoss
                ? `Boss · Wave ${hud.wave + 1}`
                : hud.endlessMode
                  ? `Endless +${Math.max(1, hud.wave + 1 - CAMPAIGN_WAVE_COUNT)} · Wave ${hud.wave + 1}`
                  : `${getActLabel(hud.wave + 1)} · Wave ${hud.wave + 1}`}
            </span>
            {modifierLabel && (
              <>
                <span aria-hidden="true" className="opacity-45">·</span>
                <span className="font-bold text-[#fb923c]">{modifierLabel}</span>
              </>
            )}
            <span aria-hidden="true" className="opacity-45">·</span>
            <span>{hud.nextWaveTitle}</span>
            <span aria-hidden="true" className="opacity-45">·</span>
            <span className={hud.nextWaveIsBoss ? 'text-[#f5d0fe]' : 'text-[#fde68a]'}>
              {hud.nextWaveSummary}
            </span>
          </div>
        </div>
      )}

      <div className="flex-1" />

      {/* Transient non-blocking guidance/status message */}
      {hud.toast && (
        <div role="status" aria-live="polite" className="mx-auto mb-2 pointer-events-none animate-toast-in">
          <div
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold tracking-wide shadow-md border ${
              hud.toastTone === 'warn'
                ? 'bg-[#4f1f1d]/95 border-[#e36860]/80 text-[#ffe1df]'
                : hud.toastTone === 'good'
                  ? 'bg-[#1d3f26]/95 border-[#5ec276]/75 text-[#e1ffea]'
                  : 'ribbon-dark text-[#f5e8c8]'
            }`}
          >
            {hud.toast}
          </div>
        </div>
      )}

      {/* ── Bottom Row: Responsive Tower Dock + Contextual Inspector ── */}
      <div className="flex flex-col-reverse sm:flex-row items-center sm:items-end justify-between gap-2">
        <div className="hidden lg:block w-[262px]" />

        {/* Tower Build Dock + Active Arrow Rain Skill */}
        <div className="pointer-events-auto flex w-full max-w-[540px] sm:w-auto sm:max-w-none items-stretch gap-1.5">
          <div className="panel-wood grid flex-1 grid-cols-4 sm:flex sm:flex-none items-stretch gap-1.5 rounded-xl p-1.5">
            {TOWER_ORDER.map((type) => {
              const def = TOWER_DEFS[type];
              const selected = hud.selectedBuildTower === type;
              const affordable = hud.gold >= def.cost;
              const baseStats = def.tiers[0];
              const quickTag =
                type === TowerType.Arc
                  ? `${baseStats.chainCount ?? 3} chains`
                  : type === TowerType.Mortar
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
                  className={`cursor-pointer relative flex min-h-[52px] flex-col sm:flex-row items-center justify-center sm:justify-start gap-1 sm:gap-2 rounded-lg px-1.5 sm:px-3 py-1.5 transition-all duration-150 shrink-0 ${
                    selected
                      ? 'bg-gradient-to-b from-[#59462a] to-[#3c2f1c] border border-[#f2c155] -translate-y-0.5 shadow-[inset_0_1px_0_rgba(255,238,184,0.4)]'
                      : affordable
                        ? 'bg-[#262019] border border-[#7c6544]/40 hover:bg-[#332b21] hover:border-[#c9a15d]/80'
                        : 'bg-[#1f1b16] border border-[#4a3f30]/35 opacity-55'
                  }`}
                  title={`${def.name} (${def.hotkey}) — ${def.role}`}
                >
                  <span
                    className={`keycap hidden sm:inline absolute left-1.5 top-1.5 rounded px-1 py-px text-[9px] font-bold leading-none ${
                      selected ? 'text-[#fde07a] border-[#e6b85c]/65' : 'text-[#c7b99e]'
                    }`}
                  >
                    {def.hotkey}
                  </span>
                  <TowerIcon type={type} className="w-7 h-7 sm:w-9 sm:h-9 shrink-0 sm:ml-2" />
                  <div className="flex flex-col items-center sm:items-start leading-tight sm:text-left">
                    <div className="flex items-baseline gap-1">
                      <span className="font-display text-xs sm:text-base font-bold tracking-wide text-[#f8f0dc] whitespace-nowrap">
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
                    <span className="hidden sm:block text-[10px] font-medium text-[#cbbfa6] whitespace-nowrap tabular-nums">
                      {quickTag}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            tabIndex={-1}
            data-solo-barrage="true"
            aria-pressed={hud.barrageAiming}
            aria-label={barrageReady ? 'Arrow Rain ready, hotkey Q' : `Arrow Rain cooldown ${Math.ceil(hud.barrageCooldown)} seconds`}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleBarrage();
            }}
            className={`panel-wood cursor-pointer relative flex min-h-[52px] min-w-[60px] sm:min-w-[78px] flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1.5 transition-all shrink-0 ${
              hud.barrageAiming
                ? 'border-[#fb923c] bg-[#662c14] text-[#fff6e6]'
                : barrageReady
                  ? 'border-[#e69a3f]/75 text-[#fde68a] hover:bg-[#3a2819]'
                  : 'opacity-60 text-[#b8aa90]'
            }`}
            title="Arrow Rain (Q) — aim & fire volley anywhere"
          >
            <span className="keycap hidden sm:inline absolute left-1.5 top-1.5 rounded px-1 py-px text-[9px] font-bold leading-none text-[#fde07a]">
              Q
            </span>
            <BarrageIcon className="w-5 h-5 shrink-0" />
            <span className="font-display text-xs sm:text-sm font-bold leading-none whitespace-nowrap tabular-nums">
              {hud.barrageAiming
                ? 'Cancel'
                : barrageReady
                  ? 'Rain'
                  : `${Math.ceil(hud.barrageCooldown)}s`}
            </span>
          </button>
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
                    {st.type === TowerType.Arc
                      ? 'Chains'
                      : st.type === TowerType.Frost
                        ? 'Slow'
                        : st.type === TowerType.Mortar
                          ? 'Splash'
                          : 'Rate'}
                  </div>
                  <div className="font-display text-base font-bold text-[#f8f0dc] leading-tight">
                    {st.type === TowerType.Arc ? (
                      <>
                        {st.chainCount}
                        {st.nextTierChainCount !== null && st.nextTierChainCount !== st.chainCount && (
                          <span className="ml-0.5 text-[11px] font-bold text-[#c4b5fd]">
                            →{st.nextTierChainCount}
                          </span>
                        )}
                      </>
                    ) : st.type === TowerType.Frost ? (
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
              <div className="segmented-track mt-2.5 grid grid-cols-3 gap-0.5">
                {TARGETING_OPTIONS.map((opt) => (
                  <button
                    key={opt.mode}
                    type="button"
                    tabIndex={-1}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onSetTargeting(opt.mode);
                    }}
                    className={`segmented-tab cursor-pointer flex min-h-[32px] items-center justify-center gap-1 py-1 text-[11px] font-semibold whitespace-nowrap ${
                      st.targeting === opt.mode ? 'segmented-tab-active font-bold' : ''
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

      <div className="pointer-events-none hidden md:block text-center text-[11px] font-medium text-[#f2e8cf]/80 hud-stroke mt-1.5">
        1–4 Towers · Q Arrow Rain · Space Wave · F Speed · U Upgrade · X Sell · P Pause
      </div>
    </div>
  );
}
