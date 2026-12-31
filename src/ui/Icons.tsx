import { TowerType } from '../types';

/**
 * Custom-crafted Stackfort UI icon suite.
 * Hand-drawn beveled medieval-voxel SVG emblems matching the sprite-stacked world palette.
 */

export function HeartIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="sf-heart-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ff6b61" />
          <stop offset="55%" stopColor="#dc3830" />
          <stop offset="100%" stopColor="#941d19" />
        </linearGradient>
      </defs>
      <path
        d="M12 21.2s-7.9-4.9-9.9-9.6C.8 8.3 2.8 4.2 7 4.2c2.1 0 3.7 1.1 5 2.8 1.3-1.7 2.9-2.8 5-2.8 4.2 0 6.2 4.1 4.9 7.4-2 4.7-9.9 9.6-9.9 9.6z"
        fill="url(#sf-heart-grad)"
        stroke="#221210"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      {/* Faceted crystal sheen */}
      <path d="M7.2 6.8c-1.8 0-3 1.4-2.8 3.2" fill="none" stroke="#ffd4cf" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M12 18.2l-4.5-3.4c2.1.4 3.4-.3 4.5-1.5 1.1 1.2 2.4 1.9 4.5 1.5L12 18.2z" fill="#7c1512" opacity="0.32" />
    </svg>
  );
}

export function CoinIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="sf-coin-rim" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffe794" />
          <stop offset="50%" stopColor="#e5a935" />
          <stop offset="100%" stopColor="#9c6710" />
        </linearGradient>
        <linearGradient id="sf-coin-face" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#d4931d" />
          <stop offset="100%" stopColor="#f5c64f" />
        </linearGradient>
      </defs>
      {/* Subtle 3D rim edge */}
      <ellipse cx="12" cy="13" rx="9.2" ry="8.8" fill="#7a4e08" stroke="#2d1b04" strokeWidth="1.6" />
      <circle cx="12" cy="11.4" r="8.8" fill="url(#sf-coin-rim)" stroke="#2d1b04" strokeWidth="1.7" />
      <circle cx="12" cy="11.4" r="6" fill="url(#sf-coin-face)" stroke="#fff0b3" strokeWidth="1" />
      {/* Crown notch crest */}
      <path
        d="M8.7 13.3l.7-3.8 2.6 1.9 2.6-1.9.7 3.8H8.7z"
        fill="#fff3bd"
        stroke="#784d08"
        strokeWidth="0.9"
        strokeLinejoin="round"
      />
      <path d="M7.5 6.8a7 7 0 0 1 5.2-1.8" fill="none" stroke="#fffbe0" strokeWidth="1.2" strokeLinecap="round" opacity="0.85" />
    </svg>
  );
}

export function EssenceIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="sf-ess-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff099" />
          <stop offset="45%" stopColor="#ff882e" />
          <stop offset="100%" stopColor="#b82c12" />
        </linearGradient>
      </defs>
      {/* Outer iron cradle prongs */}
      <path d="M6.5 14.5L3.5 12l3.8-1M17.5 14.5l3-2.5-3.8-1" stroke="#2d1912" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      {/* Faceted blazing shard */}
      <polygon
        points="12,2 20,11.6 12,21.6 4,11.6"
        fill="url(#sf-ess-grad)"
        stroke="#2b0f06"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <polygon points="12,4.5 16.2,11.4 12,17.8 12,4.5" fill="#9c240f" opacity="0.32" />
      <polygon points="12,5.6 15.2,11.2 12,15.2 8.8,11.2" fill="#fff2ab" opacity="0.9" />
    </svg>
  );
}

export function WaveHornIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="sf-horn-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fde08a" />
          <stop offset="55%" stopColor="#d49334" />
          <stop offset="100%" stopColor="#855110" />
        </linearGradient>
      </defs>
      {/* Curved battle horn */}
      <path
        d="M3.5 14.5c3.5 0 7.5-1.6 11.8-6.4v10c-4.3-2.4-8.3-2.4-11.8-2.2v-1.4z"
        fill="url(#sf-horn-grad)"
        stroke="#291907"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      {/* Brass bell rim */}
      <ellipse cx="16.2" cy="13.1" rx="2.1" ry="5.1" fill="#4f2f0b" stroke="#291907" strokeWidth="1.5" />
      <ellipse cx="16.5" cy="13.1" rx="1.1" ry="3.3" fill="#291605" />
      {/* Leather grip wraps */}
      <path d="M6.8 13.7v2.6M8.8 13.1v3.2" stroke="#573114" strokeWidth="1.4" strokeLinecap="round" />
      {/* Sound blast arcs */}
      <path d="M19.6 9.8a4.8 4.8 0 0 1 0 6.6M21.4 7.8a7.4 7.4 0 0 1 0 10.6" fill="none" stroke="#fde68a" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function RouteIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M4.5 18.5h6a3 3 0 0 0 0-6H9.5a3 3 0 0 1 0-6H17"
        fill="none"
        stroke="#22190f"
        strokeWidth="4.6"
        strokeLinecap="round"
      />
      <path
        d="M4.5 18.5h6a3 3 0 0 0 0-6H9.5a3 3 0 0 1 0-6H17"
        fill="none"
        stroke="#f9e39e"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeDasharray="3.2 2.8"
      />
      {/* Spawn portal dot */}
      <circle cx="4.5" cy="18.5" r="3" fill="#f97316" stroke="#2a1106" strokeWidth="1.4" />
      {/* Keep flag endpoint */}
      <line x1="18.5" y1="3.5" x2="18.5" y2="10.2" stroke="#d9c3a3" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M18.5 3.8l4.2 1.8-4.2 1.8z" fill="#3b82f6" stroke="#13223b" strokeWidth="1" strokeLinejoin="round" />
    </svg>
  );
}

