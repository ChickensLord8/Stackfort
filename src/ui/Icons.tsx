import { TowerType } from '../types';

/**
 * Stackfort Classic Heraldic Icon Suite
 * Hand-crafted beveled enamel, antique brass, wrought steel, and faceted gemstone SVG emblems.
 * Designed for crisp silhouette legibility from 14px HUD badges to 48px showcase crests.
 */

/* -------------------------------------------------------------------------- */
/*  Resource & Combat Emblems                                                 */
/* -------------------------------------------------------------------------- */

export function HeartIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="sf-heart-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fff2b2" />
          <stop offset="48%" stopColor="#d99a2b" />
          <stop offset="100%" stopColor="#7a4c0a" />
        </linearGradient>
        <radialGradient id="sf-heart-ruby" cx="35%" cy="30%" r="72%">
          <stop offset="0%" stopColor="#ff948a" />
          <stop offset="32%" stopColor="#e5352d" />
          <stop offset="72%" stopColor="#a31614" />
          <stop offset="100%" stopColor="#5e0a09" />
        </radialGradient>
      </defs>
      {/* Antique gold filigree bezel */}
      <path
        d="M12 21.8C10.5 20.8 2.2 15.2 2.2 8.7 2.2 5.3 4.8 2.9 7.8 2.9c1.8 0 3.2.9 4.2 2.3 1-1.4 2.4-2.3 4.2-2.3 3 0 5.6 2.4 5.6 5.8 0 6.5-8.3 12.1-9.8 13.1z"
        fill="url(#sf-heart-gold)"
        stroke="#211108"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      {/* Inset faceted ruby */}
      <path
        d="M12 19.6c-1.4-1-7.8-5.5-7.8-10.7 0-2.4 1.8-4.1 3.8-4.1 1.6 0 2.9 1 4 2.5 1.1-1.5 2.4-2.5 4-2.5 2 0 3.8 1.7 3.8 4.1 0 5.2-6.4 9.7-7.8 10.7z"
        fill="url(#sf-heart-ruby)"
        stroke="#4d0907"
        strokeWidth="0.9"
        strokeLinejoin="round"
      />
      {/* Facet planes */}
      <polygon points="12,7.6 15.8,6.2 17.8,9.4 12,13.2" fill="#ff7369" opacity="0.22" />
      <polygon points="12,13.2 17.8,9.4 12,19" fill="#4f0706" opacity="0.34" />
      <polygon points="12,13.2 6.2,9.4 12,19" fill="#6b0a08" opacity="0.2" />
      {/* Crown specular glint */}
      <path
        d="M6.4 8.6c.1-1.5 1.2-2.6 2.7-2.6"
        fill="none"
        stroke="#fff0ec"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle cx="6.2" cy="10.8" r="0.7" fill="#ffd9d4" opacity="0.85" />
    </svg>
  );
}

export function CoinIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="sf-coin-side" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#693e05" />
          <stop offset="42%" stopColor="#b87612" />
          <stop offset="100%" stopColor="#593303" />
        </linearGradient>
        <linearGradient id="sf-coin-rim" x1="0.1" y1="0" x2="0.9" y2="1">
          <stop offset="0%" stopColor="#fff3b5" />
          <stop offset="45%" stopColor="#e8a92c" />
          <stop offset="82%" stopColor="#a86b0e" />
          <stop offset="100%" stopColor="#734505" />
        </linearGradient>
        <radialGradient id="sf-coin-field" cx="38%" cy="32%" r="68%">
          <stop offset="0%" stopColor="#d9941c" />
          <stop offset="68%" stopColor="#b5710e" />
          <stop offset="100%" stopColor="#854e06" />
        </radialGradient>
      </defs>
      {/* Struck coin thickness & milling */}
      <ellipse cx="12" cy="13.2" rx="9.2" ry="8.4" fill="url(#sf-coin-side)" stroke="#241403" strokeWidth="1.5" />
      <path d="M5.5 17.5v1.6M8.2 19.3v1.6M12 20v1.6M15.8 19.3v1.6M18.5 17.5v1.6" stroke="#4f2d04" strokeWidth="1.1" strokeLinecap="round" />
      {/* Coin face */}
      <ellipse cx="12" cy="10.9" rx="9.1" ry="8.4" fill="url(#sf-coin-rim)" stroke="#241403" strokeWidth="1.5" />
      <ellipse cx="12" cy="10.9" rx="6.5" ry="5.9" fill="url(#sf-coin-field)" stroke="#6e4206" strokeWidth="0.9" />
      {/* Beaded inner ring */}
      <ellipse
        cx="12"
        cy="10.9"
        rx="7.6"
        ry="6.95"
        fill="none"
        stroke="#fff3b8"
        strokeWidth="0.95"
        strokeDasharray="1.1 1.75"
        opacity="0.88"
      />
      {/* Embossed heraldic crown relief */}
      <path
        d="M8.3 13.4l.7-4.4 1.9 1.6 1.1-2.5 1.1 2.5 1.9-1.6.7 4.4z"
        fill="#ffefb0"
        stroke="#633a05"
        strokeWidth="0.85"
        strokeLinejoin="round"
      />
      <rect x="8.3" y="13.2" width="7.4" height="1.2" rx="0.5" fill="#fff6cf" stroke="#633a05" strokeWidth="0.7" />
      {/* Top arc glint */}
      <path d="M6.4 7.1A7.6 7 0 0 1 13.8 4.2" fill="none" stroke="#fffbe6" strokeWidth="1.2" strokeLinecap="round" opacity="0.9" />
    </svg>
  );
}

export function EssenceIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="sf-ess-iron" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#85746a" />
          <stop offset="50%" stopColor="#4a3c35" />
          <stop offset="100%" stopColor="#261b17" />
        </linearGradient>
        <linearGradient id="sf-ess-shard" x1="0.2" y1="0" x2="0.8" y2="1">
          <stop offset="0%" stopColor="#fff7b8" />
          <stop offset="35%" stopColor="#ffaa33" />
          <stop offset="72%" stopColor="#e04314" />
          <stop offset="100%" stopColor="#7a1608" />
        </linearGradient>
      </defs>
      {/* Wrought-iron brazier prongs */}
      <path
        d="M7.6 15.6L3.8 13l1.2-2.6 2.8.8M16.4 15.6l3.8-2.6-1.2-2.6-2.8.8"
        fill="url(#sf-ess-iron)"
        stroke="#1c0d08"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <path d="M9 18.8h6l-1.5 2.4h-3z" fill="url(#sf-ess-iron)" stroke="#1c0d08" strokeWidth="1.2" strokeLinejoin="round" />
      {/* Faceted ember soul crystal */}
      <polygon
        points="12,1.8 18.8,10.8 12,20.2 5.2,10.8"
        fill="url(#sf-ess-shard)"
        stroke="#2a0d05"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      {/* Crystal facets */}
      <polygon points="12,2.6 18,10.8 12,11.6" fill="#fff1a6" opacity="0.52" />
      <polygon points="12,11.6 18,10.8 12,19.2" fill="#821808" opacity="0.46" />
      <polygon points="12,11.6 6,10.8 12,19.2" fill="#bd2f0f" opacity="0.28" />
      <polygon points="12,5.6 14.8,10.8 12,14.8 9.2,10.8" fill="#fffbe0" opacity="0.92" />
      <circle cx="12" cy="10.4" r="1.4" fill="#ffffff" />
    </svg>
  );
}

export function WaveHornIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="sf-horn-body" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff4cf" />
          <stop offset="32%" stopColor="#e3b149" />
          <stop offset="72%" stopColor="#b06f18" />
          <stop offset="100%" stopColor="#693c08" />
        </linearGradient>
        <linearGradient id="sf-horn-bell" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#6b3e0d" />
          <stop offset="100%" stopColor="#261204" />
        </linearGradient>
      </defs>
      {/* Carrying strap arc */}
      <path d="M5.5 14.5C7 9.5 10.5 7 13.8 8.2" fill="none" stroke="#6e3a18" strokeWidth="1.2" strokeLinecap="round" strokeDasharray="1.8 1.5" />
      {/* Carved mouthpiece & sweeping warhorn */}
      <path
        d="M2.6 13.9c0-.8.6-1.4 1.4-1.4h.8c3.6-.1 7.2-1.8 11-6.5v12.2c-3.8-2.6-7.4-2.8-11-2.6H4a1.4 1.4 0 0 1-1.4-1.4z"
        fill="url(#sf-horn-body)"
        stroke="#241305"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      {/* Specular highlight spine */}
      <path d="M5 13.2c3.2-.2 6.5-1.6 9.8-4.8" fill="none" stroke="#fff7d6" strokeWidth="1.1" strokeLinecap="round" opacity="0.85" />
      {/* Riveted leather grip bands */}
      <path d="M6.4 12.1v3.7M8.5 11.4v4.3M10.7 10.2v5.4" stroke="#5c2f10" strokeWidth="1.35" strokeLinecap="round" />
      <circle cx="8.5" cy="13.5" r="0.5" fill="#fde68a" />
      {/* Engraved bell opening */}
      <ellipse cx="16" cy="12.1" rx="2.3" ry="6.2" fill="url(#sf-horn-bell)" stroke="#241305" strokeWidth="1.45" />
      <ellipse cx="16" cy="12.1" rx="2.2" ry="6" fill="none" stroke="#f5cb6c" strokeWidth="0.7" opacity="0.65" />
      <ellipse cx="16.3" cy="12.1" rx="1.1" ry="3.8" fill="#1c0d04" />
      {/* Crisp sound resonance arcs */}
      <path d="M19.5 8.8a4.9 4.9 0 0 1 0 6.6" fill="none" stroke="#fff3b5" strokeWidth="1.45" strokeLinecap="round" />
      <path d="M21.4 6.6a7.7 7.7 0 0 1 0 11" fill="none" stroke="#f5b841" strokeWidth="1.35" strokeLinecap="round" opacity="0.9" />
    </svg>
  );
}

