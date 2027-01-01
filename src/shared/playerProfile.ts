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

export const CAMPAIGN_WAVE_COUNT = 35;

export interface EndlessExtensionSummary {
  wave: number;
  enemiesDefeatedDelta: number;
  totalGoldEarnedDelta: number;
}

export interface EndlessStatsInfo {
  reachedEndless: boolean;
  bestEndlessWave: number;
  endlessWavesCleared: number;
  tierLabel: string | null;
}

export type AchievementCategory = 'endless' | 'campaign' | 'combat' | 'multiplayer';

export type CrestEmblemId = 'crest' | 'shield' | 'crown' | 'trophy' | 'flame' | 'infinity';

export interface CrestEmblemDef {
  id: CrestEmblemId;
  label: string;
}

export const CREST_EMBLEMS: readonly CrestEmblemDef[] = [
  { id: 'crest', label: 'Warden' },
  { id: 'shield', label: 'Bastion' },
  { id: 'crown', label: 'Royal' },
  { id: 'trophy', label: 'Victor' },
  { id: 'flame', label: 'Siege' },
  { id: 'infinity', label: 'Endless' },
] as const;

export interface PlayerAchievement {
  id: string;
  title: string;
  description: string;
  category: AchievementCategory;
  unlocked: boolean;
  progress: number;
  target: number;
  accent: string;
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

/**
 * Updates profile stats from Endless continuation waves WITHOUT double-counting
 * the campaign Victory game or previously saved kills/gold.
 */
export function mergeEndlessExtensionIntoProfile(
  profile: PlayerProfile,
  summary: EndlessExtensionSummary,
  nowMs = Date.now(),
): PlayerProfile {
  const safeBase = sanitizeProfileFields(profile);
  const nextBestWave = Math.max(
    safeBase.bestWave,
    clampInt(summary.wave, 0, STAT_LIMITS.bestWave),
  );
  const killDelta = Math.max(0, Math.trunc(summary.enemiesDefeatedDelta));
  const goldDelta = Math.max(0, Math.trunc(summary.totalGoldEarnedDelta));
  return {
    ...safeBase,
    bestWave: nextBestWave,
    totalKills: clampInt(safeBase.totalKills + killDelta, 0, STAT_LIMITS.totalKills),
    totalGoldEarned: clampInt(safeBase.totalGoldEarned + goldDelta, 0, STAT_LIMITS.totalGoldEarned),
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

export function computeEndlessStats(bestWave: number): EndlessStatsInfo {
  const safeBest = clampInt(bestWave, 0, STAT_LIMITS.bestWave);
  const reachedEndless = safeBest > CAMPAIGN_WAVE_COUNT;
  const endlessWavesCleared = reachedEndless ? safeBest - CAMPAIGN_WAVE_COUNT : 0;
  let tierLabel: string | null = null;
  if (safeBest >= 75) tierLabel = 'Eternal Myth';
  else if (safeBest >= 60) tierLabel = 'Endless Legend';
  else if (safeBest >= 45) tierLabel = 'Endless Veteran';
  else if (reachedEndless) tierLabel = 'Endless Explorer';
  return {
    reachedEndless,
    bestEndlessWave: reachedEndless ? safeBest : 0,
    endlessWavesCleared,
    tierLabel,
  };
}

export function computePlayerAchievements(stats: PlayerProfileStats): PlayerAchievement[] {
  const bestWave = clampInt(stats.bestWave, 0, STAT_LIMITS.bestWave);
  const endlessDepth = Math.max(0, bestWave - CAMPAIGN_WAVE_COUNT);

  return [
    // ── Endless (5) ──
    {
      id: 'act_three_breaker',
      title: 'Act III Breaker',
      description: 'Reach Wave 20 in Solo defense',
      category: 'endless',
      unlocked: bestWave >= 20,
      progress: Math.min(bestWave, 20),
      target: 20,
      accent: '#67e8f9',
    },
    {
      id: 'endless_explorer',
      title: 'Endless Explorer',
      description: 'Push past Wave 35 into Endless Mode',
      category: 'endless',
      unlocked: bestWave >= CAMPAIGN_WAVE_COUNT + 1,
      progress: Math.min(endlessDepth, 1),
      target: 1,
      accent: '#38bdf8',
    },
    {
      id: 'endless_veteran',
      title: 'Endless Veteran',
      description: 'Survive to Wave 45 (+10 Endless)',
      category: 'endless',
      unlocked: bestWave >= CAMPAIGN_WAVE_COUNT + 10,
      progress: Math.min(endlessDepth, 10),
      target: 10,
      accent: '#c084fc',
    },
    {
      id: 'endless_legend',
      title: 'Endless Legend',
      description: 'Survive to Wave 60 (+25 Endless)',
      category: 'endless',
      unlocked: bestWave >= CAMPAIGN_WAVE_COUNT + 25,
      progress: Math.min(endlessDepth, 25),
      target: 25,
      accent: '#fde047',
    },
    {
      id: 'eternal_myth',
      title: 'Eternal Myth',
      description: 'Survive to Wave 75 (+40 Endless)',
      category: 'endless',
      unlocked: bestWave >= CAMPAIGN_WAVE_COUNT + 40,
      progress: Math.min(endlessDepth, 40),
      target: 40,
      accent: '#f472b6',
    },

    // ── Campaign (5) ──
    {
      id: 'first_watch',
      title: 'First Watch',
      description: 'Complete your first Solo run',
      category: 'campaign',
      unlocked: stats.soloGames >= 1,
      progress: Math.min(stats.soloGames, 1),
      target: 1,
      accent: '#a3e635',
    },
    {
      id: 'keep_defender',
      title: 'Keep Defender',
      description: 'Complete your first Solo victory',
      category: 'campaign',
      unlocked: stats.soloWins >= 1,
      progress: Math.min(stats.soloWins, 1),
      target: 1,
      accent: '#4ade80',
    },
    {
      id: 'siegebreaker',
      title: 'Siegebreaker',
      description: 'Earn 3 Solo campaign victories',
      category: 'campaign',
      unlocked: stats.soloWins >= 3,
      progress: Math.min(stats.soloWins, 3),
      target: 3,
      accent: '#34d399',
    },
    {
      id: 'fortress_marshal',
      title: 'Fortress Marshal',
      description: 'Earn 10 Solo campaign victories',
      category: 'campaign',
      unlocked: stats.soloWins >= 10,
      progress: Math.min(stats.soloWins, 10),
      target: 10,
      accent: '#2dd4bf',
    },
    {
      id: 'grand_cartographer',
      title: 'Grand Cartographer',
      description: 'Conquer all 5 arena maps',
      category: 'campaign',
      unlocked: stats.mapCleared.length >= PLAYER_MAP_IDS.length,
      progress: Math.min(stats.mapCleared.length, PLAYER_MAP_IDS.length),
      target: PLAYER_MAP_IDS.length,
      accent: '#f59e0b',
    },

    // ── Combat & Economy (5) ──
    {
      id: 'vanguard_slayer',
      title: 'First Blood',
      description: 'Defeat 50 invading enemies',
      category: 'combat',
      unlocked: stats.totalKills >= 50,
      progress: Math.min(stats.totalKills, 50),
      target: 50,
      accent: '#fda4af',
    },
    {
      id: 'first_blood',
      title: 'Iron Bastion',
      description: 'Defeat 250 invading enemies',
      category: 'combat',
      unlocked: stats.totalKills >= 250,
      progress: Math.min(stats.totalKills, 250),
      target: 250,
      accent: '#fb7185',
    },
    {
      id: 'horde_slayer',
      title: 'Horde Slayer',
      description: 'Defeat 1,000 invading enemies',
      category: 'combat',
      unlocked: stats.totalKills >= 1_000,
      progress: Math.min(stats.totalKills, 1_000),
      target: 1_000,
      accent: '#f87171',
    },
    {
      id: 'vault_builder',
      title: 'Royal Treasurer',
      description: 'Earn 10,000 cumulative gold',
      category: 'combat',
      unlocked: stats.totalGoldEarned >= 10_000,
      progress: Math.min(stats.totalGoldEarned, 10_000),
      target: 10_000,
      accent: '#facc15',
    },
    {
      id: 'golden_citadel',
      title: 'Golden Citadel',
      description: 'Earn 50,000 cumulative gold',
      category: 'combat',
      unlocked: stats.totalGoldEarned >= 50_000,
      progress: Math.min(stats.totalGoldEarned, 50_000),
      target: 50_000,
      accent: '#fbbf24',
    },

    // ── Multiplayer (5) ──
    {
      id: 'rival_challenger',
      title: 'Rival Challenger',
      description: 'Finish a 1v1 Multiplayer match',
      category: 'multiplayer',
      unlocked: stats.mpMatches >= 1,
      progress: Math.min(stats.mpMatches, 1),
      target: 1,
      accent: '#60a5fa',
    },
    {
      id: 'first_triumph',
      title: 'First Triumph',
      description: 'Win your first 1v1 Multiplayer duel',
      category: 'multiplayer',
      unlocked: stats.mpWins >= 1,
      progress: Math.min(stats.mpWins, 1),
      target: 1,
      accent: '#38bdf8',
    },
    {
      id: 'battle_tested',
      title: 'Battle Tested',
      description: 'Finish 5 live 1v1 Multiplayer matches',
      category: 'multiplayer',
      unlocked: stats.mpMatches >= 5,
      progress: Math.min(stats.mpMatches, 5),
      target: 5,
      accent: '#93c5fd',
    },
    {
      id: 'arena_champion',
      title: 'Arena Champion',
      description: 'Win 3 live 1v1 Multiplayer duels',
      category: 'multiplayer',
      unlocked: stats.mpWins >= 3,
      progress: Math.min(stats.mpWins, 3),
      target: 3,
      accent: '#818cf8',
    },
    {
      id: 'realm_warlord',
      title: 'Realm Warlord',
      description: 'Win 10 live 1v1 Multiplayer duels',
      category: 'multiplayer',
      unlocked: stats.mpWins >= 10,
      progress: Math.min(stats.mpWins, 10),
      target: 10,
      accent: '#a78bfa',
    },
  ];
}

export function computeWinRatePct(wins: number, total: number): number | null {
  if (!Number.isFinite(total) || total <= 0) return null;
  return Math.min(100, Math.max(0, Math.round((wins / total) * 100)));
}

export function getNextClosestAchievement(
  achievements: PlayerAchievement[],
): PlayerAchievement | null {
  const locked = achievements.filter((a) => !a.unlocked);
  if (locked.length === 0) return null;
  return locked.reduce((best, item) => {
    const bestPct = best.progress / Math.max(1, best.target);
    const itemPct = item.progress / Math.max(1, item.target);
    return itemPct > bestPct ? item : best;
  });
}

export function getUnlockedCommanderTitles(stats: PlayerProfileStats): string[] {
  const rank = computeCommanderRank(stats);
  const unlockedAchTitles = computePlayerAchievements(stats)
    .filter((a) => a.unlocked)
    .map((a) => a.title);
  const seen = new Set<string>([rank.title]);
  const out = [rank.title];
  for (const t of unlockedAchTitles) {
    if (!seen.has(t)) {
      seen.add(t);
      out.push(t);
    }
  }
  return out;
}

export function formatShareableProfileCard(
  profile: PlayerProfile,
  displayTitle?: string | null,
): string {
  const rank = computeCommanderRank(profile);
  const endless = computeEndlessStats(profile.bestWave);
  const achievements = computePlayerAchievements(profile);
  const unlockedCount = achievements.filter((a) => a.unlocked).length;
  const title = displayTitle && displayTitle.trim().length > 0 ? displayTitle.trim() : rank.title;
  const wavePart = endless.reachedEndless
    ? `Wave ${profile.bestWave} (Endless +${endless.endlessWavesCleared})`
    : `Wave ${profile.bestWave}`;
  return [
    `Stackfort Commander: ${profile.displayName} (${title})`,
    `Best: ${wavePart} | Arenas: ${profile.mapCleared.length}/${PLAYER_MAP_IDS.length} | Achievements: ${unlockedCount}/${achievements.length}`,
    `Solo: ${profile.soloWins}W/${profile.soloGames}G | 1v1: ${profile.mpWins}W/${profile.mpMatches}M | Kills: ${profile.totalKills.toLocaleString()}`,
  ].join('\n');
}

export function computeCommanderRank(stats: PlayerProfileStats): CommanderRankInfo {
  const endlessDepth = Math.max(0, stats.bestWave - CAMPAIGN_WAVE_COUNT);
  const xp = Math.max(
    0,
    Math.trunc(
      stats.bestWave * 18 +
        endlessDepth * 22 +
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
