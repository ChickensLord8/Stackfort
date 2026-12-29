import { TowerType } from '../types';

export function HeartIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M12 21s-7.5-4.7-9.6-9.1C.8 8.5 2.7 4.5 6.8 4.5c2.1 0 3.7 1.1 5.2 2.9 1.5-1.8 3.1-2.9 5.2-2.9 4.1 0 6 4 4.4 7.4C19.5 16.3 12 21 12 21z"
        fill="#df4b42"
        stroke="#221412"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M6.8 7.6c-1.4 0-2.3 1-2.3 2.4" fill="none" stroke="#ffaca6" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function CoinIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="9" fill="#eab94c" stroke="#3b2607" strokeWidth="2" />
      <circle cx="12" cy="12" r="6" fill="#d49622" stroke="#f8de88" strokeWidth="1.2" />
      <path d="M12 8.2v7.6M10 10.2h3.5a1.5 1.5 0 0 1 0 3H10.5a1.5 1.5 0 0 0 0 3H14" fill="none" stroke="#fff4c4" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function WaveHornIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M4 13.5l12.5-6v9L4 13.5z"
        fill="#d9a148"
        stroke="#2b1e0a"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M16.5 7.5c2 0 3.5 2 3.5 4.5s-1.5 4.5-3.5 4.5" fill="none" stroke="#f5dca0" strokeWidth="2" strokeLinecap="round" />
      <rect x="3" y="12.2" width="3" height="2.6" rx="1" fill="#705121" stroke="#2b1e0a" strokeWidth="1.2" />
    </svg>
  );
}

export function RouteIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M4 18h5a3 3 0 0 0 0-6H8a3 3 0 0 1 0-6h10" fill="none" stroke="#f9e39e" strokeWidth="2.4" strokeLinecap="round" strokeDasharray="3.5 3.5" />
      <circle cx="4" cy="18" r="2.2" fill="#f97316" />
      <circle cx="19" cy="6" r="2.5" fill="#60a5fa" />
    </svg>
  );
}

export function TowerIcon({ type, className = 'w-9 h-9' }: { type: TowerType; className?: string }) {
  if (type === TowerType.Archer) {
    return (
      <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
        {/* Stacked stone & wood tower silhouette */}
        <rect x="8" y="23" width="20" height="8" rx="2" fill="#6e685d" stroke="#1e1914" strokeWidth="1.8" />
        <rect x="10" y="14" width="16" height="11" rx="1.5" fill="#9c6639" stroke="#1e1914" strokeWidth="1.8" />
        <rect x="7" y="11" width="22" height="5" rx="1.5" fill="#b8503b" stroke="#1e1914" strokeWidth="1.8" />
        {/* Crossbow turret */}
        <path d="M9 9.5c4-3.5 14-3.5 18 0" fill="none" stroke="#e6b85c" strokeWidth="2.6" strokeLinecap="round" />
        <line x1="18" y1="5" x2="18" y2="14" stroke="#f8eed4" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }
  if (type === TowerType.Mortar) {
    return (
      <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
        <rect x="6" y="21" width="24" height="10" rx="3" fill="#5e5a54" stroke="#1a1816" strokeWidth="1.8" />
        <rect x="8" y="15" width="20" height="7" rx="2" fill="#c77d46" stroke="#1a1816" strokeWidth="1.8" />
        {/* Angled stubby brass-rimmed cannon */}
        <path d="M13 18l8-11 7 5-8 11z" fill="#3a3d42" stroke="#141517" strokeWidth="1.8" strokeLinejoin="round" />
        <circle cx="24" cy="9" r="3" fill="#18191c" stroke="#e6a84c" strokeWidth="1.6" />
        <circle cx="27" cy="6" r="1.8" fill="#fb923c" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
      <rect x="9" y="23" width="18" height="8" rx="2" fill="#5d6f7e" stroke="#182026" strokeWidth="1.8" />
      <rect x="11" y="15" width="14" height="9" rx="1.5" fill="#738594" stroke="#182026" strokeWidth="1.8" />
      {/* Floating sapphire crystal */}
      <polygon points="18,3 25,12 18,21 11,12" fill="#5ec4e8" stroke="#163042" strokeWidth="1.8" strokeLinejoin="round" />
      <polygon points="18,5 22,12 18,16 14,12" fill="#d8f6ff" />
    </svg>
  );
}

export function PlayIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M7 5v14l11-7z" />
    </svg>
  );
}

export function PauseIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <rect x="6" y="5" width="4.5" height="14" rx="1" />
      <rect x="13.5" y="5" width="4.5" height="14" rx="1" />
    </svg>
  );
}

export function SoundIcon({ muted, className = 'w-4 h-4' }: { muted: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M11 5L6 9H3v6h3l5 4V5z" fill="currentColor" />
      {muted ? (
        <>
          <line x1="16" y1="9" x2="21" y2="15" />
          <line x1="21" y1="9" x2="16" y2="15" />
        </>
      ) : (
        <>
          <path d="M15.5 8.5a5 5 0 0 1 0 7" />
          <path d="M18.8 5.5a9.5 9.5 0 0 1 0 13" />
        </>
      )}
    </svg>
  );
}

export function RestartIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
      <path d="M3 3v5h5" />
    </svg>
  );
}

export function UpgradeIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 19V6" />
      <path d="M6 12l6-6 6 6" />
    </svg>
  );
}

export function SellIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="8" />
      <path d="M12 8v8M9.5 10.5h4a1.5 1.5 0 0 1 0 3h-3a1.5 1.5 0 0 0 0 3H15" />
    </svg>
  );
}