export function RouteIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="sf-route-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fff0b5" />
          <stop offset="100%" stopColor="#c48a28" />
        </linearGradient>
        <linearGradient id="sf-route-flag" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#60a5fa" />
          <stop offset="100%" stopColor="#1d4ed8" />
        </linearGradient>
      </defs>
      {/* Carved parchment compass line */}
      <path
        d="M4.8 18.6h5.8a2.9 2.9 0 0 0 0-5.8H9.4a2.9 2.9 0 0 1 0-5.8h7.4"
        fill="none"
        stroke="#1e150b"
        strokeWidth="4.6"
        strokeLinecap="round"
      />
      <path
        d="M4.8 18.6h5.8a2.9 2.9 0 0 0 0-5.8H9.4a2.9 2.9 0 0 1 0-5.8h7.4"
        fill="none"
        stroke="#f7df99"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeDasharray="2.8 2.6"
      />
      {/* Spawn ember portal medallion */}
      <circle cx="4.8" cy="18.6" r="3.4" fill="#ea580c" stroke="#240e04" strokeWidth="1.4" />
      <circle cx="4.8" cy="18.6" r="1.4" fill="#fef08a" />
      {/* Keep pennant mast & brass finial */}
      <line x1="17.8" y1="3.4" x2="17.8" y2="11.2" stroke="url(#sf-route-gold)" strokeWidth="2" strokeLinecap="round" />
      <circle cx="17.8" cy="3.1" r="1.1" fill="#fff0b5" stroke="#422a06" strokeWidth="0.7" />
      <path d="M18.4 4l4.4 2-4.4 2.2z" fill="url(#sf-route-flag)" stroke="#10203b" strokeWidth="1" strokeLinejoin="round" />
    </svg>
  );
}

export function ClockIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="sf-clk-brass" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#945c10" />
          <stop offset="35%" stopColor="#fae08c" />
          <stop offset="68%" stopColor="#d49328" />
          <stop offset="100%" stopColor="#6b3e06" />
        </linearGradient>
        <linearGradient id="sf-clk-sand" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff0a6" />
          <stop offset="100%" stopColor="#d4811a" />
        </linearGradient>
        <linearGradient id="sf-clk-glass" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#bfe8ff" stopOpacity="0.45" />
          <stop offset="50%" stopColor="#e8f8ff" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#7db8d9" stopOpacity="0.35" />
        </linearGradient>
      </defs>
      {/* Turned brass side columns */}
      <line x1="6.4" y1="5" x2="6.4" y2="19" stroke="url(#sf-clk-brass)" strokeWidth="1.9" />
      <line x1="17.6" y1="5" x2="17.6" y2="19" stroke="url(#sf-clk-brass)" strokeWidth="1.9" />
      {/* Blown glass bulbs (symmetrical) */}
      <path
        d="M8 5h8c0 3.7-2.2 5.3-3.2 7 1 1.7 3.2 3.3 3.2 7H8c0-3.7 2.2-5.3 3.2-7C10.2 10.3 8 8.7 8 5z"
        fill="url(#sf-clk-glass)"
        stroke="#241506"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      {/* Upper & lower golden sand + stream */}
      <path d="M9.3 7.6h5.4L12 11.4z" fill="url(#sf-clk-sand)" />
      <path d="M8.8 18.4l3.2-3.5 3.2 3.5z" fill="url(#sf-clk-sand)" />
      <line x1="12" y1="11.4" x2="12" y2="15.2" stroke="#ffe57d" strokeWidth="1.2" strokeDasharray="1.4 0.9" />
      {/* Glass sheen highlight */}
      <path d="M9.2 6.2c.1 2 1 3.3 1.7 4.2" fill="none" stroke="#ffffff" strokeWidth="0.9" strokeLinecap="round" opacity="0.7" />
      {/* Ornamented brass end plates */}
      <rect x="4.5" y="2.4" width="15" height="2.8" rx="1.2" fill="url(#sf-clk-brass)" stroke="#241506" strokeWidth="1.35" />
      <rect x="4.5" y="18.8" width="15" height="2.8" rx="1.2" fill="url(#sf-clk-brass)" stroke="#241506" strokeWidth="1.35" />
    </svg>
  );
}

export function UnitsIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="sf-unit-steel" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f8fafc" />
          <stop offset="50%" stopColor="#94a3b8" />
          <stop offset="100%" stopColor="#475569" />
        </linearGradient>
        <linearGradient id="sf-unit-helm" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f08354" />
          <stop offset="55%" stopColor="#bd4620" />
          <stop offset="100%" stopColor="#6b1d0b" />
        </linearGradient>
      </defs>
      {/* Crossed halberds / spears */}
      <path d="M5 19L19.5 4.5M19 19L4.5 4.5" stroke="#6b4020" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M3.2 3.2l4.4 1.3-3.1 3.1zM20.8 3.2l-4.4 1.3 3.1 3.1z" fill="url(#sf-unit-steel)" stroke="#1b222c" strokeWidth="1" strokeLinejoin="round" />
      {/* Plume */}
      <path d="M12 3.5c2.8 0 4.5 1.8 4 3.8-1.8-.3-3-.4-4-1.2-1 .8-2.2.9-4 1.2-.5-2 1.2-3.8 4-3.8z" fill="#ef4444" stroke="#2e0c09" strokeWidth="1.1" strokeLinejoin="round" />
      {/* Knight war-helm */}
      <path
        d="M12 6.8a5 5 0 0 1 5 5v3.8l-5 2.7-5-2.7v-3.8a5 5 0 0 1 5-5z"
        fill="url(#sf-unit-helm)"
        stroke="#241008"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      {/* Brass visor & nasal bar */}
      <path d="M8.5 11.4h7v2.4h-7z" fill="#1e1410" stroke="#f5cb6c" strokeWidth="0.9" />
      <path d="M12 9.4v7" stroke="#f5cb6c" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

export function ShieldIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="sf-shd-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fff3b5" />
          <stop offset="48%" stopColor="#d99a26" />
          <stop offset="100%" stopColor="#7a4c08" />
        </linearGradient>
        <linearGradient id="sf-shd-blue" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#60a5fa" />
          <stop offset="46%" stopColor="#2563eb" />
          <stop offset="100%" stopColor="#172f73" />
        </linearGradient>
      </defs>
      {/* Gold-trimmed outer heater shield */}
      <path
        d="M12 2l8.6 3.3v6.2c0 5.5-3.7 9-8.6 10.6-4.9-1.6-8.6-5.1-8.6-10.6V5.3L12 2z"
        fill="url(#sf-shd-gold)"
        stroke="#1a1207"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      {/* Royal sapphire inset field */}
      <path
        d="M12 4l6.5 2.5v4.9c0 4.3-2.8 7.1-6.5 8.5-3.7-1.4-6.5-4.2-6.5-8.5V6.5L12 4z"
        fill="url(#sf-shd-blue)"
        stroke="#0f1e47"
        strokeWidth="0.9"
        strokeLinejoin="round"
      />
      {/* Quarter shadow split */}
      <path d="M12 4l6.5 2.5v4.9c0 4.3-2.8 7.1-6.5 8.5V4z" fill="#091538" opacity="0.28" />
      {/* Raised brass heraldic cross & center boss */}
      <path d="M12 5.4v12.8M7.1 10.8h9.8" stroke="#fde068" strokeWidth="2.3" strokeLinecap="round" />
      <path d="M12 5.4v12.8M7.1 10.8h9.8" stroke="#784a06" strokeWidth="0.65" strokeLinecap="round" opacity="0.55" />
      <circle cx="12" cy="10.8" r="2.2" fill="url(#sf-shd-gold)" stroke="#4f2f04" strokeWidth="0.9" />
      <circle cx="11.3" cy="10.1" r="0.6" fill="#fffbe0" />
    </svg>
  );
}

export function SwordFlameIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="sf-swf-blade" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="45%" stopColor="#cbd5e1" />
          <stop offset="100%" stopColor="#475569" />
        </linearGradient>
        <linearGradient id="sf-swf-fire" x1="0" y1="1" x2="0.8" y2="0">
          <stop offset="0%" stopColor="#b91c1c" />
          <stop offset="45%" stopColor="#f97316" />
          <stop offset="85%" stopColor="#fde047" />
          <stop offset="100%" stopColor="#fff7cc" />
        </linearGradient>
        <linearGradient id="sf-swf-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fff0a6" />
          <stop offset="100%" stopColor="#a16207" />
        </linearGradient>
      </defs>
      {/* Roaring flame wreath */}
      <path
        d="M9.2 14.8C6.6 10.2 8.9 5.8 12.6 3.8c.5 1.8 1.4 2.3 2.4 1.7-.1-1.7.9-3 2.5-3.5 1.2 3.1 1.3 6.8-.9 9.7-1.6 2-4.1 3-7.4 3.1z"
        fill="url(#sf-swf-fire)"
        stroke="#361005"
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
      {/* Broadsword blade extending crisply beyond flame with center fuller */}
      <path
        d="M7.4 16.5L19.4 3.8l2.6-.9-.9 2.6L8.7 17.8z"
        fill="url(#sf-swf-blade)"
        stroke="#1b1a1e"
        strokeWidth="1.35"
        strokeLinejoin="round"
      />
      <line x1="9.4" y1="15.6" x2="18.6" y2="6.4" stroke="#475569" strokeWidth="0.9" />
      <line x1="8.7" y1="15.3" x2="18.2" y2="5.1" stroke="#ffffff" strokeWidth="0.7" opacity="0.75" />
      {/* Swept antique gold crossguard */}
      <path
        d="M5 13.1c1.7 1.7 4.1 4.1 5.7 5.7l-1.1 1.1c-1.8-1.4-4.3-3.9-5.7-5.7z"
        fill="url(#sf-swf-gold)"
        stroke="#2b1804"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      {/* Leather grip & jeweled pommel */}
      <path d="M6.7 17.3l-3 3" stroke="#5c2f14" strokeWidth="2.9" strokeLinecap="round" />
      <path d="M6.1 17.9l-1.7 1.7" stroke="#b06936" strokeWidth="1" strokeLinecap="round" strokeDasharray="0.9 1.2" />
      <circle cx="3.5" cy="20.5" r="1.85" fill="url(#sf-swf-gold)" stroke="#2b1804" strokeWidth="1" />
      <circle cx="3.5" cy="20.5" r="0.75" fill="#ef4444" />
    </svg>
  );
}

