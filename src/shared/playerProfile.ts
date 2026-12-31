import { MapId } from './mpRules';

export const PROFILE_NAME_MAX_LEN = 28;
export const PLAYER_MAP_IDS: readonly MapId[] = [
  'valley',
  'twin_pillars',
  'canyon',
  'fortress_pass',
  'crossroads',
] as const;

export const STAT_LIMITS = {
  bestWave: 999,
  soloWins: 1_000_000,
  soloGames: 1_000_000,
  totalKills: 100_000_000,
  totalGoldEarned: 1_000_000_000,
  mpWins: 1_000_000,
  mpMatches: 1_000_000,
} as const;

export interface PlayerProfileStats {
  bestWave: number;
  soloWins: number;
  soloGames: number;
  totalKills: number;
  totalGoldEarned: number;
  mpWins: number;
  mpMatches: number;
  mapCleared: MapId[];
}

export interface PlayerProfile extends PlayerProfileStats {
  ownerId: string;
  displayName: string;
  preferredMapId: MapId;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface SoloMatchSummary {
  mapId: MapId;
  wave: number;
  enemiesDefeated: number;
  totalGoldEarned: number;
  isVictory: boolean;
}

export interface MpMatchSummary {
  won: boolean;
}

export interface CommanderRankInfo {
  tierIndex: number;
  title: string;
  xp: number;
  currentTierFloor: number;
  nextTierXp: number | null;
  progressPct: number;
  accent: string;
}

interface RankTierDef {
  title: string;
  minXp: number;
  accent: string;
}

const RANK_TIERS: readonly RankTierDef[] = [
  { title: 'Recruit', minXp: 0, accent: '#a8a29e' },
  { title: 'Watchman', minXp: 150, accent: '#60a5fa' },
  { title: 'Bastion Captain', minXp: 450, accent: '#34d399' },
  { title: 'Siege Marshal', minXp: 950, accent: '#f59e0b' },
  { title: 'Citadel Warden', minXp: 1700, accent: '#fb7185' },
  { title: 'Grand Sovereign', minXp: 2800, accent: '#fde047' },
] as const;

function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.trunc(value)));
}

export function isValidPlayerMapId(value: unknown): value is MapId {
  return typeof value === 'string' && (PLAYER_MAP_IDS as readonly string[]).includes(value);
}

export function sanitizeProfileName(raw: string, fallback = 'Commander'): string {
  const cleaned = raw.replace(/\s+/g, ' ').trim().slice(0, PROFILE_NAME_MAX_LEN);
  if (cleaned.length >= 1) return cleaned;
  const safeFallback = fallback.replace(/\s+/g, ' ').trim().slice(0, PROFILE_NAME_MAX_LEN);
  return safeFallback.length >= 1 ? safeFallback : 'Commander';
}

export function sanitizeMapCleared(raw: unknown): MapId[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<MapId>();
  for (const item of raw) {
    if (isValidPlayerMapId(item)) {
      seen.add(item);
    }
    if (seen.size >= PLAYER_MAP_IDS.length) break;
  }
  return PLAYER_MAP_IDS.filter((id) => seen.has(id));
}

export function createDefaultPlayerProfile(
  ownerId: string,
  rawDisplayName: string,
  localBestWave = 0,
  preferredMapId: MapId = 'valley',
  nowMs = Date.now(),
): PlayerProfile {
  return {
    ownerId,
    displayName: sanitizeProfileName(rawDisplayName, 'Commander'),
    preferredMapId: isValidPlayerMapId(preferredMapId) ? preferredMapId : 'valley',
    bestWave: clampInt(localBestWave, 0, STAT_LIMITS.bestWave),
    soloWins: 0,
    soloGames: 0,
    totalKills: 0,
    totalGoldEarned: 0,
    mpWins: 0,
    mpMatches: 0,
    mapCleared: [],
    createdAtMs: nowMs,
    updatedAtMs: nowMs,
  };
}

export function sanitizeProfileFields(profile: PlayerProfile): PlayerProfile {
  const soloGames = clampInt(profile.soloGames, 0, STAT_LIMITS.soloGames);
  const soloWins = clampInt(profile.soloWins, 0, Math.min(soloGames, STAT_LIMITS.soloWins));
  const mpMatches = clampInt(profile.mpMatches, 0, STAT_LIMITS.mpMatches);
  const mpWins = clampInt(profile.mpWins, 0, Math.min(mpMatches, STAT_LIMITS.mpWins));
  return {
    ...profile,
    displayName: sanitizeProfileName(profile.displayName, 'Commander'),
    preferredMapId: isValidPlayerMapId(profile.preferredMapId) ? profile.preferredMapId : 'valley',
    bestWave: clampInt(profile.bestWave, 0, STAT_LIMITS.bestWave),
    soloWins,
    soloGames,
    totalKills: clampInt(profile.totalKills, 0, STAT_LIMITS.totalKills),
    totalGoldEarned: clampInt(profile.totalGoldEarned, 0, STAT_LIMITS.totalGoldEarned),
    mpWins,
    mpMatches,
    mapCleared: sanitizeMapCleared(profile.mapCleared),
  };
}