export function ClockIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="sf-sand" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fde68a" />
          <stop offset="100%" stopColor="#d98e26" />
        </linearGradient>
      </defs>
      {/* Brass top & bottom plates */}
      <rect x="6" y="2.5" width="12" height="2.8" rx="1.2" fill="#e0a943" stroke="#2c1b06" strokeWidth="1.5" />
      <rect x="6" y="18.7" width="12" height="2.8" rx="1.2" fill="#e0a943" stroke="#2c1b06" strokeWidth="1.5" />
      {/* Glass body */}
      <path
        d="M7.5 5.3c0 4 2.5 5.2 4.5 6.7 2 1.5 4.5 2.7 4.5 6.7h-9c0-4 2.5-5.2 4.5-6.7 2-1.5 4.5-2.7 4.5-6.7h-9z"
        fill="#cdefff"
        fillOpacity="0.28"
        stroke="#2c1b06"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      {/* Upper & lower sand cones */}
      <path d="M9 7.8h6L12 11.4 9 7.8z" fill="url(#sf-sand)" />
      <path d="M8.6 18.2l3.4-3.3 3.4 3.3H8.6z" fill="url(#sf-sand)" />
      <line x1="12" y1="11.4" x2="12" y2="15" stroke="#fde047" strokeWidth="1.2" />
    </svg>
  );
}

export function UnitsIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      {/* Crossed spears + war helmet silhouette */}
      <path d="M4.5 4.5l15 15M19.5 4.5l-15 15" stroke="#b8c1cc" strokeWidth="2" strokeLinecap="round" />
      <path d="M3.5 3.5l3.5 1.4-2.1 2.1zM20.5 3.5l-3.5 1.4 2.1 2.1z" fill="#e2e8f0" stroke="#1e242b" strokeWidth="0.9" />
      <path
        d="M12 6.5a5 5 0 0 1 5 5v3.5l-5 2.5-5-2.5V11.5a5 5 0 0 1 5-5z"
        fill="#c95b34"
        stroke="#241008"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <rect x="9" y="11" width="6" height="2" rx="0.8" fill="#fde047" />
    </svg>
  );
}

export function ShieldIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="sf-shield-blue" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#60a5fa" />
          <stop offset="52%" stopColor="#2563eb" />
          <stop offset="100%" stopColor="#1e3a8a" />
        </linearGradient>
      </defs>
      <path
        d="M12 2.4l8.2 3.2v6c0 5.3-3.5 8.8-8.2 10.2-4.7-1.4-8.2-4.9-8.2-10.2v-6L12 2.4z"
        fill="url(#sf-shield-blue)"
        stroke="#101d36"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      {/* Inner rim */}
      <path
        d="M12 4.6l6 2.3v4.6c0 3.9-2.5 6.6-6 7.8-3.5-1.2-6-3.9-6-7.8V6.9l6-2.3z"
        fill="none"
        stroke="#93c5fd"
        strokeWidth="0.9"
        opacity="0.7"
      />
      {/* Brass heraldic crossboss */}
      <path d="M12 6v12.2M7.6 10.6h8.8" stroke="#facc15" strokeWidth="2.3" strokeLinecap="round" />
      <circle cx="12" cy="10.6" r="1.8" fill="#fff3b0" stroke="#7a4c08" strokeWidth="0.9" />
    </svg>
  );
}

export function SwordFlameIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="sf-blade-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f8fafc" />
          <stop offset="60%" stopColor="#cbd5e1" />
          <stop offset="100%" stopColor="#64748b" />
        </linearGradient>
        <linearGradient id="sf-fire-wrap" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stopColor="#dc2626" />
          <stop offset="55%" stopColor="#f97316" />
          <stop offset="100%" stopColor="#fde047" />
        </linearGradient>
      </defs>
      {/* Flame halo behind blade */}
      <path
        d="M9.5 14.5C7 10 9.5 6 13 4.2c.6 1.8 1.5 2.4 2.5 1.8-.3-1.7.8-3 2.5-3.6 1.2 3.2 1.2 6.8-1 9.5-1.5 1.8-4.1 2.7-7.5 2.6z"
        fill="url(#sf-fire-wrap)"
        stroke="#361005"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      {/* Diagonal broadsword */}
      <path
        d="M7.5 16.5l10.2-10.8 2.4-.8-.8 2.4L8.6 17.6z"
        fill="url(#sf-blade-grad)"
        stroke="#1e1b18"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      {/* Brass crossguard & pommel */}
      <path d="M5.2 13.6l5.2 5.2" stroke="#eab308" strokeWidth="2.8" strokeLinecap="round" />
      <path d="M6.8 17.2l-2.7 2.7" stroke="#633519" strokeWidth="2.8" strokeLinecap="round" />
      <circle cx="3.8" cy="20.2" r="1.6" fill="#facc15" stroke="#2d1904" strokeWidth="1" />
    </svg>
  );
}

export function BarrageIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      {/* Ground target impact ring */}
      <ellipse cx="12" cy="18.2" rx="8.4" ry="3.2" fill="#f97316" fillOpacity="0.26" stroke="#fb923c" strokeWidth="1.5" strokeDasharray="2.5 2" />
      <ellipse cx="12" cy="18.2" rx="4.2" ry="1.5" fill="#fde047" fillOpacity="0.7" />
      {/* Three falling flaming arrows */}
      <g stroke="#291206" strokeWidth="1.1" strokeLinejoin="round">
        <path d="M4.5 3.5l5.5 12" stroke="#fde68a" strokeWidth="2" strokeLinecap="round" />
        <polygon points="10.8,17.2 7.4,14.8 10.6,13.6" fill="#f97316" />
        <path d="M10.5 2l3.8 13.5" stroke="#fde68a" strokeWidth="2.2" strokeLinecap="round" />
        <polygon points="14.7,17.3 11.7,14.6 15.1,13.7" fill="#ef4444" />
        <path d="M16.8 3.2l1.2 11.8" stroke="#fde68a" strokeWidth="2" strokeLinecap="round" />
        <polygon points="18.1,16.8 15.8,13.9 19.2,13.6" fill="#f97316" />
      </g>
      <circle cx="5.2" cy="4.2" r="1.6" fill="#fb923c" />
      <circle cx="10.9" cy="2.8" r="1.7" fill="#fde047" />
      <circle cx="16.9" cy="4" r="1.5" fill="#fb923c" />
    </svg>
  );
}

