import { CREST_EMBLEMS, type CrestEmblemId } from '../shared/playerProfile';

export interface AccountLocalPrefs {
  emblemId: CrestEmblemId;
  equippedTitle: string | null; // null = use current rank title
  seenAchievementIds: string[] | null; // null = uninitialized (seed silently on first load)
  defaultAutoWave: boolean;
  defaultMuted: boolean;
}

const DEFAULT_PREFS: AccountLocalPrefs = {
  emblemId: 'crest',
  equippedTitle: null,
  seenAchievementIds: null,
  defaultAutoWave: false,
  defaultMuted: false,
};

const VALID_EMBLEMS = new Set<string>(CREST_EMBLEMS.map((e) => e.id));

function prefsKey(uid: string): string {
  return `stackfort_acct_prefs_v1_${uid}`;
}

export function loadAccountPrefs(uid: string): AccountLocalPrefs {
  try {
    const raw = window.localStorage.getItem(prefsKey(uid));
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw) as Partial<AccountLocalPrefs>;
    const emblemId: CrestEmblemId =
      typeof parsed.emblemId === 'string' && VALID_EMBLEMS.has(parsed.emblemId)
        ? (parsed.emblemId as CrestEmblemId)
        : 'crest';
    const equippedTitle =
      typeof parsed.equippedTitle === 'string' && parsed.equippedTitle.trim().length > 0
        ? parsed.equippedTitle.trim().slice(0, 32)
        : null;
    const seenAchievementIds = Array.isArray(parsed.seenAchievementIds)
      ? parsed.seenAchievementIds.filter((id): id is string => typeof id === 'string')
      : null;
    return {
      emblemId,
      equippedTitle,
      seenAchievementIds,
      defaultAutoWave: Boolean(parsed.defaultAutoWave),
      defaultMuted: Boolean(parsed.defaultMuted),
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function saveAccountPrefs(uid: string, prefs: AccountLocalPrefs): void {
  try {
    window.localStorage.setItem(prefsKey(uid), JSON.stringify(prefs));
  } catch {
    // ignore storage failures in private iframes
  }
}

/**
 * Tracks which achievement IDs have already been celebrated for a user.
 * On first load (seenAchievementIds === null), seeds existing unlocks silently
 * so returning players aren't spammed with old popups.
 */
export function detectNewUnlockedIds(
  prefs: AccountLocalPrefs,
  currentUnlockedIds: string[],
): { newIds: string[]; nextPrefs: AccountLocalPrefs; changed: boolean } {
  if (prefs.seenAchievementIds === null) {
    return {
      newIds: [],
      nextPrefs: { ...prefs, seenAchievementIds: [...currentUnlockedIds] },
      changed: true,
    };
  }

  const seenSet = new Set(prefs.seenAchievementIds);
  const newIds = currentUnlockedIds.filter((id) => !seenSet.has(id));
  if (newIds.length === 0) {
    return { newIds: [], nextPrefs: prefs, changed: false };
  }

  for (const id of newIds) seenSet.add(id);
  return {
    newIds,
    nextPrefs: { ...prefs, seenAchievementIds: [...seenSet] },
    changed: true,
  };
}