export function BarrageIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      {/* Ground target rune rings */}
      <ellipse cx="12.5" cy="18.8" rx="9.2" ry="3.2" fill="#ea580c" fillOpacity="0.28" stroke="#fb923c" strokeWidth="1.4" strokeDasharray="2.6 1.8" />
      <ellipse cx="12.5" cy="18.8" rx="4.6" ry="1.5" fill="#fde047" fillOpacity="0.7" stroke="#f97316" strokeWidth="0.9" />
      {/* Three descending flaming arrows fanned across the target */}
      <g strokeLinecap="round" strokeLinejoin="round">
        {/* Left */}
        <path d="M3 5.2l4.8 11.2" stroke="#2d0f04" strokeWidth="3.2" />
        <path d="M3 5.2l4.8 11.2" stroke="#fef08a" strokeWidth="1.5" />
        <polygon points="8.6,17.8 5.2,15.1 8.6,14" fill="#f97316" stroke="#2d0f04" strokeWidth="0.95" />
        <path d="M2.2 6.6L3.6 3.5l1.6 2.3z" fill="#ef4444" stroke="#2d0f04" strokeWidth="0.8" />
        {/* Center */}
        <path d="M10.2 2.4l2.4 13.8" stroke="#2d0f04" strokeWidth="3.4" />
        <path d="M10.2 2.4l2.4 13.8" stroke="#fff7c2" strokeWidth="1.6" />
        <polygon points="12.9,17.9 10.3,14.8 14.1,14.3" fill="#dc2626" stroke="#2d0f04" strokeWidth="0.95" />
        <path d="M9.1 3.8l1.1-2.5 1.8 2.1z" fill="#fde047" stroke="#2d0f04" strokeWidth="0.8" />
        {/* Right */}
        <path d="M19.8 4.4l-2.8 11.6" stroke="#2d0f04" strokeWidth="3.2" />
        <path d="M19.8 4.4l-2.8 11.6" stroke="#fef08a" strokeWidth="1.5" />
        <polygon points="16.5,17.6 15.1,14.1 18.8,14.9" fill="#f97316" stroke="#2d0f04" strokeWidth="0.95" />
        <path d="M18.3 5.4l1.9-2.4.9 2.7z" fill="#ef4444" stroke="#2d0f04" strokeWidth="0.8" />
      </g>
    </svg>
  );
}

/* -------------------------------------------------------------------------- */
/*  Isometric 2.5D Tower Diorama Miniatures                                   */
/* -------------------------------------------------------------------------- */