/** Isometric 2.5D miniature dioramas matching Stackfort's sprite-stacked towers */
export function TowerIcon({ type, className = 'w-9 h-9' }: { type: TowerType; className?: string }) {
  if (type === TowerType.Archer) {
    return (
      <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
        {/* Ground shadow */}
        <ellipse cx="20" cy="33.5" rx="13" ry="4" fill="#100c08" opacity="0.55" />
        {/* Stepped stone plinth */}
        <path d="M9 27l11 5.5L31 27v4.5L20 36.5 9 31.5z" fill="#6b665d" stroke="#1b1610" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M20 32.5L31 27v4.5L20 36.5z" fill="#4f4b44" stroke="#1b1610" strokeWidth="1.4" strokeLinejoin="round" />
        {/* Timber watch body */}
        <path d="M11 18l9 4.5L29 18v9.5L20 32l-9-4.5z" fill="#a86d3d" stroke="#1b1610" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M20 22.5L29 18v9.5L20 32z" fill="#7d4f2b" stroke="#1b1610" strokeWidth="1.4" strokeLinejoin="round" />
        {/* Crimson roof overhang & merlons */}
        <path d="M7.5 15L20 8.5 32.5 15 20 21.5z" fill="#c94f3a" stroke="#1b1610" strokeWidth="1.7" strokeLinejoin="round" />
        <path d="M7.5 15v3.2L20 24.7V21.5z" fill="#9c3828" stroke="#1b1610" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M20 21.5v3.2l12.5-6.5V15z" fill="#78281c" stroke="#1b1610" strokeWidth="1.5" strokeLinejoin="round" />
        {/* Rotating brass ballista */}
        <path d="M12.5 12.2c4.5-4 11-4 15.2 0" fill="none" stroke="#f5cb6c" strokeWidth="2.8" strokeLinecap="round" />
        <path d="M12.5 12.2l15.2 0" stroke="#fef3c7" strokeWidth="1" opacity="0.7" />
        <line x1="20" y1="5.5" x2="20" y2="16.5" stroke="#fff7df" strokeWidth="2.1" strokeLinecap="round" />
        <polygon points="20,4 17.5,8.2 22.5,8.2" fill="#e2e8f0" stroke="#1b1610" strokeWidth="1.1" strokeLinejoin="round" />
      </svg>
    );
  }
  if (type === TowerType.Mortar) {
    return (
      <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
        <ellipse cx="20" cy="33.5" rx="14" ry="4.2" fill="#100c08" opacity="0.58" />
        {/* Heavy masonry octagon base */}
        <path d="M7 24l13 6.2L33 24v6.2L20 36 7 30.2z" fill="#635f59" stroke="#171412" strokeWidth="1.7" strokeLinejoin="round" />
        <path d="M20 30.2L33 24v6.2L20 36z" fill="#474440" stroke="#171412" strokeWidth="1.4" strokeLinejoin="round" />
        {/* Riveted copper bastion collar */}
        <path d="M9 19l11 5.2L31 19v5.2L20 29.4 9 24.2z" fill="#cf7d3e" stroke="#1a1410" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M9 19l11-5.2L31 19 20 24.2z" fill="#e09455" stroke="#1a1410" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M20 24.2L31 19v5.2L20 29.4z" fill="#9c5927" stroke="#1a1410" strokeWidth="1.4" strokeLinejoin="round" />
        {/* Angled cast-iron mortar tube */}
        <path d="M13 20l9-12 8.2 5.8-9 12z" fill="#3a4048" stroke="#121417" strokeWidth="1.7" strokeLinejoin="round" />
        <path d="M15 18l8-10.6" stroke="#64707d" strokeWidth="2.2" strokeLinecap="round" opacity="0.7" />
        {/* Gold muzzle ring & spark */}
        <ellipse cx="26.1" cy="10.9" rx="4.2" ry="2.8" transform="rotate(35 26.1 10.9)" fill="#181a1f" stroke="#f0b64a" strokeWidth="1.9" />
        <circle cx="30" cy="6.5" r="2.6" fill="#fb923c" />
        <circle cx="30" cy="6.5" r="1.2" fill="#fef08a" />
      </svg>
    );
  }
  if (type === TowerType.Arc) {
    return (
      <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
        <ellipse cx="20" cy="33.5" rx="13" ry="4" fill="#120d20" opacity="0.58" />
        {/* Gunmetal plinth */}
        <path d="M9 26.5l11 5.2 11-5.2v4.8L20 36 9 31.3z" fill="#4f5866" stroke="#151922" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M20 31.7l11-5.2v4.8L20 36z" fill="#373f4d" stroke="#151922" strokeWidth="1.4" strokeLinejoin="round" />
        {/* Copper coil rings */}
        <ellipse cx="20" cy="24" rx="8.5" ry="3.2" fill="#c87c3e" stroke="#24150a" strokeWidth="1.4" />
        <ellipse cx="20" cy="19.5" rx="6.8" ry="2.6" fill="#8b5cf6" stroke="#1e1338" strokeWidth="1.4" />
        <ellipse cx="20" cy="15.5" rx="5.2" ry="2.1" fill="#c87c3e" stroke="#24150a" strokeWidth="1.3" />
        {/* Glowing Tesla sphere orb */}
        <circle cx="20" cy="9.8" r="5.6" fill="#a78bfa" stroke="#1e1b4b" strokeWidth="1.6" />
        <circle cx="18.6" cy="8.4" r="2.2" fill="#ecfeff" />
        {/* Crackling lightning bolts */}
        <path d="M12.5 8l-3.5 3.5 2.4.8-2.2 3.2M27.5 8l3.5 3.5-2.4.8 2.2 3.2" fill="none" stroke="#67e8f9" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <ellipse cx="20" cy="33.5" rx="12.5" ry="3.8" fill="#0d1820" opacity="0.58" />
      {/* Frosted slate plinth */}
      <path d="M9.5 26.5l10.5 5 10.5-5v4.8L20 36 9.5 31.3z" fill="#5e7487" stroke="#131c24" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M20 31.5l10.5-5v4.8L20 36z" fill="#435566" stroke="#131c24" strokeWidth="1.4" strokeLinejoin="round" />
      {/* Ice rim top */}
      <path d="M10.5 25l9.5-4.4 9.5 4.4-9.5 4.4z" fill="#bfeaff" stroke="#182a38" strokeWidth="1.5" strokeLinejoin="round" />
      {/* Orbiting frost crystal shards */}
      <polygon points="8.5,14.5 11.2,11.5 12.2,16.5" fill="#7dd3fc" stroke="#122838" strokeWidth="1.1" strokeLinejoin="round" />
      <polygon points="31.5,15.5 28.8,12.5 28.2,17.8" fill="#7dd3fc" stroke="#122838" strokeWidth="1.1" strokeLinejoin="round" />
      {/* Floating sapphire spire */}
      <polygon points="20,3 27.5,14 20,25.5 12.5,14" fill="#38bdf8" stroke="#0d2538" strokeWidth="1.7" strokeLinejoin="round" />
      <polygon points="20,3 27.5,14 20,16" fill="#7dd3fc" />
      <polygon points="20,16 27.5,14 20,25.5" fill="#0284c7" />
      <polygon points="20,6 23.2,14 20,19.5 16.8,14" fill="#e0f7ff" />
    </svg>
  );
}

/** Miniature sprite-stacked invader unit portraits */
export function EnemyUnitIcon({ type, className = 'w-9 h-9' }: { type: string; className?: string }) {
  if (type === 'swarmer') {
    return (
      <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
        <ellipse cx="18" cy="30" rx="14" ry="4" fill="#100908" opacity="0.52" />
        {/* Back swarmer */}
        <path d="M9 17c-1-3 1-5 3-5" stroke="#220c0a" strokeWidth="1.6" strokeLinecap="round" />
        <ellipse cx="15" cy="23.5" rx="8.5" ry="6.2" fill="#b83226" stroke="#210b09" strokeWidth="1.7" />
        <ellipse cx="14.5" cy="21.5" rx="5.5" ry="3.2" fill="#e05344" opacity="0.7" />
        {/* Front swarmer */}
        <path d="M23 12l2-4.5M29 12.5l2.5-4" stroke="#210b09" strokeWidth="1.8" strokeLinecap="round" />
        <ellipse cx="25.5" cy="20" rx="8.5" ry="6.6" fill="#e34d3c" stroke="#210b09" strokeWidth="1.8" />
        <ellipse cx="25" cy="17.6" rx="5" ry="2.8" fill="#ff8470" opacity="0.65" />
        <circle cx="29" cy="18.2" r="1.8" fill="#fde047" stroke="#240c06" strokeWidth="0.8" />
        <circle cx="23.8" cy="19.2" r="1.4" fill="#fde047" stroke="#240c06" strokeWidth="0.7" />
      </svg>
    );
  }
  if (type === 'raider') {
    return (
      <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
        <ellipse cx="20" cy="33" rx="11.5" ry="3.6" fill="#100908" opacity="0.55" />
        {/* Armored torso */}
        <rect x="12" y="15.5" width="15" height="15.5" rx="4.5" fill="#cc5930" stroke="#241108" strokeWidth="1.8" />
        <rect x="13.5" y="21" width="12" height="3" fill="#4f2918" />
        {/* Helmet & plume */}
        <path d="M19.5 4.5c4.5-.2 6.5 3.5 5 5.8-2.4.5-4.8.2-6-1.5z" fill="#ef4444" stroke="#2b0c0a" strokeWidth="1.3" strokeLinejoin="round" />
        <circle cx="19.5" cy="13.2" r="5.6" fill="#98a2ad" stroke="#181c22" strokeWidth="1.8" />
        <rect x="15.2" y="12" width="8.6" height="2.4" rx="1" fill="#1e242b" />
        <circle cx="17.5" cy="13.2" r="0.9" fill="#fde047" />
        <circle cx="21.5" cy="13.2" r="0.9" fill="#fde047" />
        {/* Riveted brass kite shield */}
        <path d="M23.5 16l8 2v7.2c0 3.2-2.2 5.2-4 6.2-1.8-1-4-3-4-6.2V18z" fill="#e5a93c" stroke="#261705" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M27.5 18.4v9.6" stroke="#fff3be" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    );
  }
  if (type === 'tank') {
    return (
      <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
        <ellipse cx="20" cy="33.5" rx="15" ry="4" fill="#0d0f12" opacity="0.58" />
        {/* Armored treads */}
        <rect x="6" y="23.5" width="28" height="8" rx="4" fill="#2b3036" stroke="#101214" strokeWidth="1.8" />
        <circle cx="12" cy="27.5" r="2.2" fill="#828e9b" />
        <circle cx="20" cy="27.5" r="2.2" fill="#828e9b" />
        <circle cx="28" cy="27.5" r="2.2" fill="#828e9b" />
        {/* Sloped steel hull */}
        <path d="M8.5 14.5h23l2.2 9.2H6.3z" fill="#5e6975" stroke="#14181c" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M9.5 16h21" stroke="#9aa5b1" strokeWidth="1.8" strokeLinecap="round" opacity="0.7" />
        {/* Riveted cupola turret */}
        <rect x="13" y="8.5" width="14" height="7" rx="2" fill="#7c8794" stroke="#14181c" strokeWidth="1.7" />
        <rect x="15.5" y="10.8" width="9" height="2" rx="0.8" fill="#181c21" />
        <circle cx="17.8" cy="11.8" r="0.8" fill="#fb923c" />
        <circle cx="22.2" cy="11.8" r="0.8" fill="#fb923c" />
      </svg>
    );
  }
  if (type === 'sprinter') {
    return (
      <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
        <ellipse cx="20" cy="33" rx="11" ry="3.4" fill="#061f18" opacity="0.54" />
        {/* Trailing emerald scarf */}
        <path d="M16 17L5 14l4 6-3 3 10-1z" fill="#10b981" stroke="#062c22" strokeWidth="1.5" strokeLinejoin="round" />
        {/* Hooded runner body */}
        <path d="M13 30c0-8 4-14 8.5-14s8.5 6 8.5 14z" fill="#047857" stroke="#062c22" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M21 8c-4.5 1-8 5-8 10h16c0-5-3.5-9-8-10z" fill="#10b981" stroke="#062c22" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M17.5 14h8" stroke="#fde047" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="24" cy="14" r="1" fill="#062c22" />
      </svg>
    );
  }
  if (type === 'brute') {
    return (
      <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
        <ellipse cx="20" cy="33.5" rx="13" ry="3.8" fill="#1c0d04" opacity="0.58" />
        {/* Broad bronze armored torso */}
        <rect x="9" y="14" width="21" height="17.5" rx="5" fill="#b45309" stroke="#2c1204" strokeWidth="1.8" />
        {/* Horned helm */}
        <path d="M12 11L7 6l7 2M28 11l5-5-7 2" fill="#fef3c7" stroke="#2c1204" strokeWidth="1.3" strokeLinejoin="round" />
        <circle cx="19.5" cy="12.5" r="6.2" fill="#d97706" stroke="#2c1204" strokeWidth="1.8" />
        <rect x="14.8" y="11.4" width="9.4" height="2.6" rx="1" fill="#2c1204" />
        <circle cx="17.5" cy="12.7" r="1" fill="#fef08a" />
        <circle cx="21.5" cy="12.7" r="1" fill="#fef08a" />
        {/* Spiked bronze round shield */}
        <circle cx="28" cy="24" r="7.5" fill="#f59e0b" stroke="#2c1204" strokeWidth="1.7" />
        <circle cx="28" cy="24" r="2.2" fill="#e2e8f0" stroke="#2c1204" strokeWidth="1" />
      </svg>
    );
  }
  if (type === 'shaman') {
    return (
      <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
        <ellipse cx="19" cy="33.5" rx="11.5" ry="3.4" fill="#062120" opacity="0.54" />
        {/* Teal hooded robe */}
        <path d="M10 31l4-16c2-5 8-5 10 0l4 16z" fill="#0f766e" stroke="#062624" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M19 6l-6 11h12z" fill="#14b8a6" stroke="#062624" strokeWidth="1.7" strokeLinejoin="round" />
        <circle cx="17" cy="15.5" r="1.2" fill="#6ee7b7" />
        <circle cx="21" cy="15.5" r="1.2" fill="#6ee7b7" />
        {/* Glowing rune orb staff */}
        <path d="M30 14v18" stroke="#713f12" strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="30" cy="11.5" r="4.8" fill="#34d399" stroke="#fde047" strokeWidth="1.6" />
        <circle cx="29" cy="10.2" r="1.5" fill="#ecfdf5" />
      </svg>
    );
  }
  if (type === 'splitter') {
    return (
      <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
        <ellipse cx="20" cy="33" rx="13" ry="3.8" fill="#1a0626" opacity="0.55" />
        <ellipse cx="20" cy="24" rx="12" ry="8.5" fill="#6b21a8" stroke="#240836" strokeWidth="1.8" />
        <circle cx="15" cy="17.5" r="4.2" fill="#e879f9" stroke="#4a044e" strokeWidth="1.2" />
        <circle cx="25" cy="17.5" r="4.2" fill="#e879f9" stroke="#4a044e" strokeWidth="1.2" />
        <circle cx="20" cy="13.8" r="4.6" fill="#f5d0fe" stroke="#4a044e" strokeWidth="1.2" />
        <circle cx="16.5" cy="26" r="1.6" fill="#fef08a" />
        <circle cx="23.5" cy="26" r="1.6" fill="#fef08a" />
      </svg>
    );
  }
  if (type === 'wraith') {
    return (
      <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
        <ellipse cx="20" cy="34" rx="10" ry="3" fill="#082f49" opacity="0.45" />
        <path d="M11 31l3-15c1-6 11-6 12 0l3 15-4.5-3.2L20 31.5l-4.5-3.7z" fill="#312e81" stroke="#38bdf8" strokeWidth="1.6" strokeLinejoin="round" />
        <circle cx="20" cy="13.5" r="6" fill="#4338ca" stroke="#67e8f9" strokeWidth="1.5" />
        <circle cx="17.8" cy="13.8" r="1.5" fill="#67e8f9" />
        <circle cx="22.2" cy="13.8" r="1.5" fill="#67e8f9" />
      </svg>
    );
  }
  if (type === 'bulwark') {
    return (
      <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
        <ellipse cx="20" cy="33.5" rx="13" ry="3.8" fill="#082f49" opacity="0.56" />
        <rect x="10" y="14" width="20" height="17" rx="4" fill="#475569" stroke="#0f172a" strokeWidth="1.8" />
        <circle cx="20" cy="12" r="5.5" fill="#94a3b8" stroke="#0f172a" strokeWidth="1.6" />
        <rect x="16" y="11" width="8" height="2" rx="1" fill="#67e8f9" />
        <path d="M22 16l10 2v8c0 4-3 6-5 7-2-1-5-3-5-7z" fill="#06b6d4" stroke="#ecfeff" strokeWidth="1.4" strokeLinejoin="round" />
      </svg>
    );
  }
  if (type === 'warlord') {
    return (
      <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
        <ellipse cx="20" cy="33.5" rx="13.5" ry="3.8" fill="#2a0808" opacity="0.58" />
        <path d="M31 6v26" stroke="#eab308" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M31 7l-9 3.5 9 3.5z" fill="#ef4444" stroke="#7f1d1d" strokeWidth="1.1" strokeLinejoin="round" />
        <rect x="8" y="14.5" width="19" height="17" rx="4.5" fill="#991b1b" stroke="#2c0a0a" strokeWidth="1.8" />
        <circle cx="17.5" cy="12" r="5.8" fill="#f59e0b" stroke="#2c1204" strokeWidth="1.6" />
        <rect x="14" y="11" width="7" height="2.2" rx="0.8" fill="#1e0b08" />
      </svg>
    );
  }
  if (type === 'titan') {
    return (
      <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
        <ellipse cx="20" cy="34.5" rx="16" ry="4.2" fill="#140906" opacity="0.68" />
        {/* Solar halo crown & sweeping horns */}
        <circle cx="20" cy="12" r="7.5" fill="none" stroke="#fde047" strokeWidth="1.8" strokeDasharray="3 2" />
        <path d="M9.5 14L2.5 4.5l10 5.5M30.5 14l7-9.5-10 5.5" fill="#f59e0b" stroke="#2c1204" strokeWidth="1.7" strokeLinejoin="round" />
        {/* Obsidian titan chassis */}
        <rect x="6" y="13" width="28" height="20" rx="5.5" fill="#292524" stroke="#0f0c0b" strokeWidth="2" />
        {/* Molten furnace core & eyes */}
        <circle cx="20" cy="26" r="4.6" fill="#ea580c" stroke="#431407" strokeWidth="1.4" />
        <circle cx="20" cy="26" r="2.2" fill="#fef08a" />
        <polygon points="11.5,18.5 17,20.2 15.2,22.4 11.5,20.8" fill="#fde047" />
        <polygon points="28.5,18.5 23,20.2 24.8,22.4 28.5,20.8" fill="#fde047" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <ellipse cx="20" cy="34" rx="14.5" ry="4" fill="#160710" opacity="0.62" />
      {/* Massive horned war-golem Dreadnought */}
      <path d="M11 13.5L4.5 5l9.5 5.2M29 13.5L35.5 5 26 10.2" fill="#f59e0b" stroke="#2d1603" strokeWidth="1.7" strokeLinejoin="round" />
      <rect x="7.5" y="12.5" width="25" height="19" rx="5" fill="#731d4c" stroke="#1e0713" strokeWidth="2" />
      {/* Obsidian shoulder pauldrons */}
      <path d="M5 17.5a5 5 0 0 1 6-3v7H6.5a2 2 0 0 1-1.5-4zM35 17.5a5 5 0 0 0-6-3v7h4.5a2 2 0 0 0 1.5-4z" fill="#4f1535" stroke="#1e0713" strokeWidth="1.6" />
      {/* Gold crown band */}
      <path d="M13 12.5l3-4 4 3 4-3 3 4" fill="#facc15" stroke="#361c04" strokeWidth="1.4" strokeLinejoin="round" />
      {/* Glowing ember eyes & furnace jaw */}
      <polygon points="12.5,19.5 17.5,21 15.5,23.2 12.5,21.5" fill="#fde047" />
      <polygon points="27.5,19.5 22.5,21 24.5,23.2 27.5,21.5" fill="#fde047" />
      <rect x="12.5" y="25.5" width="15" height="3.2" rx="1.2" fill="#1e0713" />
      <path d="M14.5 27.1h2.5M18.8 27.1h2.4M23 27.1h2.5" stroke="#fb923c" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

/** Utility & navigation icons crafted in Stackfort's heavy bevel stroke language */

export function PlayIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M6.5 4.8L19.2 12 6.5 19.2z" fill="currentColor" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

export function PauseIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <rect x="5.5" y="4.5" width="4.8" height="15" rx="1.4" />
      <rect x="13.7" y="4.5" width="4.8" height="15" rx="1.4" />
    </svg>
  );
}

export function SoundIcon({ muted, className = 'w-4 h-4' }: { muted: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M11 4.5L5.8 8.8H3v6.4h2.8L11 19.5z" fill="currentColor" strokeLinejoin="round" />
      {muted ? (
        <>
          <line x1="15.5" y1="8.8" x2="21" y2="15.2" stroke="#f87171" strokeWidth="2.4" />
          <line x1="21" y1="8.8" x2="15.5" y2="15.2" stroke="#f87171" strokeWidth="2.4" />
        </>
      ) : (
        <>
          <path d="M15.4 8.6a4.8 4.8 0 0 1 0 6.8" />
          <path d="M18.6 5.6a9 9 0 0 1 0 12.8" />
        </>
      )}
    </svg>
  );
}

export function RestartIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3.5 12a8.5 8.5 0 1 0 2.7-6.2L3.5 8.4" />
      <path d="M3.5 3.5v5h5" />
    </svg>
  );
}

export function SpeedIcon({ fast, className = 'w-4 h-4' }: { fast: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M4.5 6.2L12.2 12l-7.7 5.8z" opacity={fast ? 1 : 0.9} />
      {fast && <path d="M12.2 6.2L19.9 12l-7.7 5.8z" />}
    </svg>
  );
}

export function AutoWaveIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M19.5 10a7.8 7.8 0 0 0-13.8-2.8L4 9" />
      <path d="M4 4.5V9h4.5" />
      <path d="M4.5 14a7.8 7.8 0 0 0 13.8 2.8L20 15" />
      <path d="M20 19.5V15h-4.5" />
    </svg>
  );
}

