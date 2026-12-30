export type FeatureWishId =
  | 'new_towers'
  | 'new_maps'
  | 'hero_units'
  | 'new_enemies'
  | 'coop_mode'
  | 'ranked_lb'
  | 'map_editor'
  | 'endless_mode';

export type FavoriteModeId = 'solo' | 'defender' | 'attacker' | 'spectator';

export type NextMapVibeId = 'desert' | 'tundra' | 'volcano' | 'swamp';

export type SurveyVisibility = 'public' | 'private';

export const SURVEY_MAX_WISHES = 3;
export const SURVEY_NAME_MAX_LEN = 28;
export const SURVEY_SUGGESTION_MAX_LEN = 400;
export const SURVEY_ADMIN_EMAIL = 'nouraei.muhammad@gmail.com';

export interface FeatureWishDef {
  id: FeatureWishId;
  label: string;
  tagline: string;
  accent: string;
}

export const FEATURE_WISHES: readonly FeatureWishDef[] = [
  {
    id: 'new_towers',
    label: 'New Towers',
    tagline: 'Lightning Spire, Poison Cauldron & Tesla Coil',
    accent: '#60a5fa',
  },
  {
    id: 'new_maps',
    label: 'More Maps',
    tagline: 'Desert Oasis, Frost Peak & Volcano Keep',
    accent: '#4ade80',
  },
  {
    id: 'hero_units',
    label: 'Playable Heroes',
    tagline: 'Command a roaming knight or siege champion',
    accent: '#facc15',
  },
  {
    id: 'new_enemies',
    label: 'Bosses & Units',
    tagline: 'Flying Wyverns, Sappers & Shield Bearers',
    accent: '#fb923c',
  },
  {
    id: 'coop_mode',
    label: '2v2 & Co-op',
    tagline: 'Team up to defend or lay siege together',
    accent: '#a78bfa',
  },
  {
    id: 'ranked_lb',
    label: 'Ranked & Skins',
    tagline: 'Seasons, Elo ladder & gilded fortress themes',
    accent: '#f472b6',
  },
  {
    id: 'map_editor',
    label: 'Map Builder',
    tagline: 'Design, test & share custom maze arenas',
    accent: '#2dd4bf',
  },
  {
    id: 'endless_mode',
    label: 'Endless & Mods',
    tagline: 'Infinite waves, mutators & daily challenges',
    accent: '#f87171',
  },
] as const;

export const FEATURE_WISH_IDS: readonly FeatureWishId[] = FEATURE_WISHES.map((w) => w.id);

export const FAVORITE_MODES: readonly { id: FavoriteModeId; label: string }[] = [
  { id: 'solo', label: 'Solo Waves' },
  { id: 'defender', label: '1v1 Defender' },
  { id: 'attacker', label: '1v1 Attacker' },
  { id: 'spectator', label: 'Spectating' },
] as const;

export const NEXT_MAP_VIBES: readonly { id: NextMapVibeId; label: string; swatch: string }[] = [
  { id: 'desert', label: 'Desert Dunes', swatch: '#d99b43' },
  { id: 'tundra', label: 'Frozen Tundra', swatch: '#7dd3fc' },
  { id: 'volcano', label: 'Volcanic Caldera', swatch: '#ef4444' },
  { id: 'swamp', label: 'Swamp Bayou', swatch: '#4d7c0f' },
] as const;

export const FUN_RATING_CAPTIONS: Record<number, string> = {
  1: 'Needs Work',
  2: 'Good Start',
  3: 'Fun!',
  4: 'Awesome!',
  5: 'Masterpiece!',
};