export function TowerIcon({ type, className = 'w-9 h-9' }: { type: TowerType; className?: string }) {
  if (type === TowerType.Archer) {
    return (
      <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
        <defs>
          <linearGradient id="sf-tw-a-roof-l" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#df5f48" />
            <stop offset="100%" stopColor="#9c3222" />
          </linearGradient>
          <linearGradient id="sf-tw-a-wood-l" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#c48249" />
            <stop offset="100%" stopColor="#855127" />
          </linearGradient>
          <linearGradient id="sf-tw-a-brass" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#fff3b5" />
            <stop offset="100%" stopColor="#d18e24" />
          </linearGradient>
        </defs>
        <ellipse cx="20" cy="34" rx="13.2" ry="4" fill="#0f0a06" opacity="0.6" />
        {/* Dressed ashlar stone plinth */}
        <path d="M8.5 27.2L20 32.8l11.5-5.6v4.6L20 37.2 8.5 31.8z" fill="#757065" stroke="#18120c" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M20 32.8l11.5-5.6v4.6L20 37.2z" fill="#524d46" stroke="#18120c" strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M12.8 29.3v4.4M26.5 29.5v4.3" stroke="#2a241d" strokeWidth="0.9" opacity="0.6" />
        {/* Timber watch body with cross bracing */}
        <path d="M11 18.2l9 4.4 9-4.4v9.4L20 32l-9-4.4z" fill="url(#sf-tw-a-wood-l)" stroke="#18120c" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M20 22.6l9-4.4v9.4L20 32z" fill="#6b4222" stroke="#18120c" strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M11 20.5l9 9.5M11 26.8l9-4.2M29 20.5l-9 9.5" stroke="#422611" strokeWidth="0.95" opacity="0.7" />
        {/* Crimson shingled roof platform */}
        <path d="M7 15.2L20 8.6l13 6.6-13 6.6z" fill="url(#sf-tw-a-roof-l)" stroke="#18120c" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M7 15.2v3.3L20 25.1v-3.3z" fill="#9c3222" stroke="#18120c" strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M20 21.8v3.3l13-6.6v-3.3z" fill="#6e2116" stroke="#18120c" strokeWidth="1.4" strokeLinejoin="round" />
        {/* Corner brass bosses */}
        <circle cx="9.2" cy="17.8" r="1" fill="#fde68a" />
        <circle cx="30.8" cy="17.8" r="1" fill="#d99a26" />
        {/* Rotating brass ballista */}
        <path d="M12 12.6c4.8-4.2 11.4-4.2 16 0" fill="none" stroke="url(#sf-tw-a-brass)" strokeWidth="2.9" strokeLinecap="round" />
        <line x1="12.6" y1="12.6" x2="27.4" y2="12.6" stroke="#fff7df" strokeWidth="0.95" opacity="0.85" />
        <line x1="20" y1="5.6" x2="20" y2="16.4" stroke="#fff3c4" strokeWidth="2.1" strokeLinecap="round" />
        <polygon points="20,3.2 17.2,8.1 22.8,8.1" fill="#f1f5f9" stroke="#181c22" strokeWidth="1.1" strokeLinejoin="round" />
      </svg>
    );
  }
  if (type === TowerType.Mortar) {
    return (
      <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
        <defs>
          <linearGradient id="sf-tw-m-copper" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#f2aa6b" />
            <stop offset="55%" stopColor="#c9712e" />
            <stop offset="100%" stopColor="#7a3b11" />
          </linearGradient>
          <linearGradient id="sf-tw-m-iron" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#6c7785" />
            <stop offset="48%" stopColor="#39404a" />
            <stop offset="100%" stopColor="#1b2026" />
          </linearGradient>
        </defs>
        <ellipse cx="20" cy="34" rx="14.2" ry="4.1" fill="#0d0a08" opacity="0.62" />
        {/* Heavy masonry octagon base */}
        <path d="M6.8 24.4L20 30.8l13.2-6.4v6.2L20 36.8 6.8 30.6z" fill="#68635b" stroke="#161310" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M20 30.8l13.2-6.4v6.2L20 36.8z" fill="#46423d" stroke="#161310" strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M12.5 27.3v5.4M26.5 27.7v5.2" stroke="#24211d" strokeWidth="0.9" opacity="0.6" />
        {/* Riveted copper bastion collar */}
        <path d="M9 19l11-5.2L31 19l-11 5.3z" fill="#eb9f5c" stroke="#1a120c" strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M9 19l11 5.3v5.2L9 24.2z" fill="url(#sf-tw-m-copper)" stroke="#1a120c" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M20 24.3L31 19v5.2L20 29.5z" fill="#8c4718" stroke="#1a120c" strokeWidth="1.4" strokeLinejoin="round" />
        <circle cx="12.5" cy="24.2" r="0.9" fill="#ffe6b8" />
        <circle cx="16.8" cy="26.3" r="0.9" fill="#ffe6b8" />
        <circle cx="24" cy="25.8" r="0.9" fill="#d99a5b" />
        {/* Heavy cast-iron cannon barrel */}
        <path d="M12.8 19.6l9.2-12 8.4 6-9.2 12z" fill="url(#sf-tw-m-iron)" stroke="#121417" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M14.8 17.8L22.6 7.5" stroke="#9aa7b8" strokeWidth="2.1" strokeLinecap="round" opacity="0.7" />
        {/* Gold muzzle ring & ignition spark */}
        <ellipse cx="26.3" cy="10.9" rx="4.4" ry="2.9" transform="rotate(35 26.3 10.9)" fill="#16181c" stroke="#f5c453" strokeWidth="1.9" />
        <circle cx="30.6" cy="6.2" r="3" fill="#fb923c" />
        <circle cx="30.6" cy="6.2" r="1.4" fill="#fef9c3" />
      </svg>
    );
  }
  if (type === TowerType.Arc) {
    return (
      <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
        <defs>
          <radialGradient id="sf-tw-t-orb" cx="35%" cy="32%" r="70%">
            <stop offset="0%" stopColor="#ecfeff" />
            <stop offset="40%" stopColor="#a78bfa" />
            <stop offset="85%" stopColor="#5b21b6" />
            <stop offset="100%" stopColor="#2e1065" />
          </radialGradient>
        </defs>
        <ellipse cx="20" cy="34" rx="13.2" ry="4" fill="#0f0a1d" opacity="0.62" />
        {/* Gunmetal arcane plinth */}
        <path d="M8.8 26.5L20 31.9l11.2-5.4v4.9L20 36.8 8.8 31.4z" fill="#525c6b" stroke="#12151f" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M20 31.9l11.2-5.4v4.9L20 36.8z" fill="#353d4a" stroke="#12151f" strokeWidth="1.4" strokeLinejoin="round" />
        {/* Central iron core mast */}
        <rect x="17.8" y="12.5" width="4.4" height="14.5" fill="#374151" stroke="#12151f" strokeWidth="1.2" />
        {/* Copper & violet induction rings */}
        <ellipse cx="20" cy="24.2" rx="8.8" ry="3.2" fill="#d4843d" stroke="#261306" strokeWidth="1.4" />
        <ellipse cx="20" cy="23.4" rx="6.8" ry="2" fill="none" stroke="#ffe0a3" strokeWidth="0.9" opacity="0.7" />
        <ellipse cx="20" cy="19.6" rx="7" ry="2.6" fill="#7c3aed" stroke="#1d1038" strokeWidth="1.4" />
        <ellipse cx="20" cy="15.4" rx="5.3" ry="2.1" fill="#d4843d" stroke="#261306" strokeWidth="1.3" />
        {/* Glowing Tesla discharge sphere */}
        <circle cx="20" cy="9.6" r="5.9" fill="url(#sf-tw-t-orb)" stroke="#1e1b4b" strokeWidth="1.6" />
        <circle cx="18.2" cy="7.8" r="2.1" fill="#ecfeff" opacity="0.92" />
        {/* Twin crackling arcs */}
        <path d="M12.2 7.8L8.4 11.4l2.6.9-2.2 3.3M27.8 7.8l3.8 3.6-2.6.9 2.2 3.3" fill="none" stroke="#67e8f9" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="sf-tw-f-gem" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#e0f7ff" />
          <stop offset="45%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#0369a1" />
        </linearGradient>
      </defs>
      <ellipse cx="20" cy="34" rx="12.8" ry="3.8" fill="#0b1721" opacity="0.6" />
      {/* Frosted slate plinth */}
      <path d="M9.4 26.5L20 31.6l10.6-5.1v4.9L20 36.6 9.4 31.4z" fill="#5e768a" stroke="#121b24" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M20 31.6l10.6-5.1v4.9L20 36.6z" fill="#3f5263" stroke="#121b24" strokeWidth="1.4" strokeLinejoin="round" />
      {/* Ice deck */}
      <path d="M10.2 25L20 20.4l9.8 4.6-9.8 4.6z" fill="#c7efff" stroke="#162938" strokeWidth="1.4" strokeLinejoin="round" />
      {/* Orbiting crystal shards */}
      <polygon points="8.2,14.8 11.4,11.2 12.2,17" fill="#7dd3fc" stroke="#0d2538" strokeWidth="1.2" strokeLinejoin="round" />
      <polygon points="31.8,15.6 28.6,12 28,18.2" fill="#7dd3fc" stroke="#0d2538" strokeWidth="1.2" strokeLinejoin="round" />
      {/* Faceted sapphire obelisk */}
      <polygon points="20,2.8 27.6,14.2 20,25.6 12.4,14.2" fill="url(#sf-tw-f-gem)" stroke="#0d2538" strokeWidth="1.6" strokeLinejoin="round" />
      <polygon points="20,2.8 27.6,14.2 20,16" fill="#bae6fd" opacity="0.7" />
      <polygon points="20,16 27.6,14.2 20,25.6" fill="#0369a1" opacity="0.75" />
      <polygon points="20,6 23.2,14.2 20,19.8 16.8,14.2" fill="#f0faff" />
    </svg>
  );
}

/* -------------------------------------------------------------------------- */
/*  Classic Miniature Invader Unit Portraits (All 12 Enemy Types)             */
/* -------------------------------------------------------------------------- */

export function EnemyUnitIcon({ type, className = 'w-9 h-9' }: { type: string; className?: string }) {
  if (type === 'swarmer') {
    return (
      <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
        <defs>
          <radialGradient id="sf-eu-sw-a" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#ff8b78" />
            <stop offset="55%" stopColor="#d93829" />
            <stop offset="100%" stopColor="#7a130b" />
          </radialGradient>
        </defs>
        <ellipse cx="18.5" cy="30.8" rx="14" ry="3.8" fill="#100807" opacity="0.56" />
        {/* Back crawler */}
        <path d="M9 17.5c-1-3 1-5 3.2-5M9.5 27.5l-2.5 2.5M19 28l1.2 2.4" stroke="#220b09" strokeWidth="1.5" strokeLinecap="round" />
        <ellipse cx="14.8" cy="23.4" rx="8.2" ry="6.2" fill="#a8261c" stroke="#220b09" strokeWidth="1.6" />
        <path d="M9.8 21.8a7 4.2 0 0 1 10 0" fill="none" stroke="#ff9d8c" strokeWidth="1.1" opacity="0.6" />
        {/* Front crawler */}
        <path d="M22.8 12l2-4.6M28.8 12.6l2.6-4.1M19.5 25.4l-2 2.8M31 24.5l2.5 2.8" stroke="#210b09" strokeWidth="1.6" strokeLinecap="round" />
        <ellipse cx="25.2" cy="20.2" rx="8.4" ry="6.5" fill="url(#sf-eu-sw-a)" stroke="#210b09" strokeWidth="1.7" />
        <ellipse cx="24" cy="17.2" rx="4.5" ry="2.2" fill="#ffc4b8" opacity="0.58" />
        <circle cx="29" cy="18.4" r="1.9" fill="#fde047" stroke="#240c06" strokeWidth="0.9" />
        <circle cx="23.8" cy="19.3" r="1.5" fill="#fde047" stroke="#240c06" strokeWidth="0.8" />
      </svg>
    );
  }
  if (type === 'raider') {
    return (
      <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
        <defs>
          <linearGradient id="sf-eu-rd-steel" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#e2e8f0" />
            <stop offset="60%" stopColor="#8591a1" />
            <stop offset="100%" stopColor="#424a54" />
          </linearGradient>
          <linearGradient id="sf-eu-rd-shield" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#fff0a6" />
            <stop offset="55%" stopColor="#d99a26" />
            <stop offset="100%" stopColor="#7a4c08" />
          </linearGradient>
        </defs>
        <ellipse cx="20" cy="33.4" rx="11.8" ry="3.6" fill="#100908" opacity="0.58" />
        <rect x="12" y="15.5" width="15" height="15.5" rx="4.2" fill="#b84b26" stroke="#241008" strokeWidth="1.7" />
        <rect x="12.8" y="21.5" width="13.4" height="2.8" fill="#4f2614" />
        <circle cx="19.5" cy="22.9" r="1.2" fill="#f5cb6c" />
        {/* Plumed helm */}
        <path d="M19.5 4.2c4.8-.2 6.8 3.6 5.2 6-2.6.5-5 .2-6.2-1.6z" fill="#e11d48" stroke="#2b090f" strokeWidth="1.25" strokeLinejoin="round" />
        <circle cx="19.5" cy="13.2" r="5.7" fill="url(#sf-eu-rd-steel)" stroke="#181c22" strokeWidth="1.7" />
        <rect x="15" y="11.9" width="9" height="2.5" rx="1" fill="#181c22" />
        <circle cx="17.5" cy="13.1" r="0.95" fill="#fde047" />
        <circle cx="21.5" cy="13.1" r="0.95" fill="#fde047" />
        {/* Gilt kite shield */}
        <path d="M23.2 15.8l8.6 2.1v7.4c0 3.4-2.4 5.4-4.3 6.5-1.9-1.1-4.3-3.1-4.3-6.5v-7.4z" fill="url(#sf-eu-rd-shield)" stroke="#261705" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M27.5 18.2v10.2M24.8 21.8h5.4" stroke="#fff6cf" strokeWidth="1.25" strokeLinecap="round" />
      </svg>
    );
  }
  if (type === 'tank') {
    return (
      <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
        <defs>
          <linearGradient id="sf-eu-tk-hull" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#93a1b0" />
            <stop offset="55%" stopColor="#586370" />
            <stop offset="100%" stopColor="#2f363e" />
          </linearGradient>
        </defs>
        <ellipse cx="20" cy="33.8" rx="15" ry="4" fill="#0d0f12" opacity="0.62" />
        {/* Heavy iron treads */}
        <rect x="5.8" y="23.5" width="28.4" height="8.2" rx="4.1" fill="#252a30" stroke="#0f1215" strokeWidth="1.7" />
        <circle cx="11.5" cy="27.6" r="2.3" fill="#7c8896" stroke="#111417" strokeWidth="0.9" />
        <circle cx="20" cy="27.6" r="2.3" fill="#7c8896" stroke="#111417" strokeWidth="0.9" />
        <circle cx="28.5" cy="27.6" r="2.3" fill="#7c8896" stroke="#111417" strokeWidth="0.9" />
        {/* Sloped armored glacis */}
        <path d="M8.4 14.5h23.2l2.4 9.2H6z" fill="url(#sf-eu-tk-hull)" stroke="#14181c" strokeWidth="1.7" strokeLinejoin="round" />
        <path d="M9.6 16.2h20.8" stroke="#cbd5e1" strokeWidth="1.6" strokeLinecap="round" opacity="0.68" />
        <circle cx="11" cy="20.6" r="0.8" fill="#1e242b" />
        <circle cx="29" cy="20.6" r="0.8" fill="#1e242b" />
        {/* Riveted turret cupola */}
        <rect x="12.8" y="8.2" width="14.4" height="7.2" rx="2.1" fill="#798594" stroke="#14181c" strokeWidth="1.6" />
        <rect x="15.2" y="10.6" width="9.6" height="2.2" rx="0.8" fill="#181c21" />
        <circle cx="17.8" cy="11.7" r="0.9" fill="#fb923c" />
        <circle cx="22.2" cy="11.7" r="0.9" fill="#fb923c" />
      </svg>
    );
  }
  if (type === 'sprinter') {
    return (
      <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
        <defs>
          <linearGradient id="sf-eu-sp-cloak" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#34d399" />
            <stop offset="55%" stopColor="#059669" />
            <stop offset="100%" stopColor="#064e3b" />
          </linearGradient>
        </defs>
        <ellipse cx="20" cy="33.4" rx="11.2" ry="3.4" fill="#061f18" opacity="0.56" />
        {/* Motion wind streaks */}
        <path d="M4 22.8h5.6M5.5 27.2h4.2" stroke="#6ee7b7" strokeWidth="1.5" strokeLinecap="round" opacity="0.7" />
        {/* Whipping emerald scarf */}
        <path d="M16 17L4.4 13.6l4.2 6-3.2 3.2 10.6-1.2z" fill="#10b981" stroke="#062c22" strokeWidth="1.4" strokeLinejoin="round" />
        {/* Hooded courier */}
        <path d="M13 30.2c0-8 4-14.2 8.5-14.2s8.5 6.2 8.5 14.2z" fill="#047857" stroke="#062c22" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M21 7.6c-4.7 1.1-8.2 5.2-8.2 10.2h16.4c0-5-3.5-9.1-8.2-10.2z" fill="url(#sf-eu-sp-cloak)" stroke="#062c22" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M17.2 14h8.2" stroke="#fde047" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="24" cy="14" r="1.05" fill="#062c22" />
      </svg>
    );
  }
  if (type === 'brute') {
    return (
      <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
        <defs>
          <linearGradient id="sf-eu-br-bronze" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#f5c06b" />
            <stop offset="52%" stopColor="#b85b0f" />
            <stop offset="100%" stopColor="#5e2505" />
          </linearGradient>
        </defs>
        <ellipse cx="20" cy="33.8" rx="13.4" ry="3.8" fill="#1c0d04" opacity="0.6" />
        <rect x="8.8" y="14" width="21.4" height="17.6" rx="5" fill="url(#sf-eu-br-bronze)" stroke="#2c1204" strokeWidth="1.7" />
        {/* Sweeping ivory horns */}
        <path d="M12 11L6.6 5.6l7.2 2.2M28 11l5.4-5.4-7.2 2.2" fill="#fff3cc" stroke="#2c1204" strokeWidth="1.3" strokeLinejoin="round" />
        <circle cx="19.5" cy="12.5" r="6.2" fill="#d97706" stroke="#2c1204" strokeWidth="1.7" />
        <rect x="14.6" y="11.3" width="9.8" height="2.6" rx="1" fill="#2c1204" />
        <circle cx="17.5" cy="12.6" r="1.05" fill="#fef08a" />
        <circle cx="21.5" cy="12.6" r="1.05" fill="#fef08a" />
        {/* Studded round war-shield */}
        <circle cx="28.2" cy="24" r="7.5" fill="#f59e0b" stroke="#2c1204" strokeWidth="1.6" />
        <circle cx="28.2" cy="24" r="5.3" fill="none" stroke="#fff3b5" strokeWidth="0.9" strokeDasharray="1.4 2" />
        <circle cx="28.2" cy="24" r="2.3" fill="#e2e8f0" stroke="#2c1204" strokeWidth="1" />
      </svg>
    );
  }
  if (type === 'shaman') {
    return (
      <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
        <defs>
          <radialGradient id="sf-eu-sh-orb" cx="35%" cy="32%" r="70%">
            <stop offset="0%" stopColor="#ecfdf5" />
            <stop offset="48%" stopColor="#34d399" />
            <stop offset="100%" stopColor="#047857" />
          </radialGradient>
        </defs>
        <ellipse cx="19" cy="33.6" rx="11.6" ry="3.4" fill="#062120" opacity="0.56" />
        <path d="M9.8 31.4l4-16.2c2-5 8-5 10 0l4 16.2z" fill="#0f766e" stroke="#062624" strokeWidth="1.7" strokeLinejoin="round" />
        <path d="M19 19v12.4" stroke="#f5cb6c" strokeWidth="1.4" opacity="0.7" />
        <path d="M19 5.8l-6.2 11.4h12.4z" fill="#14b8a6" stroke="#062624" strokeWidth="1.6" strokeLinejoin="round" />
        <circle cx="17" cy="15.5" r="1.25" fill="#6ee7b7" />
        <circle cx="21" cy="15.5" r="1.25" fill="#6ee7b7" />
        {/* Runic oak staff */}
        <path d="M30 14.5v17.8" stroke="#6b3e14" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="30" cy="11.2" r="5" fill="url(#sf-eu-sh-orb)" stroke="#fde047" strokeWidth="1.5" />
        <circle cx="28.6" cy="9.8" r="1.4" fill="#ffffff" />
      </svg>
    );
  }
  if (type === 'splitter') {
    return (
      <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
        <defs>
          <radialGradient id="sf-eu-sl-core" cx="35%" cy="30%" r="72%">
            <stop offset="0%" stopColor="#f0abfc" />
            <stop offset="55%" stopColor="#9333ea" />
            <stop offset="100%" stopColor="#3b0764" />
          </radialGradient>
        </defs>
        <ellipse cx="20" cy="33.4" rx="13.2" ry="3.8" fill="#1a0626" opacity="0.58" />
        <ellipse cx="20" cy="24.2" rx="12" ry="8.4" fill="url(#sf-eu-sl-core)" stroke="#240836" strokeWidth="1.7" />
        <circle cx="14.6" cy="17.5" r="4.3" fill="#e879f9" stroke="#4a044e" strokeWidth="1.2" />
        <circle cx="25.4" cy="17.5" r="4.3" fill="#e879f9" stroke="#4a044e" strokeWidth="1.2" />
        <circle cx="20" cy="13.6" r="4.8" fill="#f5d0fe" stroke="#4a044e" strokeWidth="1.2" />
        <circle cx="18.6" cy="12" r="1.4" fill="#ffffff" opacity="0.85" />
        <circle cx="16.4" cy="26" r="1.7" fill="#fef08a" stroke="#2e0738" strokeWidth="0.7" />
        <circle cx="23.6" cy="26" r="1.7" fill="#fef08a" stroke="#2e0738" strokeWidth="0.7" />
      </svg>
    );
  }
  if (type === 'wraith') {
    return (
      <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
        <defs>
          <linearGradient id="sf-eu-wr-cloak" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#6366f1" />
            <stop offset="60%" stopColor="#312e81" />
            <stop offset="100%" stopColor="#1e1b4b" />
          </linearGradient>
        </defs>
        <ellipse cx="20" cy="34.2" rx="10" ry="3" fill="#082f49" opacity="0.48" />
        <path d="M10.8 31.2l3-15.2c1.2-6 11.2-6 12.4 0l3 15.2-4.6-3.3L20 31.8l-4.6-3.9z" fill="url(#sf-eu-wr-cloak)" stroke="#67e8f9" strokeWidth="1.5" strokeLinejoin="round" />
        <circle cx="20" cy="13.5" r="6.1" fill="#4338ca" stroke="#a5f3fc" strokeWidth="1.4" />
        <circle cx="17.8" cy="13.8" r="1.6" fill="#a5f3fc" />
        <circle cx="22.2" cy="13.8" r="1.6" fill="#a5f3fc" />
      </svg>
    );
  }
  if (type === 'bulwark') {
    return (
      <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
        <defs>
          <linearGradient id="sf-eu-bw-aegis" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#a5f3fc" />
            <stop offset="48%" stopColor="#0891b2" />
            <stop offset="100%" stopColor="#164e63" />
          </linearGradient>
        </defs>
        <ellipse cx="20" cy="33.8" rx="13.8" ry="3.8" fill="#082f49" opacity="0.6" />
        {/* Heavy riveted shoulder pauldrons */}
        <ellipse cx="10.2" cy="18.2" rx="4.4" ry="4" fill="#64748b" stroke="#0f172a" strokeWidth="1.5" />
        <ellipse cx="28" cy="18.2" rx="4" ry="3.8" fill="#64748b" stroke="#0f172a" strokeWidth="1.5" />
        {/* Armored torso & belt */}
        <rect x="9.6" y="14.4" width="19.6" height="16.8" rx="4.2" fill="#475569" stroke="#0f172a" strokeWidth="1.7" />
        <rect x="10.2" y="23.2" width="18.4" height="2.6" fill="#1e293b" />
        {/* Plumed steel helm */}
        <path d="M19.4 4.4c-2.6 1.2-3.4 3.2-2.6 4.8h5.2c.8-1.6 0-3.6-2.6-4.8z" fill="#22d3ee" stroke="#0f172a" strokeWidth="1.2" strokeLinejoin="round" />
        <circle cx="19.4" cy="12" r="5.5" fill="#94a3b8" stroke="#0f172a" strokeWidth="1.6" />
        <rect x="15.4" y="10.9" width="8" height="2.1" rx="0.9" fill="#0f172a" />
        <line x1="16.6" y1="11.95" x2="22.2" y2="11.95" stroke="#67e8f9" strokeWidth="1.1" strokeLinecap="round" />
        {/* Runic tower aegis */}
        <path d="M21.4 15.2l11.2 2.2v8.4c0 4.2-3.4 6.5-5.6 7.6-2.2-1.1-5.6-3.4-5.6-7.6z" fill="url(#sf-eu-bw-aegis)" stroke="#e0f2fe" strokeWidth="1.45" strokeLinejoin="round" />
        <path d="M27 18.6v11.4M23.8 22.8h6.4" stroke="#f0faff" strokeWidth="1.4" strokeLinecap="round" opacity="0.92" />
        <circle cx="27" cy="22.8" r="1.4" fill="#fde068" stroke="#164e63" strokeWidth="0.7" />
      </svg>
    );
  }
  if (type === 'warlord') {
    return (
      <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
        <defs>
          <linearGradient id="sf-eu-wl-plate" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#ef4444" />
            <stop offset="55%" stopColor="#991b1b" />
            <stop offset="100%" stopColor="#450a0a" />
          </linearGradient>
        </defs>
        <ellipse cx="20" cy="33.8" rx="14" ry="3.8" fill="#2a0808" opacity="0.64" />
        {/* War banner with swallowtail & gold trim */}
        <path d="M31.4 5.2v27" stroke="#f5c453" strokeWidth="2.3" strokeLinecap="round" />
        <circle cx="31.4" cy="4.6" r="1.5" fill="#fff0a6" stroke="#422a06" strokeWidth="0.85" />
        <path d="M30.6 6.6l-10 3.2 2.6 1.6-2.6 1.6 10 3.2z" fill="#dc2626" stroke="#f5c453" strokeWidth="1.05" strokeLinejoin="round" />
        {/* Armored pauldrons with gold rims */}
        <ellipse cx="8.6" cy="17.8" rx="4.2" ry="3.6" fill="#7f1d1d" stroke="#f5c453" strokeWidth="1.25" />
        <rect x="8" y="14.6" width="18.8" height="17" rx="4.4" fill="url(#sf-eu-wl-plate)" stroke="#2c0a0a" strokeWidth="1.7" />
        <path d="M8.8 22.8h17.2" stroke="#f5c453" strokeWidth="1.6" />
        <circle cx="17.4" cy="22.8" r="1.7" fill="#fef08a" stroke="#450a0a" strokeWidth="0.8" />
        {/* Crowned war-helm with glowing eyes */}
        <path d="M12.2 10.6L9 6.6l4.6 2.2M22.6 10.6L25.8 6.6l-4.6 2.2" fill="#facc15" stroke="#2c1204" strokeWidth="1.15" strokeLinejoin="round" />
        <circle cx="17.4" cy="12" r="5.9" fill="#eab308" stroke="#2c1204" strokeWidth="1.6" />
        <rect x="13.4" y="10.9" width="8" height="2.4" rx="0.8" fill="#1e0b08" />
        <circle cx="15.7" cy="12.1" r="0.95" fill="#fef08a" />
        <circle cx="19.1" cy="12.1" r="0.95" fill="#fef08a" />
      </svg>
    );
  }
  if (type === 'titan') {
    return (
      <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
        <defs>
          <radialGradient id="sf-eu-ti-core" cx="50%" cy="50%" r="55%">
            <stop offset="0%" stopColor="#fef9c3" />
            <stop offset="45%" stopColor="#f97316" />
            <stop offset="100%" stopColor="#9a3412" />
          </radialGradient>
        </defs>
        <ellipse cx="20" cy="34.6" rx="16.2" ry="4.2" fill="#140906" opacity="0.7" />
        <circle cx="20" cy="12" r="7.8" fill="none" stroke="#fde047" strokeWidth="1.8" strokeDasharray="3 2" />
        <path d="M9.4 14L2.2 4.2l10.2 5.6M30.6 14l7.2-9.8-10.2 5.6" fill="#f59e0b" stroke="#2c1204" strokeWidth="1.6" strokeLinejoin="round" />
        <rect x="5.8" y="12.8" width="28.4" height="20.4" rx="5.5" fill="#2b2625" stroke="#0d0a09" strokeWidth="1.9" />
        <path d="M8 15h24" stroke="#57534e" strokeWidth="1.3" opacity="0.7" />
        <circle cx="20" cy="26" r="4.9" fill="url(#sf-eu-ti-core)" stroke="#431407" strokeWidth="1.4" />
        <circle cx="20" cy="26" r="1.9" fill="#ffffff" />
        <polygon points="11.4,18.4 17.2,20.2 15.2,22.5 11.4,20.8" fill="#fde047" />
        <polygon points="28.6,18.4 22.8,20.2 24.8,22.5 28.6,20.8" fill="#fde047" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="sf-eu-bs-plate" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#9d2366" />
          <stop offset="55%" stopColor="#6b1544" />
          <stop offset="100%" stopColor="#3b0924" />
        </linearGradient>
      </defs>
      <ellipse cx="20" cy="34.2" rx="14.8" ry="4" fill="#160710" opacity="0.65" />
      <path d="M11 13.5L4.4 4.8l9.6 5.4M29 13.5l6.6-8.7-9.6 5.4" fill="#f59e0b" stroke="#2d1603" strokeWidth="1.6" strokeLinejoin="round" />
      <rect x="7.4" y="12.4" width="25.2" height="19.2" rx="5" fill="url(#sf-eu-bs-plate)" stroke="#1e0713" strokeWidth="1.9" />
      <path d="M4.8 17.4a5 5 0 0 1 6.2-3v7.2H6.4a2 2 0 0 1-1.6-4.2zM35.2 17.4a5 5 0 0 0-6.2-3v7.2h4.6a2 2 0 0 0 1.6-4.2z" fill="#4f1535" stroke="#1e0713" strokeWidth="1.5" />
      <path d="M13 12.4l3-4.2 4 3.2 4-3.2 3 4.2" fill="#facc15" stroke="#361c04" strokeWidth="1.4" strokeLinejoin="round" />
      <polygon points="12.4,19.4 17.6,21 15.6,23.3 12.4,21.5" fill="#fde047" />
      <polygon points="27.6,19.4 22.4,21 24.4,23.3 27.6,21.5" fill="#fde047" />
      <rect x="12.4" y="25.4" width="15.2" height="3.4" rx="1.2" fill="#1e0713" />
      <path d="M14.4 27.1h2.6M18.7 27.1h2.6M23 27.1h2.6" stroke="#fb923c" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

/* -------------------------------------------------------------------------- */
/*  Classic Sculpted Utility & Navigation Glyphs                              */
/* -------------------------------------------------------------------------- */

export function PlayIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M6.2 4.2L19.8 12 6.2 19.8c-.4.2-.8-.1-.8-.6V4.8c0-.5.4-.8.8-.6z"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
      <path d="M7.6 7.4L15.6 12" stroke="#ffffff" strokeOpacity="0.32" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

export function PauseIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <rect x="5" y="4.2" width="5.2" height="15.6" rx="1.5" />
      <rect x="13.8" y="4.2" width="5.2" height="15.6" rx="1.5" />
      <line x1="6.8" y1="6.4" x2="6.8" y2="14.5" stroke="#ffffff" strokeOpacity="0.28" strokeWidth="1.2" strokeLinecap="round" />
      <line x1="15.6" y1="6.4" x2="15.6" y2="14.5" stroke="#ffffff" strokeOpacity="0.28" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

export function SoundIcon({ muted, className = 'w-4 h-4' }: { muted: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M11.2 4.4L6 8.8H3.1a.9.9 0 0 0-.9.9v4.6a.9.9 0 0 0 .9.9H6l5.2 4.4z" fill="currentColor" />
      <line x1="6" y1="9.2" x2="6" y2="14.8" stroke="#ffffff" strokeOpacity="0.28" strokeWidth="1.2" />
      {muted ? (
        <>
          <path d="M15.4 8.6l5.8 6.8M21.2 8.6l-5.8 6.8" stroke="#f87171" strokeWidth="2.4" />
        </>
      ) : (
        <>
          <path d="M15.2 8.5a4.9 4.9 0 0 1 0 7" strokeWidth="2" />
          <path d="M18.4 5.5a9.1 9.1 0 0 1 0 13" strokeWidth="1.9" opacity="0.85" />
        </>
      )}
    </svg>
  );
}

export function RestartIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3.8 12.2a8.4 8.4 0 1 0 2.6-6.2L3.8 8.6" />
      <polygon points="3,3.6 3,9.2 8.6,9.2" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function SpeedIcon({ fast, className = 'w-4 h-4' }: { fast: boolean; className?: string }) {
  return fast ? (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M3.6 5.6L12 12l-8.4 6.4z" />
      <path d="M12 5.6L20.4 12 12 18.4z" />
      <path d="M5 8.2L9.8 12" stroke="#ffffff" strokeOpacity="0.28" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M7.6 5.6L17 12l-9.4 6.4z" />
      <path d="M9.1 8.1L14.4 12" stroke="#ffffff" strokeOpacity="0.28" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

export function AutoWaveIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M19.5 10a7.8 7.8 0 0 0-13.6-2.9L4 9" />
      <polygon points="3.3,4.2 3.3,9.6 8.6,9.6" fill="currentColor" stroke="none" />
      <path d="M4.5 14a7.8 7.8 0 0 0 13.6 2.9L20 15" />
      <polygon points="20.7,19.8 20.7,14.4 15.4,14.4" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function UpgradeIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polygon points="12,3.4 4.8,11.6 9.2,11.6 9.2,16.4 14.8,16.4 14.8,11.6 19.2,11.6" fill="currentColor" stroke="none" />
      <path d="M7.6 19.4h8.8" strokeWidth="2.3" />
    </svg>
  );
}

export function SellIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="8.8" fill="currentColor" fillOpacity="0.14" strokeWidth="1.9" />
      <path d="M12 6.8v10.4" strokeWidth="1.8" />
      <path d="M14.7 9.1c-.4-.9-1.4-1.4-2.7-1.4-1.6 0-2.7.8-2.7 2 0 1.3 1.1 1.8 2.7 2.2 1.6.4 2.8.9 2.8 2.3 0 1.3-1.2 2.1-2.9 2.1-1.4 0-2.5-.5-3-1.5" strokeWidth="1.85" />
    </svg>
  );
}

export function CloseIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
      <path d="M6.2 6.2l11.6 11.6M17.8 6.2L6.2 17.8" />
    </svg>
  );
}

export function LeaveDoorIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {/* Keep arched timber doorway */}
      <path d="M13 4.2H7.6a2.4 2.4 0 0 0-2.4 2.4v10.8a2.4 2.4 0 0 0 2.4 2.4H13" />
      <path d="M10.2 12h8" />
      <polygon points="16.4,8.2 20.6,12 16.4,15.8" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function BackArrowIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M19.2 12H8.5" />
      <polygon points="10.4,6.4 4.2,12 10.4,17.6" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function SwapSidesIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4.2 8.4h11.6" stroke="#93c5fd" strokeWidth="2.2" />
      <polygon points="14.6,4.8 19.8,8.4 14.6,12" fill="#93c5fd" />
      <path d="M19.8 15.6H8.2" stroke="#fdba74" strokeWidth="2.2" />
      <polygon points="9.4,12 4.2,15.6 9.4,19.2" fill="#fdba74" />
    </svg>
  );
}

