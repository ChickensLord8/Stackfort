interface TitleOverlayProps {
  onStart: () => void;
  bestWave: number;
}

export function TitleOverlay({ onStart, bestWave }: TitleOverlayProps) {
  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-6 md:p-10">
      {/* Subtle top-to-center contrast scrim without backdrop-filter */}
      <div
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          background:
            'radial-gradient(ellipse 68% 54% at 50% 42%, rgba(20, 26, 17, 0.72) 0%, rgba(16, 22, 14, 0.42) 55%, rgba(12, 22, 26, 0.25) 100%)',
        }}
      />

      <div />

      {/* Centered crest lockup + primary Start CTA over calm diorama framing */}
      <div className="pointer-events-auto mx-auto flex flex-col items-center text-center">
        <svg
          viewBox="0 0 460 116"
          className="w-[330px] sm:w-[440px] md:w-[500px] drop-shadow-[0_10px_22px_rgba(0,0,0,0.65)]"
          role="img"
          aria-label="Stackfort"
        >
          {/* Castle battlement crest silhouette */}
          <g transform="translate(230, 22)">
            <rect x="-44" y="-6" width="88" height="16" rx="2" fill="#8f897e" stroke="#1b1610" strokeWidth="2.5" />
            <rect x="-44" y="-15" width="16" height="11" fill="#a8a194" stroke="#1b1610" strokeWidth="2.5" />
            <rect x="-8" y="-18" width="16" height="14" fill="#d9a643" stroke="#1b1610" strokeWidth="2.5" />
            <rect x="28" y="-15" width="16" height="11" fill="#a8a194" stroke="#1b1610" strokeWidth="2.5" />
            <rect x="-3" y="-29" width="6" height="12" fill="#473624" stroke="#1b1610" strokeWidth="1.8" />
            <path d="M3,-28 L19,-23 L3,-18 Z" fill="#2563eb" stroke="#1b1610" strokeWidth="1.5" strokeLinejoin="round" />
          </g>

          {/* Main layered woodcut display wordmark */}
          <text
            x="230"
            y="95"
            textAnchor="middle"
            fontFamily="'Barlow Condensed', system-ui, sans-serif"
            fontWeight="800"
            fontSize="82"
            letterSpacing="6"
            fill="#1f170f"
            stroke="#1f170f"
            strokeWidth="12"
            strokeLinejoin="round"
          >
            STACKFORT
          </text>
          <text
            x="230"
            y="91"
            textAnchor="middle"
            fontFamily="'Barlow Condensed', system-ui, sans-serif"
            fontWeight="800"
            fontSize="82"
            letterSpacing="6"
            fill="#f5e6bf"
          >
            STACKFORT
          </text>
          {/* Warm brass base slice */}
          <rect x="92" y="102" width="276" height="5" rx="2.5" fill="#d9a13b" stroke="#291d08" strokeWidth="1.6" />
        </svg>

        <p className="mt-2 text-sm sm:text-base font-medium tracking-wide text-[#f0e5cb] hud-stroke">
          Sprite-Stacked Maze Tower Defense
        </p>

        <div className="mt-7 flex flex-col items-center gap-3">
          <button
            type="button"
            data-start="true"
            onClick={onStart}
            className="btn-brass cursor-pointer rounded-md px-10 py-3.5 font-display text-2xl font-extrabold tracking-wider uppercase transition-transform duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#fde047]"
          >
            Start Game
          </button>

          {bestWave > 0 && (
            <div className="text-xs font-medium tracking-wide text-[#f2dfb0] hud-stroke tabular-nums">
              Best Wave Reached: {bestWave}
            </div>
          )}
        </div>
      </div>

      {/* Single flat borderless control-hint line in bottom safe margin */}
      <div className="mx-auto text-center text-xs sm:text-sm font-medium tracking-wide text-[#ede2c8]/90 hud-stroke">
        1–3 Select Tower · Click Place / Inspect · Space Next Wave · F Speed · P Pause · M Mute
      </div>
    </div>
  );
}