export function UpgradeIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 19.5V5.8" />
      <path d="M5.8 11.6L12 5.4l6.2 6.2" />
      <path d="M7.8 16.4L12 12.2l4.2 4.2" opacity="0.65" />
    </svg>
  );
}

export function SellIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="8.2" fill="currentColor" fillOpacity="0.16" />
      <path d="M12 7.6v8.8M9.5 10.2h4a1.5 1.5 0 0 1 0 3h-3a1.5 1.5 0 0 0 0 3H15" />
    </svg>
  );
}

export function CloseIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
      <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />
    </svg>
  );
}

export function LeaveDoorIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {/* Timber keep doorway arch + exit arrow */}
      <path d="M13 4.5H7.2a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2H13" />
      <path d="M10.5 12h9.2M16.5 8.5L20 12l-3.5 3.5" />
    </svg>
  );
}

export function BackArrowIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M19 12H5.5M11 6l-6 6 6 6" />
    </svg>
  );
}

export function SwapSidesIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4.5 8.5h13.5l-3.5-3.5" stroke="#93c5fd" />
      <path d="M19.5 15.5H6l3.5 3.5" stroke="#fdba74" />
    </svg>
  );
}

export function CopyLinkIcon({ copied, className = 'w-4 h-4' }: { copied?: boolean; className?: string }) {
  return copied ? (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="#4ade80" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12.5l4.8 4.8L19 7" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="8.5" y="8" width="11" height="12.5" rx="2" fill="currentColor" fillOpacity="0.14" />
      <path d="M15.5 8V6a2 2 0 0 0-2-2H6.5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h2" />
    </svg>
  );
}