export interface SurveyResponseRecord {
  id: string;
  authorId: string;
  displayName: string;
  featureVotes: FeatureWishId[];
  favoriteMode: FavoriteModeId;
  nextMapVibe: NextMapVibeId;
  funRating: number;
  suggestion: string;
  visibility: SurveyVisibility;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface SurveyDraft {
  displayName: string;
  featureVotes: FeatureWishId[];
  favoriteMode: FavoriteModeId;
  nextMapVibe: NextMapVibeId;
  funRating: number;
  suggestion: string;
  visibility: SurveyVisibility;
}

export interface SurveyAggregate {
  totalResponses: number;
  avgRating: number;
  wishCounts: Record<FeatureWishId, number>;
  topWishes: Array<{ def: FeatureWishDef; count: number; pct: number }>;
  vibeCounts: Record<NextMapVibeId, number>;
  modeCounts: Record<FavoriteModeId, number>;
}

export function sanitizeSurveyDraft(draft: SurveyDraft): {
  valid: boolean;
  error: string | null;
  cleaned: SurveyDraft;
} {
  const uniqueWishes = Array.from(
    new Set(draft.featureVotes.filter((w): w is FeatureWishId => FEATURE_WISH_IDS.includes(w))),
  ).slice(0, SURVEY_MAX_WISHES);

  const cleanedName = draft.displayName.trim().slice(0, SURVEY_NAME_MAX_LEN) || 'Commander';
  const cleanedSuggestion = draft.suggestion.trim().slice(0, SURVEY_SUGGESTION_MAX_LEN);
  const clampedRating = Math.max(1, Math.min(5, Math.round(draft.funRating)));

  const validMode = FAVORITE_MODES.some((m) => m.id === draft.favoriteMode)
    ? draft.favoriteMode
    : 'solo';
  const validVibe = NEXT_MAP_VIBES.some((v) => v.id === draft.nextMapVibe)
    ? draft.nextMapVibe
    : 'desert';
  const validVisibility: SurveyVisibility =
    draft.visibility === 'private' ? 'private' : 'public';

  if (uniqueWishes.length < 1) {
    return {
      valid: false,
      error: 'Pick at least 1 feature you would love to see added.',
      cleaned: {
        displayName: cleanedName,
        featureVotes: uniqueWishes,
        favoriteMode: validMode,
        nextMapVibe: validVibe,
        funRating: clampedRating,
        suggestion: cleanedSuggestion,
        visibility: validVisibility,
      },
    };
  }

  return {
    valid: true,
    error: null,
    cleaned: {
      displayName: cleanedName,
      featureVotes: uniqueWishes,
      favoriteMode: validMode,
      nextMapVibe: validVibe,
      funRating: clampedRating,
      suggestion: cleanedSuggestion,
      visibility: validVisibility,
    },
  };
}

export function aggregateSurveyResponses(
  responses: readonly SurveyResponseRecord[],
): SurveyAggregate {
  const wishCounts: Record<FeatureWishId, number> = {
    new_towers: 0,
    new_maps: 0,
    hero_units: 0,
    new_enemies: 0,
    coop_mode: 0,
    ranked_lb: 0,
    map_editor: 0,
    endless_mode: 0,
  };
  const vibeCounts: Record<NextMapVibeId, number> = {
    desert: 0,
    tundra: 0,
    volcano: 0,
    swamp: 0,
  };
  const modeCounts: Record<FavoriteModeId, number> = {
    solo: 0,
    defender: 0,
    attacker: 0,
    spectator: 0,
  };

  let ratingSum = 0;
  for (const r of responses) {
    ratingSum += r.funRating;
    if (vibeCounts[r.nextMapVibe] !== undefined) vibeCounts[r.nextMapVibe] += 1;
    if (modeCounts[r.favoriteMode] !== undefined) modeCounts[r.favoriteMode] += 1;
    for (const w of r.featureVotes) {
      if (wishCounts[w] !== undefined) wishCounts[w] += 1;
    }
  }

  const totalResponses = responses.length;
  const topWishes = FEATURE_WISHES.map((def) => ({
    def,
    count: wishCounts[def.id],
    pct: totalResponses > 0 ? Math.round((wishCounts[def.id] / totalResponses) * 100) : 0,
  })).sort((a, b) => b.count - a.count || a.def.label.localeCompare(b.def.label));

  return {
    totalResponses,
    avgRating: totalResponses > 0 ? Math.round((ratingSum / totalResponses) * 10) / 10 : 0,
    wishCounts,
    topWishes,
    vibeCounts,
    modeCounts,
  };
}
