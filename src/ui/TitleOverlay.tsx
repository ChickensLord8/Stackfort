import { ARENA_MAP_ORDER, ARENA_MAPS, MapId } from '../shared/mpRules';
import {
  AccountCrestIcon,
  CrownIcon,
  ScrollVoteIcon,
  ShieldIcon,
  SwordFlameIcon,
  UsersIcon,
} from './Icons';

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
}: TitleOverlayProps) {
  return (
    <div className="pointer-events-none safe-hud fixed inset-0 z-20 flex flex-col justify-between overflow-y-auto p-5 sm:p-8 md:p-10">
      {/* Subtle contrast scrim without backdrop-filter */}
      <div
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          background:
            'radial-gradient(ellipse 72% 60% at 50% 42%, rgba(18, 24, 16, 0.76) 0%, rgba(14, 21, 14, 0.44) 56%, rgba(10, 22, 28, 0.24) 100%)',
        }}
      />

      <div className="flex items-center justify-end shrink-0">
        <button
          type="button"
          data-open-account="true"
          onClick={onOpenAccount}
          className="pointer-events-auto cursor-pointer flex min-h-[40px] items-center gap-2 rounded-lg border border-[#e6b85c]/55 bg-[#1e1710]/88 px-3 py-1.5 text-left transition-colors hover:border-[#fde047] hover:bg-[#332714]"
        >
          <AccountCrestIcon className="h-5 w-5 shrink-0" />
          <div className="leading-tight">
            <div className="max-w-[140px] truncate font-display text-base font-bold tracking-wide text-[#fff3cf]">
              {accountLabel ?? 'Sign in'}
            </div>
            <div className="text-[10px] font-semibold text-[#d9ccb2]">
              {accountRank ?? 'Save Progress'}
            </div>
          </div>
        </button>
      </div>

      {/* Centered crest lockup + Multiplayer & Solo CTAs */}
      <div className="pointer-events-auto mx-auto my-auto flex w-full max-w-[560px] flex-col items-center text-center animate-modal-in">
        <svg
          viewBox="0 0 460 120"
          className="w-[290px] sm:w-[420px] md:w-[490px] drop-shadow-[0_12px_24px_rgba(0,0,0,0.68)]"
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
          {/* Miniature stacked citadel crest */}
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
          <rect x="86" y="104" width="288" height="5" rx="2.5" fill="#d9a13b" stroke="#291d08" strokeWidth="1.6" />
        </svg>

        <p className="mt-2.5 max-w-md text-sm sm:text-base font-medium tracking-wide text-[#f2e8cf] hud-stroke">
          Sprite-stacked 2.5D maze defense · Build winding fortresses or lead the siege
        </p>

        <div className="mt-6 sm:mt-7 flex w-full max-w-[310px] sm:max-w-none flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
          <button
            type="button"
            data-mp="true"
            onClick={onOpenMultiplayer}
            className="btn-brass cursor-pointer flex min-h-[54px] items-center justify-center gap-2.5 rounded-lg px-7 py-3 font-display text-2xl font-extrabold tracking-wider uppercase whitespace-nowrap"
          >
            <UsersIcon className="w-6 h-6 shrink-0" />
            <span>1v1 Multiplayer</span>
          </button>

          <button
            type="button"
            data-start="true"
            onClick={onStartSolo}
            className="btn-slate cursor-pointer flex min-h-[54px] items-center justify-center gap-2.5 rounded-lg px-7 py-3 font-display text-2xl font-bold tracking-wider uppercase whitespace-nowrap"
          >
            <ShieldIcon className="w-6 h-6 shrink-0" />
            <span>Play Solo</span>
          </button>
        </div>

        {/* Live 3-map arena selector (updates animated background immediately) */}
        <div
          className="mt-5 flex flex-wrap items-center justify-center gap-1.5"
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
                className={`cursor-pointer min-h-[36px] rounded-md px-3 py-1 font-display text-sm sm:text-base font-bold tracking-wide transition-colors whitespace-nowrap ${
                  active
                    ? 'border border-[#f2c155] bg-[#4a3714]/90 text-[#fff3c4]'
                    : 'border border-transparent bg-[#1b1610]/65 text-[#e6d7b8]/85 hover:bg-[#2d251b]/85 hover:text-[#fde07a]'
                }`}
              >
                {def.name}
              </button>
            );
          })}
        </div>
        <div className="mt-1.5 text-[11px] font-medium text-[#efe4cb]/82 hud-stroke">
          {ARENA_MAPS[mapId].tagline}
        </div>

        {bestWave > 0 && (
          <div className="mt-3 flex items-center justify-center gap-1.5 text-xs font-bold tracking-wide text-[#f7e2a8] hud-stroke tabular-nums">
            <CrownIcon className="w-4 h-4 shrink-0" />
            <span>Solo best · Wave {bestWave}</span>
          </div>
        )}

        <button
          type="button"
          data-open-survey="true"
          onClick={onOpenSurvey}
          className="mt-4 cursor-pointer inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-[#e6b85c]/55 bg-[#201911]/88 px-4 py-1.5 font-display text-base font-bold tracking-wide text-[#fff0c2] transition-colors hover:border-[#fde047] hover:bg-[#3a2c16]"
        >
          <ScrollVoteIcon className="w-4 h-4 shrink-0" />
          <span>Vote Next Feature</span>
        </button>
      </div>

      {/* Unboxed quiet controls legend */}
      <div className="mx-auto mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-center text-xs sm:text-sm font-medium tracking-wide text-[#efe4cb]/92 hud-stroke shrink-0">
        <span className="inline-flex items-center gap-1.5">
          <ShieldIcon className="w-4 h-4 shrink-0" />
          <span>Defender: maze towers &amp; Arrow Rain (Q)</span>
        </span>
        <span aria-hidden="true" className="hidden sm:inline opacity-60">·</span>
        <span className="inline-flex items-center gap-1.5">
          <SwordFlameIcon className="w-4 h-4 shrink-0" />
          <span>Attacker: send waves &amp; Warhorn Haste (Q)</span>
        </span>
      </div>
    </div>
  );
}