export function CheckReadyIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="9.2" fill="#22c55e" stroke="#0c2e19" strokeWidth="1.7" />
      <path d="M7.6 12.3l3.1 3.1 5.8-6.4" fill="none" stroke="#f0fdf4" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function UsersIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <circle cx="8.5" cy="9" r="3.4" fill="#60a5fa" stroke="#13223b" strokeWidth="1.5" />
      <path d="M2.8 19.2c.4-3.3 2.6-5.2 5.7-5.2s5.3 1.9 5.7 5.2" fill="#3b82f6" stroke="#13223b" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="16.2" cy="9.5" r="3" fill="#fb923c" stroke="#361408" strokeWidth="1.5" />
      <path d="M14.5 14.3c3.2.2 5.5 2 6.2 4.9" fill="#ea580c" stroke="#361408" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function CrownIcon({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="sf-crown-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="55%" stopColor="#eab308" />
          <stop offset="100%" stopColor="#a16207" />
        </linearGradient>
      </defs>
      <path
        d="M4.5 22.5L3 10.5l7.5 5.2L16 6l5.5 9.7 7.5-5.2-1.5 12z"
        fill="url(#sf-crown-grad)"
        stroke="#362004"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <rect x="4.5" y="22.5" width="23" height="4.2" rx="1.6" fill="#ca8a04" stroke="#362004" strokeWidth="1.8" />
      <circle cx="16" cy="18.2" r="2" fill="#3b82f6" stroke="#1e293b" strokeWidth="1" />
      <circle cx="9.6" cy="19" r="1.4" fill="#ef4444" stroke="#2d0c0a" strokeWidth="0.9" />
      <circle cx="22.4" cy="19" r="1.4" fill="#ef4444" stroke="#2d0c0a" strokeWidth="0.9" />
    </svg>
  );
}