export function CopyLinkIcon({ copied, className = 'w-4 h-4' }: { copied?: boolean; className?: string }) {
  return copied ? (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="#4ade80" strokeWidth="2.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4.6 12.6l4.8 4.8L19.4 6.8" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="8.6" y="7.8" width="11.2" height="12.6" rx="2" fill="currentColor" fillOpacity="0.16" />
      <line x1="11.4" y1="12" x2="17" y2="12" strokeWidth="1.4" opacity="0.7" />
      <line x1="11.4" y1="15.5" x2="15.5" y2="15.5" strokeWidth="1.4" opacity="0.7" />
      <path d="M15.4 7.8V5.6a1.8 1.8 0 0 0-1.8-1.8H6.2a1.8 1.8 0 0 0-1.8 1.8v10.2a1.8 1.8 0 0 0 1.8 1.8h2.4" />
    </svg>
  );
}

export function CheckReadyIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <defs>
        <radialGradient id="sf-chk-wax" cx="35%" cy="30%" r="72%">
          <stop offset="0%" stopColor="#6ee7b7" />
          <stop offset="52%" stopColor="#16a34a" />
          <stop offset="100%" stopColor="#14532d" />
        </radialGradient>
      </defs>
      <circle cx="12" cy="12" r="9.4" fill="url(#sf-chk-wax)" stroke="#092914" strokeWidth="1.6" />
      <circle cx="12" cy="12" r="7.2" fill="none" stroke="#bbf7d0" strokeWidth="0.85" opacity="0.55" />
      <path d="M7.6 12.6l3.1 3.1 5.8-6.4" fill="none" stroke="#0c3d1e" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" opacity="0.48" />
      <path d="M7.6 12.2l3.1 3.1 5.8-6.4" fill="none" stroke="#f0fdf4" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function UsersIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="sf-usr-def" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#93c5fd" />
          <stop offset="100%" stopColor="#1d4ed8" />
        </linearGradient>
        <linearGradient id="sf-usr-atk" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fdba74" />
          <stop offset="100%" stopColor="#c2410c" />
        </linearGradient>
      </defs>
      {/* Attacker warlord */}
      <circle cx="16.4" cy="9.4" r="3.2" fill="url(#sf-usr-atk)" stroke="#2e1005" strokeWidth="1.4" />
      <path d="M14 14.2c3.6 0 6.2 2 6.8 5.2h-6.6z" fill="#ea580c" stroke="#2e1005" strokeWidth="1.4" strokeLinejoin="round" />
      {/* Defender commander */}
      <circle cx="8.6" cy="8.8" r="3.6" fill="url(#sf-usr-def)" stroke="#10203b" strokeWidth="1.5" />
      <path d="M2.6 19.6c.5-3.6 2.9-5.6 6-5.6s5.5 2 6 5.6z" fill="#2563eb" stroke="#10203b" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M8.6 14v5.6" stroke="#fde068" strokeWidth="1.1" opacity="0.85" />
    </svg>
  );
}

