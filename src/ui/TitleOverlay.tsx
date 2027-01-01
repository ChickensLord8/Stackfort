import { ARENA_MAP_ORDER, ARENA_MAPS, MapId } from '../shared/mpRules';
import { computeEndlessStats, type CrestEmblemId } from '../shared/playerProfile';
import { AccountCrest } from './AccountCrest';
import {
  CrownIcon,
  ScrollVoteIcon,
  ShieldIcon,
  SwordFlameIcon,
  UsersIcon,
} from './Icons';
import { NetlifyBadge } from './NetlifyBadge';

interface TitleOverlayProps {
  onStartSolo: () => void;
  onOpenMultiplayer: () => void;
  bestWave: number;
  mapId: MapId;
  onSelectMap: (mapId: MapId) => void;
  onOpenSurvey: () => void;
  onOpenAccount: () => void;
  accountLabel: string | null;
  accountRank?: string | null;
  accountEmblemId?: CrestEmblemId;
  accountAchievementSummary?: string | null;
}

export function TitleOverlay({
  onStartSolo,
  onOpenMultiplayer,
  bestWave,
  mapId,
  onSelectMap,
  onOpenSurvey,
  onOpenAccount,
  accountLabel,
  accountRank,
  accountEmblemId = 'crest',
  accountAchievementSummary = null,
}: TitleOverlayProps) {
  return (
    <div className="pointer-events-none safe-hud fixed inset-0 z-20 flex flex-col justify-between overflow-y-auto p-5 sm:p-7 md:p-9">
      {/* Measured radial + bottom vignette scrim so text stays sharp over bright grass and water */}
      <div
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          background:
            'radial-gradient(ellipse 68% 54% at 50% 45%, rgba(16, 21, 14, 0.78) 0%, rgba(13, 18, 12, 0.44) 56%, rgba(9, 18, 24, 0.24) 100%), linear-gradient(180deg, rgba(10, 16, 20, 0.44) 0%, transparent 18%, transparent 80%, rgba(10, 16, 20, 0.62) 100%)',
        }}
      />

      {/* Quiet perimeter header: roadmap vote link left, player account right */}
      <div className="flex items-center justify-between gap-4 shrink-0">
        <button
          type="button"
          data-open-survey="true"
          onClick={onOpenSurvey}
          className="pointer-events-auto cursor-pointer inline-flex min-h-[40px] items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm font-semibold text-[#f3e7c9] transition-colors hover:bg-[#1a150f]/70 hover:text-[#fde07a] hud-stroke whitespace-nowrap"
        >
          <ScrollVoteIcon className="h-4 w-4 shrink-0" />
          <span className="underline-offset-4 hover:underline">Vote Next Feature</span>
        </button>

        <button
          type="button"
          data-open-account="true"
          onClick={onOpenAccount}
          className="pointer-events-auto cursor-pointer flex min-h-[40px] items-center gap-2.5 rounded-lg border border-[#b08e5c]/45 bg-[#1b1610]/86 px-3 py-1.5 text-left transition-colors hover:border-[#f2c155] hover:bg-[#2b2217] whitespace-nowrap"
        >
          <AccountCrest emblemId={accountEmblemId} className="h-5 w-5 shrink-0" />
          <div className="leading-tight">
            <div className="flex items-center gap-1.5">
              <span className="max-w-[136px] truncate font-display text-base font-bold tracking-wide text-[#fff3cf]">
                {accountLabel ?? 'Sign in'}
              </span>
              {accountAchievementSummary && (
                <span className="rounded bg-[#3b2d12] px-1 py-px text-[10px] font-bold tabular-nums text-[#fde68a] border border-[#e6b85c]/40">
                  {accountAchievementSummary}
                </span>
              )}
            </div>
            <div className="text-[11px] font-medium text-[#d4c7ac]">
              {accountRank ?? 'Save progress'}
            </div>
          </div>
        </button>
      </div>

      {/* Centered cover lockup: Logo -> Play CTAs -> Unified Map Track */}
      <div className="pointer-events-auto mx-auto my-auto flex w-full max-w-[540px] flex-col items-center text-center animate-modal-in">
        <svg
          viewBox="0 0 460 120"
          className="w-[290px] sm:w-[410px] md:w-[480px] drop-shadow-[0_12px_22px_rgba(0,0,0,0.65)]"
          role="img"
          aria-label="Stackfort"
        >
          <defs>
            <linearGradient id="sf-title-gold" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fff7d6" />
              <stop offset="55%" stopColor="#f5e1a8" />
              <stop offset="100%" stopColor="#d9aa4a" />
            </linearGradient>
          </defs>
          <g transform="translate(230, 24)">
            <rect x="-48" y="-5" width="96" height="17" rx="2.5" fill="#7d766b" stroke="#1b1610" strokeWidth="2.5" />
            <rect x="-48" y="-15" width="18" height="12" rx="1" fill="#a8a092" stroke="#1b1610" strokeWidth="2.5" />
            <rect x="-11" y="-20" width="22" height="16" rx="1.2" fill="#e5b145" stroke="#1b1610" strokeWidth="2.5" />
            <rect x="30" y="-15" width="18" height="12" rx="1" fill="#a8a092" stroke="#1b1610" strokeWidth="2.5" />
            <rect x="-2.5" y="-32" width="5" height="13" fill="#473624" stroke="#1b1610" strokeWidth="1.8" />
            <path d="M2.5,-31 L21,-25.5 L2.5,-20 Z" fill="#3b82f6" stroke="#122138" strokeWidth="1.7" strokeLinejoin="round" />
            <path d="M2.5,-27.5 L15,-25.5" stroke="#fde047" strokeWidth="1.6" strokeLinecap="round" />
          </g>
          <text
            x="230"
            y="97"
            textAnchor="middle"
            fontFamily="'Barlow Condensed', system-ui, sans-serif"
            fontWeight="800"
            fontSize="82"
            letterSpacing="6"
            fill="#1b140d"
            stroke="#1b140d"
            strokeWidth="12"
            strokeLinejoin="round"
          >
            STACKFORT
          </text>
          <text
            x="230"
            y="93"
            textAnchor="middle"
            fontFamily="'Barlow Condensed', system-ui, sans-serif"
            fontWeight="800"
            fontSize="82"
            letterSpacing="6"
            fill="url(#sf-title-gold)"
          >
            STACKFORT
          </text>
          <rect x="86" y="104" width="288" height="4" rx="2" fill="#d9a13b" stroke="#291d08" strokeWidth="1.4" />
        </svg>

        <p className="mt-2.5 max-w-md text-balance text-[15px] sm:text-base font-medium leading-snug text-[#f4ead2] hud-stroke">
          Build winding mazes. Hold the keep. Or lead the siege.
        </p>

        {/* Primary Play Actions */}
        <div className="mt-6 flex w-full max-w-[300px] sm:max-w-none flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
          <button
            type="button"
            data-mp="true"
            onClick={onOpenMultiplayer}
            className="btn-brass cursor-pointer flex min-h-[52px] items-center justify-center gap-2.5 rounded-[10px] px-7 py-2.5 font-display text-2xl font-extrabold tracking-wider uppercase whitespace-nowrap"
          >
            <UsersIcon className="w-5 h-5 shrink-0" />
            <span>1v1 Multiplayer</span>
          </button>

          <button
            type="button"
            data-start="true"
            onClick={onStartSolo}
            className="btn-slate cursor-pointer flex min-h-[52px] items-center justify-center gap-2.5 rounded-[10px] px-7 py-2.5 font-display text-2xl font-bold tracking-wider uppercase whitespace-nowrap"
          >
            <ShieldIcon className="w-5 h-5 shrink-0" />
            <span>Play Solo</span>
          </button>
        </div>

        {/* Single unified segmented map track (5 arena maps) */}
        <div
          className="segmented-track mt-6 flex max-w-full flex-wrap items-center justify-center gap-0.5 sm:flex-nowrap"
          role="group"
          aria-label="Choose arena map"
        >
          {ARENA_MAP_ORDER.map((id) => {
            const def = ARENA_MAPS[id];
            const active = mapId === id;
            return (
              <button
                key={id}
                type="button"
                data-map-select={id}
                aria-pressed={active}
                onClick={() => onSelectMap(id)}
                className={`segmented-tab cursor-pointer min-h-[36px] px-2.5 sm:px-3.5 py-1.5 font-display text-sm sm:text-[15px] font-bold tracking-wide whitespace-nowrap ${
                  active ? 'segmented-tab-active' : ''
                }`}
              >
                <span className="sm:hidden">{def.shortName}</span>
                <span className="hidden sm:inline">{def.name}</span>
              </button>
            );
          })}
        </div>

        <p className="mt-2 max-w-md text-xs font-medium text-[#ede2c8]/90 hud-stroke">
          {ARENA_MAPS[mapId].tagline}
        </p>

        {bestWave > 0 && (() => {
          const endless = computeEndlessStats(bestWave);
          return (
            <div className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-[#f7e2a8] hud-stroke tabular-nums">
              <CrownIcon className="h-3.5 w-3.5 shrink-0" />
              <span>
                Personal best · Wave {bestWave}
                {endless.reachedEndless ? ` (Endless +${endless.endlessWavesCleared})` : ''}
              </span>
            </div>
          );
        })()}
      </div>

      {/* Kept above the legend so Netlify's own bottom-right pill can't cover it on phones */}
      <NetlifyBadge />

      {/* Clean unboxed bottom legend over dark scrim */}
      <div className="mx-auto mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-center text-xs font-medium text-[#f2e8cf]/92 hud-stroke shrink-0">
        <span className="inline-flex items-center gap-1.5">
          <ShieldIcon className="h-3.5 w-3.5 shrink-0" />
          <span>Defender: maze towers &amp; Arrow Rain (Q)</span>
        </span>
        <span aria-hidden="true" className="hidden sm:inline opacity-55">·</span>
        <span className="inline-flex items-center gap-1.5">
          <SwordFlameIcon className="h-3.5 w-3.5 shrink-0" />
          <span>Attacker: send waves &amp; Warhorn Haste (Q)</span>
        </span>
      </div>
    </div>
  );
}