export function BrokenKeepIcon({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <path
        d="M6 27V11h5v4h3V8h4v6l3-3h5v16z"
        fill="#70695f"
        stroke="#1c1712"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M12.5 27v-7.5a3.5 3.5 0 0 1 7 0V27" fill="#241512" stroke="#1c1712" strokeWidth="1.6" />
      {/* Crack lightning line */}
      <path d="M15.5 9l-2 5 3.2 2-1.8 4.2" fill="none" stroke="#f87171" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function TargetModeIcon({ mode, className = 'w-3 h-3' }: { mode: string; className?: string }) {
  if (mode === 'first') {
    return (
      <svg viewBox="0 0 16 16" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 8h9M8.5 4.5L12 8l-3.5 3.5" />
      </svg>
    );
  }
  if (mode === 'closest') {
    return (
      <svg viewBox="0 0 16 16" className={className} fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
        <circle cx="8" cy="8" r="5" />
        <circle cx="8" cy="8" r="1.8" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 16 16" className={className} fill="currentColor" aria-hidden="true">
      <path d="M8 2.2l1.8 3.6 4 .6-2.9 2.8.7 4L8 11.3l-3.6 1.9.7-4-2.9-2.8 4-.6z" />
    </svg>
  );
}

export function EmoteIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path
        d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8A2.5 2.5 0 0 1 17.5 16H11l-4.5 4v-4h-.01A2.5 2.5 0 0 1 4 13.5v-8z"
        fill="#f0c869"
        stroke="#2b1e0a"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <circle cx="9.2" cy="9.5" r="1.25" fill="#2b1e0a" />
      <circle cx="14.8" cy="9.5" r="1.25" fill="#2b1e0a" />
      <path d="M9.4 12.6c1.5 1.1 3.7 1.1 5.2 0" stroke="#2b1e0a" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function RefreshIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 11a8 8 0 1 0-2.1 5.4" />
      <path d="M20 5v6h-6" />
    </svg>
  );
}

export function EyeIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path
        d="M2.2 12C4.4 7.7 7.9 5.5 12 5.5S19.6 7.7 21.8 12c-2.2 4.3-5.7 6.5-9.8 6.5S4.4 16.3 2.2 12z"
        fill="#1e293b"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="3.4" fill="#38bdf8" stroke="#0f172a" strokeWidth="1.2" />
      <circle cx="12" cy="12" r="1.4" fill="#0f172a" />
      <circle cx="13.2" cy="10.8" r="0.8" fill="#e0f2fe" />
    </svg>
  );
}