export function CrownIcon({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="sf-crn-gold" x1="0" y1="0" x2="0.8" y2="1">
          <stop offset="0%" stopColor="#fff6be" />
          <stop offset="45%" stopColor="#eab308" />
          <stop offset="100%" stopColor="#854d0e" />
        </linearGradient>
        <linearGradient id="sf-crn-velvet" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#991b1b" />
          <stop offset="100%" stopColor="#450a0a" />
        </linearGradient>
      </defs>
      {/* Royal crimson velvet cap inside crown */}
      <path d="M6.5 21.5L7.5 14c2.8-2.8 14.2-2.8 17 0l1 7.5z" fill="url(#sf-crn-velvet)" stroke="#2e0707" strokeWidth="1" />
      {/* Sculpted five-point sovereign crown */}
      <path
        d="M4.2 22.8L2.6 10.6l7.8 5.2L16 5.8l5.6 10 7.8-5.2-1.6 12.2z"
        fill="url(#sf-crn-gold)"
        stroke="#2c1903"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      {/* Pearl finials on spikes */}
      <circle cx="2.9" cy="10.2" r="1.5" fill="#fff7d6" stroke="#2c1903" strokeWidth="1" />
      <circle cx="16" cy="5.4" r="1.8" fill="#fff7d6" stroke="#2c1903" strokeWidth="1" />
      <circle cx="29.1" cy="10.2" r="1.5" fill="#fff7d6" stroke="#2c1903" strokeWidth="1" />
      {/* Beveled gold circlet band */}
      <rect x="4" y="22.4" width="24" height="4.8" rx="1.7" fill="url(#sf-crn-gold)" stroke="#2c1903" strokeWidth="1.7" />
      <line x1="6" y1="23.9" x2="26" y2="23.9" stroke="#fff7c2" strokeWidth="0.9" opacity="0.7" />
      {/* Set royal gemstones */}
      <circle cx="16" cy="18.2" r="2.3" fill="#2563eb" stroke="#0f172a" strokeWidth="1" />
      <circle cx="15.3" cy="17.5" r="0.7" fill="#dbeafe" />
      <circle cx="9.4" cy="19.1" r="1.5" fill="#dc2626" stroke="#2e0707" strokeWidth="0.9" />
      <circle cx="22.6" cy="19.1" r="1.5" fill="#dc2626" stroke="#2e0707" strokeWidth="0.9" />
    </svg>
  );
}