export function mergeLocalBestWaveIntoProfile(
  profile: PlayerProfile,
  localBestWave: number,
): { merged: PlayerProfile; changed: boolean } {
  const clampedLocal = clampInt(localBestWave, 0, STAT_LIMITS.bestWave);
  const nextBest = Math.max(profile.bestWave, clampedLocal);
  const changed = nextBest !== profile.bestWave;
  return {
    merged: changed ? { ...profile, bestWave: nextBest } : profile,
    changed,
  };
}

export function mergeSoloMatchIntoProfile(
  profile: PlayerProfile,
  summary: SoloMatchSummary,
  nowMs = Date.now(),
): PlayerProfile {
  const safeBase = sanitizeProfileFields(profile);
  const soloGames = clampInt(safeBase.soloGames + 1, 0, STAT_LIMITS.soloGames);
  const soloWins = clampInt(
    safeBase.soloWins + (summary.isVictory ? 1 : 0),
    0,
    Math.min(soloGames, STAT_LIMITS.soloWins),
  );
  const nextCleared =
    summary.isVictory && isValidPlayerMapId(summary.mapId)
      ? sanitizeMapCleared([...safeBase.mapCleared, summary.mapId])
      : safeBase.mapCleared;

  return {
    ...safeBase,
    bestWave: Math.max(safeBase.bestWave, clampInt(summary.wave, 0, STAT_LIMITS.bestWave)),
    soloWins,
    soloGames,
    totalKills: clampInt(
      safeBase.totalKills + Math.max(0, Math.trunc(summary.enemiesDefeated)),
      0,
      STAT_LIMITS.totalKills,
    ),
    totalGoldEarned: clampInt(
      safeBase.totalGoldEarned + Math.max(0, Math.trunc(summary.totalGoldEarned)),
      0,
      STAT_LIMITS.totalGoldEarned,
    ),
    mapCleared: nextCleared,
    updatedAtMs: nowMs,
  };
}

export function mergeMpMatchIntoProfile(
  profile: PlayerProfile,
  summary: MpMatchSummary,
  nowMs = Date.now(),
): PlayerProfile {
  const safeBase = sanitizeProfileFields(profile);
  const mpMatches = clampInt(safeBase.mpMatches + 1, 0, STAT_LIMITS.mpMatches);
  const mpWins = clampInt(
    safeBase.mpWins + (summary.won ? 1 : 0),
    0,
    Math.min(mpMatches, STAT_LIMITS.mpWins),
  );
  return {
    ...safeBase,
    mpWins,
    mpMatches,
    updatedAtMs: nowMs,
  };
}

export function computeCommanderRank(stats: PlayerProfileStats): CommanderRankInfo {
  const xp = Math.max(
    0,
    Math.trunc(
      stats.bestWave * 18 +
        stats.soloWins * 140 +
        stats.soloGames * 25 +
        stats.mpWins * 110 +
        stats.mpMatches * 35 +
        stats.mapCleared.length * 160 +
        Math.floor(stats.totalKills / 10) * 5,
    ),
  );

  let tierIndex = 0;
  for (let i = 0; i < RANK_TIERS.length; i++) {
    if (xp >= RANK_TIERS[i].minXp) tierIndex = i;
  }

  const tier = RANK_TIERS[tierIndex];
  const nextTier = RANK_TIERS[tierIndex + 1] ?? null;
  if (!nextTier) {
    return {
      tierIndex,
      title: tier.title,
      xp,
      currentTierFloor: tier.minXp,
      nextTierXp: null,
      progressPct: 100,
      accent: tier.accent,
    };
  }

  const span = Math.max(1, nextTier.minXp - tier.minXp);
  const progressPct = Math.min(100, Math.max(0, Math.round(((xp - tier.minXp) / span) * 100)));

  return {
    tierIndex,
    title: tier.title,
    xp,
    currentTierFloor: tier.minXp,
    nextTierXp: nextTier.minXp,
    progressPct,
    accent: tier.accent,
  };
}