export function ScrollVoteIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="sf-scroll-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fdf0c4" />
          <stop offset="100%" stopColor="#d8b468" />
        </linearGradient>
      </defs>
      <path
        d="M5 4.5h12.5a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6.5a2 2 0 0 1-2-2V6.5a2 2 0 0 1 .5-2z"
        fill="url(#sf-scroll-bg)"
        stroke="#2a1d0b"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <rect x="3" y="4" width="16" height="3" rx="1.5" fill="#9c6a24" stroke="#2a1d0b" strokeWidth="1.4" />
      <path d="M8 11.8l2.2 2.2 4.8-4.5" stroke="#1d6f3c" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <line x1="8" y1="16.5" x2="15.8" y2="16.5" stroke="#6b4f24" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function TrashIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v6M14 11v6" />
    </svg>
  );
}

export function FeatureWishIcon({ id, className = 'w-6 h-6' }: { id: string; className?: string }) {
  if (id === 'new_towers') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <polygon points="13.5,2.2 5.5,13.2 11.4,13.2 10,21.8 18.5,10.2 12.6,10.2" fill="#60a5fa" stroke="#0f1f3a" strokeWidth="1.7" strokeLinejoin="round" />
        <polygon points="12.5,5.5 8.5,11.6 12,11.6" fill="#e0f2fe" />
      </svg>
    );
  }
  if (id === 'new_maps') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path d="M3 6.2l6-2.4 6 2.4 6-2.4v14l-6 2.4-6-2.4-6 2.4z" fill="#4ade80" stroke="#122b18" strokeWidth="1.7" strokeLinejoin="round" />
        <path d="M9 3.8v14M15 6.2v14" stroke="#122b18" strokeWidth="1.4" />
        <circle cx="12" cy="11.5" r="2.2" fill="#fde047" stroke="#2d1e04" strokeWidth="1" />
      </svg>
    );
  }
  if (id === 'hero_units') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path d="M5 18.5V11a7 7 0 0 1 14 0v7.5l-7 3-7-3z" fill="#cbd5e1" stroke="#18202c" strokeWidth="1.7" strokeLinejoin="round" />
        <rect x="7.5" y="10.5" width="9" height="2.8" rx="0.8" fill="#1e293b" />
        <path d="M12 2.2l1.8 4.2-1.8 1.2-1.8-1.2z" fill="#facc15" stroke="#362004" strokeWidth="1.1" strokeLinejoin="round" />
      </svg>
    );
  }
  if (id === 'new_enemies') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path d="M5 9L2.5 3.5l5 3.5M19 9l2.5-5.5-5 3.5" fill="#f59e0b" stroke="#2c1603" strokeWidth="1.5" strokeLinejoin="round" />
        <rect x="5" y="8" width="14" height="12" rx="4" fill="#ea580c" stroke="#2b1005" strokeWidth="1.7" />
        <polygon points="8.2,12.5 11.2,13.6 9,15.4" fill="#fef08a" />
        <polygon points="15.8,12.5 12.8,13.6 15,15.4" fill="#fef08a" />
      </svg>
    );
  }
  if (id === 'coop_mode') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path d="M7 4l5.2 2v5c0 3.2-2.2 5.4-5.2 6.5-3-1.1-5.2-3.3-5.2-6.5V6L7 4z" fill="#60a5fa" stroke="#13223b" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M17 6.5l5 2v5c0 3.2-2.1 5.3-5 6.4-2.9-1.1-5-3.2-5-6.4v-5l5-2z" fill="#a78bfa" stroke="#22133b" strokeWidth="1.6" strokeLinejoin="round" />
      </svg>
    );
  }
  if (id === 'ranked_lb') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path d="M6.5 4h11v6.2a5.5 5.5 0 0 1-11 0V4z" fill="#f472b6" stroke="#361224" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M6.5 6H4a2 2 0 0 0 2 3.8M17.5 6H20a2 2 0 0 1-2 3.8" fill="none" stroke="#f9a8d4" strokeWidth="1.6" strokeLinecap="round" />
        <rect x="10.2" y="15.5" width="3.6" height="3.2" fill="#e5a935" stroke="#2b1b05" strokeWidth="1.2" />
        <rect x="7.5" y="18.7" width="9" height="2.6" rx="1" fill="#eab308" stroke="#2b1b05" strokeWidth="1.3" />
      </svg>
    );
  }
  if (id === 'map_editor') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <rect x="3.5" y="3.5" width="17" height="17" rx="3" fill="#2dd4bf" stroke="#0d312c" strokeWidth="1.7" />
        <path d="M3.5 9.2h17M3.5 14.8h17M9.2 3.5v17M14.8 3.5v17" stroke="#0d312c" strokeWidth="1.2" opacity="0.55" />
        <rect x="9.8" y="9.8" width="4.4" height="4.4" rx="0.8" fill="#fef08a" stroke="#362004" strokeWidth="1.2" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M7 15.5a3.5 3.5 0 1 1 0-7c2.4 0 3.7 2.2 5 3.5s2.6 3.5 5 3.5a3.5 3.5 0 1 0 0-7c-2.4 0-3.7 2.2-5 3.5s-2.6 3.5-5 3.5z"
        fill="none"
        stroke="#f87171"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <circle cx="12" cy="12" r="1.4" fill="#fef08a" />
    </svg>
  );
}