export function BrokenKeepIcon({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="sf-bkp-stone" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#948d82" />
          <stop offset="60%" stopColor="#635d54" />
          <stop offset="100%" stopColor="#3b3732" />
        </linearGradient>
      </defs>
      {/* Shattered ashlar keep silhouette */}
      <path
        d="M5.5 27.5V11h5.2v3.8h3.1V7.6h4.4v6.2l3.3-3.4h5v17.1z"
        fill="url(#sf-bkp-stone)"
        stroke="#1c1712"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      {/* Ashlar brick seams */}
      <path d="M5.8 18.5h20.4M10.5 18.5v9M21.5 18.5v9" stroke="#2a241d" strokeWidth="0.9" opacity="0.55" />
      {/* Breached gate arch */}
      <path d="M12.2 27.5v-7.8a3.8 3.8 0 0 1 7.6 0v7.8" fill="#1e110e" stroke="#1c1712" strokeWidth="1.6" />
      <path d="M16 16v11.5M12.6 22.8h6.8" stroke="#452720" strokeWidth="1" opacity="0.7" />
      {/* Smoldering crimson fissure */}
      <path d="M15.8 8.4l-2.3 5.2 3.6 2.1-2 4.6" fill="none" stroke="#f87171" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function TargetModeIcon({ mode, className = 'w-3 h-3' }: { mode: string; className?: string }) {
  if (mode === 'first') {
    return (
      <svg viewBox="0 0 16 16" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M2.6 8h6.8" />
        <polygon points="8.4,4.2 13.6,8 8.4,11.8" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  if (mode === 'closest') {
    return (
      <svg viewBox="0 0 16 16" className={className} fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
        <circle cx="8" cy="8" r="5.2" />
        <path d="M8 1.4v2.3M8 12.3v2.3M1.4 8h2.3M12.3 8h2.3" strokeLinecap="round" />
        <circle cx="8" cy="8" r="1.9" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 16 16" className={className} fill="currentColor" aria-hidden="true">
      <path d="M8 1.6l1.9 3.9 4.3.6-3.1 3 .7 4.3L8 11.4l-3.8 2 .7-4.3-3.1-3 4.3-.6z" />
    </svg>
  );
}

export function EmoteIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="sf-emt-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff0ad" />
          <stop offset="100%" stopColor="#d99f36" />
        </linearGradient>
      </defs>
      <path
        d="M4 5.6A2.6 2.6 0 0 1 6.6 3h10.8A2.6 2.6 0 0 1 20 5.6v7.8a2.6 2.6 0 0 1-2.6 2.6h-6.2l-4.6 4.2V16A2.6 2.6 0 0 1 4 13.4z"
        fill="url(#sf-emt-bg)"
        stroke="#2b1b06"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <circle cx="9.2" cy="9.4" r="1.25" fill="#2b1b06" />
      <circle cx="14.8" cy="9.4" r="1.25" fill="#2b1b06" />
      <path d="M9.2 12.6c1.5 1.2 4.1 1.2 5.6 0" stroke="#2b1b06" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function RefreshIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M19.8 11.4a8 8 0 1 0-2 5.3" />
      <polygon points="20.6,4.2 20.6,10.6 14.2,10.6" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function EyeIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <defs>
        <radialGradient id="sf-eye-iris" cx="35%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#a5f3fc" />
          <stop offset="55%" stopColor="#0284c7" />
          <stop offset="100%" stopColor="#0c4a6e" />
        </radialGradient>
      </defs>
      <path
        d="M2 12C4.4 7.4 8 5.2 12 5.2S19.6 7.4 22 12c-2.4 4.6-6 6.8-10 6.8S4.4 16.6 2 12z"
        fill="#1e293b"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="3.9" fill="url(#sf-eye-iris)" stroke="#0f172a" strokeWidth="1.1" />
      <circle cx="12" cy="12" r="1.5" fill="#0f172a" />
      <circle cx="13.4" cy="10.5" r="0.9" fill="#f0f9ff" />
    </svg>
  );
}

export function ScrollVoteIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="sf-scr-paper" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff7d6" />
          <stop offset="100%" stopColor="#d4ae63" />
        </linearGradient>
        <linearGradient id="sf-scr-wood" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#cf9342" />
          <stop offset="100%" stopColor="#6e4411" />
        </linearGradient>
      </defs>
      {/* Rolled parchment body */}
      <path
        d="M5.2 4.6h13.2a1.8 1.8 0 0 1 1.8 1.8v11.2a1.8 1.8 0 0 1-1.8 1.8H6.4a1.8 1.8 0 0 1-1.8-1.8V6.4a1.8 1.8 0 0 1 .6-1.8z"
        fill="url(#sf-scr-paper)"
        stroke="#2a1c0a"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      {/* Turned top & bottom dowel rods */}
      <rect x="2.6" y="3.4" width="17.2" height="3.2" rx="1.5" fill="url(#sf-scr-wood)" stroke="#2a1c0a" strokeWidth="1.3" />
      <rect x="4" y="18.2" width="17.4" height="3" rx="1.4" fill="url(#sf-scr-wood)" stroke="#2a1c0a" strokeWidth="1.3" />
      {/* Green ink check + ledger rule */}
      <path d="M8 11.8l2.3 2.3 5-4.7" stroke="#15803d" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <line x1="8" y1="16" x2="14.2" y2="16" stroke="#6b4f24" strokeWidth="1.4" strokeLinecap="round" />
      {/* Crimson wax seal dot */}
      <circle cx="17.4" cy="15.4" r="2.2" fill="#dc2626" stroke="#450a0a" strokeWidth="0.9" />
    </svg>
  );
}

export function TrashIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4.2 6.8h15.6" strokeWidth="2.2" />
      <path d="M9 6.8V4.6a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2.2" />
      <path d="M6.4 6.8l1.1 13.4h9l1.1-13.4" fill="currentColor" fillOpacity="0.14" />
      <line x1="10.2" y1="10.8" x2="10.2" y2="16.4" />
      <line x1="13.8" y1="10.8" x2="13.8" y2="16.4" />
    </svg>
  );
}

/* -------------------------------------------------------------------------- */
/*  Roadmap Survey, Account & Achievement Emblems                             */
/* -------------------------------------------------------------------------- */

export function FeatureWishIcon({ id, className = 'w-6 h-6' }: { id: string; className?: string }) {
  if (id === 'new_towers') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <defs>
          <linearGradient id="sf-fw-bolt" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#e0f2fe" />
            <stop offset="45%" stopColor="#60a5fa" />
            <stop offset="100%" stopColor="#1d4ed8" />
          </linearGradient>
        </defs>
        <polygon
          points="13.8,2 5.2,13.4 11.4,13.4 9.8,22 18.8,10 12.6,10"
          fill="url(#sf-fw-bolt)"
          stroke="#0f1f3a"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <polygon points="12.6,5.2 8.2,11.6 11.8,11.6" fill="#f0f9ff" opacity="0.8" />
      </svg>
    );
  }
  if (id === 'new_maps') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <defs>
          <linearGradient id="sf-fw-map" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#86efac" />
            <stop offset="55%" stopColor="#22c55e" />
            <stop offset="100%" stopColor="#15803d" />
          </linearGradient>
        </defs>
        <path
          d="M2.8 6.4l6.2-2.6 6 2.6 6.2-2.6v13.8l-6.2 2.6-6-2.6-6.2 2.6z"
          fill="url(#sf-fw-map)"
          stroke="#122b18"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path d="M9 3.8v13.8M15 6.4v13.8" stroke="#122b18" strokeWidth="1.25" opacity="0.65" />
        <circle cx="12" cy="11.5" r="2.4" fill="#fde047" stroke="#2d1e04" strokeWidth="1" />
      </svg>
    );
  }
  if (id === 'hero_units') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <defs>
          <linearGradient id="sf-fw-helm" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#f8fafc" />
            <stop offset="55%" stopColor="#cbd5e1" />
            <stop offset="100%" stopColor="#475569" />
          </linearGradient>
        </defs>
        <path d="M4.8 18.6V11a7.2 7.2 0 0 1 14.4 0v7.6l-7.2 3.2z" fill="url(#sf-fw-helm)" stroke="#18202c" strokeWidth="1.6" strokeLinejoin="round" />
        <rect x="7.4" y="10.4" width="9.2" height="2.8" rx="0.8" fill="#1e293b" />
        <line x1="12" y1="8.8" x2="12" y2="17" stroke="#f5cb6c" strokeWidth="1.4" strokeLinecap="round" />
        <path d="M12 2l2 4.4-2 1.3-2-1.3z" fill="#facc15" stroke="#362004" strokeWidth="1.05" strokeLinejoin="round" />
      </svg>
    );
  }
  if (id === 'new_enemies') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path d="M5 9L2.4 3.4l5.2 3.6M19 9l2.6-5.6-5.2 3.6" fill="#f59e0b" stroke="#2c1603" strokeWidth="1.4" strokeLinejoin="round" />
        <rect x="4.8" y="8" width="14.4" height="12.2" rx="4" fill="#dc2626" stroke="#2b0a05" strokeWidth="1.6" />
        <polygon points="8,12.5 11.2,13.7 8.9,15.5" fill="#fef08a" />
        <polygon points="16,12.5 12.8,13.7 15.1,15.5" fill="#fef08a" />
        <path d="M8.5 17.5h7" stroke="#2b0a05" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'coop_mode') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path d="M7 3.8l5.4 2.1v5.1c0 3.3-2.3 5.5-5.4 6.7-3.1-1.2-5.4-3.4-5.4-6.7V5.9L7 3.8z" fill="#3b82f6" stroke="#10203b" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M17 6.3l5.2 2v5c0 3.2-2.2 5.4-5.2 6.5-3-1.1-5.2-3.3-5.2-6.5v-5l5.2-2z" fill="#8b5cf6" stroke="#21123b" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M17 9.4v7" stroke="#ede9fe" strokeWidth="1.2" opacity="0.8" />
      </svg>
    );
  }
  if (id === 'ranked_lb') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <defs>
          <linearGradient id="sf-fw-cup" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fff0a6" />
            <stop offset="55%" stopColor="#ec4899" />
            <stop offset="100%" stopColor="#831843" />
          </linearGradient>
        </defs>
        <path d="M6.5 6H4a2 2 0 0 0 2 3.8M17.5 6H20a2 2 0 0 1-2 3.8" fill="none" stroke="#f9a8d4" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M6.4 3.8h11.2v6.4a5.6 5.6 0 0 1-11.2 0z" fill="url(#sf-fw-cup)" stroke="#361224" strokeWidth="1.5" strokeLinejoin="round" />
        <rect x="10.2" y="15.6" width="3.6" height="3.2" fill="#e5a935" stroke="#2b1b05" strokeWidth="1.1" />
        <rect x="7.4" y="18.8" width="9.2" height="2.7" rx="1" fill="#eab308" stroke="#2b1b05" strokeWidth="1.2" />
      </svg>
    );
  }
  if (id === 'map_editor') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <rect x="3.2" y="3.2" width="17.6" height="17.6" rx="3" fill="#14b8a6" stroke="#0b2e2a" strokeWidth="1.6" />
        <path d="M3.2 9.1h17.6M3.2 14.9h17.6M9.1 3.2v17.6M14.9 3.2v17.6" stroke="#0b2e2a" strokeWidth="1.15" opacity="0.55" />
        <rect x="9.6" y="9.6" width="4.8" height="4.8" rx="0.9" fill="#fde047" stroke="#362004" strokeWidth="1.2" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M18.2 8.2c4.8 0 4.8 7.6 0 7.6-4.8 0-6.8-7.6-12.4-7.6-4.5 0-4.5 7.6 0 7.6 5.6 0 7.6-7.6 12.4-7.6z"
        fill="none"
        stroke="#24130a"
        strokeWidth="4.4"
        strokeLinecap="round"
      />
      <path
        d="M18.2 8.2c4.8 0 4.8 7.6 0 7.6-4.8 0-6.8-7.6-12.4-7.6-4.5 0-4.5 7.6 0 7.6 5.6 0 7.6-7.6 12.4-7.6z"
        fill="none"
        stroke="#f87171"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <circle cx="12" cy="12" r="1.4" fill="#fef08a" />
    </svg>
  );
}

export function AccountCrestIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="sf-acc-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fff3b5" />
          <stop offset="50%" stopColor="#eab308" />
          <stop offset="100%" stopColor="#854d0e" />
        </linearGradient>
        <linearGradient id="sf-acc-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#523a1a" />
          <stop offset="100%" stopColor="#261909" />
        </linearGradient>
      </defs>
      <path
        d="M12 2.1l7.9 3.2v5.8c0 5.3-3.4 9.1-7.9 10.9-4.5-1.8-7.9-5.6-7.9-10.9V5.3L12 2.1z"
        fill="url(#sf-acc-bg)"
        stroke="url(#sf-acc-gold)"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M9.6 5.8L12 4.3l2.4 1.5" stroke="#fff3b5" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" opacity="0.7" />
      <circle cx="12" cy="9.7" r="2.7" fill="url(#sf-acc-gold)" stroke="#241504" strokeWidth="0.95" />
      <path
        d="M7.2 16.9c.8-2.6 2.6-3.9 4.8-3.9s4 1.3 4.8 3.9z"
        fill="url(#sf-acc-gold)"
        stroke="#241504"
        strokeWidth="0.95"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function GoogleMarkIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export function CloudCheckIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path
        d="M6.4 18.6h11.2a4.1 4.1 0 0 0 .8-8.1A5.6 5.6 0 0 0 7.6 8.7a3.9 3.9 0 0 0-1.2 9.9z"
        fill="currentColor"
        fillOpacity="0.18"
      />
      <path d="M9.3 13.6l1.9 1.9 3.7-3.8" stroke="#4ade80" strokeWidth="2.1" />
    </svg>
  );
}

export function TrophyIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="sf-trp-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fff7c2" />
          <stop offset="45%" stopColor="#eab308" />
          <stop offset="100%" stopColor="#854d0e" />
        </linearGradient>
        <linearGradient id="sf-trp-base" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#b07d24" />
          <stop offset="100%" stopColor="#5c3a06" />
        </linearGradient>
      </defs>
      {/* Swept ornate handles */}
      <path
        d="M6.8 5.2H4.2a1.1 1.1 0 0 0-1.1 1.2c.2 3.1 1.7 4.9 4.2 5.4M17.2 5.2h2.6a1.1 1.1 0 0 1 1.1 1.2c-.2 3.1-1.7 4.9-4.2 5.4"
        stroke="url(#sf-trp-gold)"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Chalice cup */}
      <path
        d="M6.3 3.4h11.4v6.6a5.7 5.7 0 0 1-11.4 0V3.4z"
        fill="url(#sf-trp-gold)"
        stroke="#2a1b05"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      {/* Specular vertical sheen */}
      <path d="M9.1 5.2v4.6a2.9 2.9 0 0 0 1.3 2.5" stroke="#fffbe6" strokeWidth="1.3" strokeLinecap="round" opacity="0.72" />
      {/* Tiny embossed star */}
      <polygon points="12,6.4 12.6,8 14.3,8 13,9 13.5,10.6 12,9.6 10.5,10.6 11,9 9.7,8 11.4,8" fill="#854d0e" opacity="0.55" />
      {/* Stem & stepped plinth */}
      <rect x="10.4" y="15.4" width="3.2" height="2.8" fill="#c68e23" stroke="#2a1b05" strokeWidth="1.15" />
      <rect x="8.2" y="18" width="7.6" height="1.8" rx="0.6" fill="#eab308" stroke="#2a1b05" strokeWidth="1.1" />
      <rect x="6.8" y="19.6" width="10.4" height="2.2" rx="0.8" fill="url(#sf-trp-base)" stroke="#2a1b05" strokeWidth="1.2" />
    </svg>
  );
}

export function InfinityIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path
        d="M18.178 8c5.096 0 5.096 8 0 8-5.095 0-7.133-8-12.739-8-4.585 0-4.585 8 0 8 5.606 0 7.644-8 12.74-8z"
        stroke="#1d1208"
        strokeWidth="4.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M18.178 8c5.096 0 5.096 8 0 8-5.095 0-7.133-8-12.739-8-4.585 0-4.585 8 0 8 5.606 0 7.644-8 12.74-8z"
        stroke="currentColor"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="11.8" cy="12" r="1.25" fill="#fff7cc" stroke="#241504" strokeWidth="0.6" />
    </svg>
  );
}