export function AccountCrestIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path
        d="M12 2.4l7.6 3.1v5.6c0 5.1-3.2 8.9-7.6 10.6-4.4-1.7-7.6-5.5-7.6-10.6V5.5L12 2.4z"
        fill="#3b2c15"
        stroke="#f2c155"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="9.4" r="2.7" fill="#fde68a" stroke="#2d1e04" strokeWidth="1" />
      <path
        d="M7.3 16.5c.8-2.4 2.5-3.6 4.7-3.6s3.9 1.2 4.7 3.6"
        fill="#f5cb6c"
        stroke="#2d1e04"
        strokeWidth="1"
        strokeLinecap="round"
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
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6.5 18h11a4 4 0 0 0 .8-7.9A5.5 5.5 0 0 0 7.7 8.4 3.8 3.8 0 0 0 6.5 18z" fill="currentColor" fillOpacity="0.16" />
      <path d="M9.4 13.2l1.9 1.9 3.7-3.9" stroke="#86efac" strokeWidth="2.1" />
    </svg>
  );
}

export function TrophyIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="sf-trophy-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff0a6" />
          <stop offset="55%" stopColor="#e8b23c" />
          <stop offset="100%" stopColor="#9a6412" />
        </linearGradient>
      </defs>
      <path
        d="M7 5H4.2a1 1 0 0 0-1 1.1c.2 2.9 1.6 4.7 4 5.2M17 5h2.8a1 1 0 0 1 1 1.1c-.2 2.9-1.6 4.7-4 5.2"
        stroke="#d99f2c"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M6.5 3.8h11v6.2a5.5 5.5 0 0 1-11 0V3.8z"
        fill="url(#sf-trophy-grad)"
        stroke="#2a1b05"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <rect x="10.4" y="15.2" width="3.2" height="3.2" fill="#c68e23" stroke="#2a1b05" strokeWidth="1.2" />
      <rect x="7.5" y="18.2" width="9" height="2.8" rx="1" fill="#7c5617" stroke="#2a1b05" strokeWidth="1.3" />
    </svg>
  );
}

export function InfinityIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path
        d="M18.178 8c5.096 0 5.096 8 0 8-5.095 0-7.133-8-12.739-8-4.585 0-4.585 8 0 8 5.606 0 7.644-8 12.74-8z"
        stroke="#23180c"
        strokeWidth="4.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M18.178 8c5.096 0 5.096 8 0 8-5.095 0-7.133-8-12.739-8-4.585 0-4.585 8 0 8 5.606 0 7.644-8 12.74-8z"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

