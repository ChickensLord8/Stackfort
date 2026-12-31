import type { User } from 'firebase/auth';
import { useEffect, useMemo, useState } from 'react';
import {
  deletePlayerProfile,
  signInWithGoogle,
  signOutAccount,
  updatePlayerProfilePreferences,
} from '../core/firebase';
import { ARENA_MAP_ORDER, ARENA_MAPS, MapId } from '../shared/mpRules';
import {
  computeCommanderRank,
  computeEndlessStats,
  computePlayerAchievements,
  PROFILE_NAME_MAX_LEN,
  sanitizeProfileName,
  type PlayerProfile,
} from '../shared/playerProfile';
import {
  AccountCrestIcon,
  CheckReadyIcon,
  CloseIcon,
  CloudCheckIcon,
  CrownIcon,
  GoogleMarkIcon,
  InfinityIcon,
  TrashIcon,
  TrophyIcon,
} from './Icons';

interface AccountModalProps {
  open: boolean;
  user: User | null;
  profile: PlayerProfile | null;
  loadingProfile: boolean;
  syncStatus: 'idle' | 'saving' | 'saved' | 'error';
  localBestWave: number;
  onClose: () => void;
  onProfileUpdated: (next: PlayerProfile) => void;
  onProfileDeleted: () => void;
  onApplyPreferredMap: (mapId: MapId) => void;
}

function formatFriendlyAccountError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('Quota exceeded')) {
    return 'Cloud saving hit today’s free limit — it resets at midnight Pacific. Local progress is still safe!';
  }
  if (msg.includes('popup-closed-by-user') || msg.includes('cancelled-popup-request')) {
    return 'Sign-in cancelled — tap Continue with Google whenever you’re ready.';
  }
  if (msg.includes('popup-blocked')) {
    return 'Your browser blocked the Google sign-in window. Please allow pop-ups and try again.';
  }
  if (msg.includes('Missing or insufficient permissions')) {
    return 'Could not verify your account permissions. Please sign out and sign back in.';
  }
  if (msg.startsWith('{')) {
    try {
      const parsed = JSON.parse(msg) as { error?: string };
      if (parsed.error) return parsed.error;
    } catch {
      // fall through
    }
  }
  return msg || 'Something went wrong. Please try again.';
}

function formatCompactGold(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 10_000) return `${(value / 1_000).toFixed(1)}K`;
  return value.toLocaleString();
}

export function AccountModal({
  open,
  user,
  profile,
  loadingProfile,
  syncStatus,
  localBestWave,
  onClose,
  onProfileUpdated,
  onProfileDeleted,
  onApplyPreferredMap,
}: AccountModalProps) {
  const [nameInput, setNameInput] = useState('');
  const [mapInput, setMapInput] = useState<MapId>('valley');
  const [signingIn, setSigningIn] = useState(false);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    setConfirmDelete(false);
    setSavedToast(false);
    if (profile) {
      setNameInput(profile.displayName);
      setMapInput(profile.preferredMapId);
    }
  }, [open, profile]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const rank = useMemo(
    () => (profile ? computeCommanderRank(profile) : null),
    [profile],
  );
  const endlessStats = useMemo(
    () => (profile ? computeEndlessStats(profile.bestWave) : null),
    [profile],
  );
  const achievements = useMemo(
    () => (profile ? computePlayerAchievements(profile) : []),
    [profile],
  );
  const unlockedCount = useMemo(
    () => achievements.filter((a) => a.unlocked).length,
    [achievements],
  );

  if (!open) return null;

  const isDirty = Boolean(
    profile &&
      (sanitizeProfileName(nameInput, profile.displayName) !== profile.displayName ||
        mapInput !== profile.preferredMapId),
  );

  const handleSignIn = async () => {
    setSigningIn(true);
    setErrorMsg(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setErrorMsg(formatFriendlyAccountError(err));
    } finally {
      setSigningIn(false);
    }
  };

  const handleSavePrefs = async () => {
    if (!user || !profile) return;
    const cleanedName = sanitizeProfileName(nameInput, profile.displayName);
    setSavingPrefs(true);
    setErrorMsg(null);
    try {
      const saved = await updatePlayerProfilePreferences(user.uid, cleanedName, mapInput);
      const next: PlayerProfile = {
        ...profile,
        displayName: saved.displayName,
        preferredMapId: saved.preferredMapId,
        updatedAtMs: Date.now(),
      };
      onProfileUpdated(next);
      onApplyPreferredMap(saved.preferredMapId);
      setNameInput(saved.displayName);
      setSavedToast(true);
      window.setTimeout(() => setSavedToast(false), 1800);
    } catch (err) {
      setErrorMsg(formatFriendlyAccountError(err));
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleSignOut = async () => {
    setErrorMsg(null);
    try {
      await signOutAccount();
      setConfirmDelete(false);
    } catch (err) {
      setErrorMsg(formatFriendlyAccountError(err));
    }
  };

  const handleDeleteCloudData = async () => {
    if (!user) return;
    setDeleting(true);
    setErrorMsg(null);
    try {
      await deletePlayerProfile(user.uid);
      onProfileDeleted();
      await signOutAccount();
      setConfirmDelete(false);
      onClose();
    } catch (err) {
      setErrorMsg(formatFriendlyAccountError(err));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className="safe-hud fixed inset-0 z-40 flex items-center justify-center overflow-y-auto bg-[#0a120e]/76 p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sf-account-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="panel-wood relative my-auto flex max-h-[92vh] w-full max-w-[520px] flex-col overflow-hidden rounded-[14px] animate-modal-in">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b divider-brass bg-[#1b150f]/72 px-5 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#e6b85c]/45 bg-[#291f13]">
              <AccountCrestIcon className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <h2
                id="sf-account-title"
                className="font-display text-2xl sm:text-3xl font-extrabold leading-none tracking-wide text-[#f8ecd0]"
              >
                Commander Account
              </h2>
              <p className="mt-1 text-xs sm:text-sm font-medium text-[#cbbfa6]">
                {user
                  ? 'Progress saves automatically after every match'
                  : 'Sign in with Google to save progress across devices'}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close account modal"
            onClick={onClose}
            className="btn-ghost cursor-pointer flex h-9 w-9 shrink-0 items-center justify-center text-[#dfd2b6]"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5">
          {errorMsg && (
            <div
              role="alert"
              className="mb-3.5 rounded-lg border border-[#ef4444]/65 bg-[#4a1c19]/90 px-3.5 py-2.5 text-xs font-semibold text-[#fee2e2]"
            >
              {errorMsg}
            </div>
          )}

          {!user ? (
            <div className="flex flex-col items-center text-center py-2">
              <CrownIcon className="mb-3 h-11 w-11" />
              <h3 className="font-display text-3xl font-extrabold tracking-wide text-[#f8ecd0]">
                Keep Every Victory
              </h3>
              <p className="mt-1.5 max-w-sm text-sm text-[#cbbfa6]">
                Link Google to track your wave records, earn ranks, and sync your callsign automatically.
              </p>

              <div className="mt-6 grid w-full grid-cols-1 gap-4 border-y divider-brass py-4 text-left sm:grid-cols-3">
                <div>
                  <div className="font-display text-base font-bold text-[#f8ecd0]">Match Records</div>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#b8aa90]">
                    Best wave, Solo wins, and 1v1 results synced.
                  </p>
                </div>
                <div>
                  <div className="font-display text-base font-bold text-[#f8ecd0]">Achievements</div>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#b8aa90]">
                    Earn Endless badges and crowns for all 5 arenas.
                  </p>
                </div>
                <div>
                  <div className="font-display text-base font-bold text-[#f8ecd0]">Saved Profile</div>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#b8aa90]">
                    Your callsign and favorite map stay ready.
                  </p>
                </div>
              </div>

              {localBestWave > 0 && (
                <p className="mt-4 text-xs font-semibold text-[#fde68a]">
                  Your local best (Wave {localBestWave}) merges right into your account.
                </p>
              )}

              <button
                type="button"
                data-google-signin="true"
                disabled={signingIn}
                onClick={() => void handleSignIn()}
                className="btn-brass mt-5 cursor-pointer flex min-h-[50px] w-full max-w-[300px] items-center justify-center gap-2.5 rounded-[10px] px-6 py-2.5 font-display text-xl font-extrabold tracking-wide uppercase disabled:opacity-60"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white shadow-sm">
                  <GoogleMarkIcon className="h-4 w-4" />
                </span>
                <span>{signingIn ? 'Opening Google…' : 'Continue with Google'}</span>
              </button>

              <p className="mt-3.5 max-w-sm text-[11px] text-[#a99b82] text-balance">
                Only your chosen nickname and game stats are saved — never your email or photo.
              </p>
            </div>
          ) : loadingProfile && !profile ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="mb-3 h-8 w-8 animate-spin rounded-full border-2 border-[#f2c155] border-t-transparent" />
              <p className="text-sm font-medium text-[#e6d7b8]">Syncing your Commander Profile…</p>
            </div>
          ) : profile && rank ? (
            <div className="flex flex-col gap-4">
              {/* Rank & XP Card */}
              <div
                className="rounded-xl border bg-[#1b150f] p-4"
                style={{ borderColor: `${rank.accent}66` }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className="font-display text-2xl font-extrabold tracking-wide leading-none"
                        style={{ color: rank.accent }}
                      >
                        {rank.title}
                      </span>
                    </div>
                    <div className="mt-1 text-xs font-semibold tabular-nums text-[#cbbfa6]">
                      {rank.xp.toLocaleString()} XP
                      {rank.nextTierXp !== null
                        ? ` · ${Math.max(0, rank.nextTierXp - rank.xp).toLocaleString()} XP to next rank`
                        : ' · Max Rank'}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#cbd5e1] shrink-0">
                    <CloudCheckIcon className="h-4 w-4 shrink-0" />
                    <span>
                      {syncStatus === 'saving'
                        ? 'Saving…'
                        : syncStatus === 'error'
                          ? 'Sync retry queued'
                          : 'Cloud Synced'}
                    </span>
                  </div>
                </div>
                <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[#0e0b08]">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${rank.progressPct}%`,
                      backgroundColor: rank.accent,
                    }}
                  />
                </div>
              </div>

              {/* Editable Profile Form */}
              <div className="rounded-xl border border-[#a68656]/30 bg-[#1b150f] p-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
                  <div>
                    <label
                      htmlFor="sf-account-name"
                      className="mb-1 block text-xs font-bold text-[#e6d7b8]"
                    >
                      Commander Name
                    </label>
                    <input
                      id="sf-account-name"
                      type="text"
                      maxLength={PROFILE_NAME_MAX_LEN}
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      placeholder="Commander"
                      className="min-h-[42px] w-full rounded-lg border border-[#a68656]/45 bg-[#120e0a] px-3 py-2 text-sm font-semibold text-[#f8ecd0] placeholder-[#786b58] focus:border-[#fde047] focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    data-save-profile="true"
                    disabled={savingPrefs || !isDirty}
                    onClick={() => void handleSavePrefs()}
                    className="btn-brass cursor-pointer flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg px-4 py-2 font-display text-base font-extrabold tracking-wide uppercase disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap"
                  >
                    {savedToast ? (
                      <>
                        <CheckReadyIcon className="h-4 w-4 shrink-0" />
                        <span>Saved</span>
                      </>
                    ) : (
                      <span>{savingPrefs ? 'Saving…' : 'Save'}</span>
                    )}
                  </button>
                </div>

                <div className="mt-3.5">
                  <div className="mb-1.5 text-xs font-bold text-[#e6d7b8]">Favorite Arena Map</div>
                  <div className="segmented-track flex flex-wrap items-center gap-0.5 sm:grid sm:grid-cols-5">
                    {ARENA_MAP_ORDER.map((id) => {
                      const active = mapInput === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setMapInput(id)}
                          className={`segmented-tab cursor-pointer flex-1 min-w-[78px] sm:min-w-0 min-h-[34px] px-1.5 py-1 text-xs font-bold whitespace-nowrap ${
                            active ? 'segmented-tab-active' : ''
                          }`}
                        >
                          {ARENA_MAPS[id].shortName}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Career Stats Grid */}
              <div className="grid grid-cols-2 gap-x-4 gap-y-3 border-y divider-brass py-3.5 sm:grid-cols-3 tabular-nums">
                <div>
                  <div className="text-[11px] font-medium text-[#b8aa90]">Best Wave</div>
                  <div className="font-display text-2xl font-extrabold leading-tight text-[#fde07a]">
                    {profile.bestWave > 0 ? profile.bestWave : '—'}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-medium text-[#b8aa90] flex items-center gap-1">
                    <InfinityIcon className="h-3 w-3 text-[#c084fc]" />
                    <span>Endless Best</span>
                  </div>
                  <div className="font-display text-2xl font-extrabold leading-tight text-[#e9d5ff]">
                    {endlessStats?.reachedEndless
                      ? `+${endlessStats.endlessWavesCleared}`
                      : '—'}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-medium text-[#b8aa90]">Solo Record</div>
                  <div className="font-display text-2xl font-extrabold leading-tight text-[#f8ecd0]">
                    {profile.soloWins}W / {profile.soloGames}G
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-medium text-[#b8aa90]">1v1 Record</div>
                  <div className="font-display text-2xl font-extrabold leading-tight text-[#93c5fd]">
                    {profile.mpWins}W / {profile.mpMatches}M
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-medium text-[#b8aa90]">Total Kills</div>
                  <div className="font-display text-2xl font-extrabold leading-tight text-[#fca5a5]">
                    {profile.totalKills.toLocaleString()}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-medium text-[#b8aa90]">Gold Earned</div>
                  <div className="font-display text-2xl font-extrabold leading-tight text-[#facc15]">
                    {formatCompactGold(profile.totalGoldEarned)}
                  </div>
                </div>
              </div>

              {/* Achievements Showcase (including Endless milestones!) */}
              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 font-display text-lg font-bold tracking-wide text-[#f8ecd0]">
                    <TrophyIcon className="h-4 w-4 shrink-0" />
                    <span>Achievements</span>
                  </div>
                  <span className="text-xs font-bold tabular-nums text-[#fde68a]">
                    {unlockedCount}/{achievements.length} unlocked
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {achievements.map((ach) => {
                    const pct = Math.min(100, Math.round((ach.progress / Math.max(1, ach.target)) * 100));
                    return (
                      <div
                        key={ach.id}
                        className={`rounded-xl border px-3 py-2.5 transition-colors ${
                          ach.unlocked
                            ? 'bg-[#2a2112]'
                            : 'border-[#6b583d]/30 bg-[#15110c] opacity-75'
                        }`}
                        style={{
                          borderColor: ach.unlocked ? `${ach.accent}88` : undefined,
                        }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div
                              className="font-display text-base font-bold leading-tight truncate"
                              style={{ color: ach.unlocked ? ach.accent : '#dfd2b6' }}
                            >
                              {ach.title}
                            </div>
                            <p className="mt-0.5 text-[11px] leading-snug text-[#b8aa90]">
                              {ach.description}
                            </p>
                          </div>
                          {ach.unlocked ? (
                            <span
                              className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[#1a1309]"
                              style={{ backgroundColor: ach.accent }}
                              aria-label="Unlocked"
                            >
                              <CheckReadyIcon className="h-3 w-3 text-[#1a1309]" />
                            </span>
                          ) : (
                            <span className="shrink-0 text-[10px] font-bold tabular-nums text-[#9c8f78]">
                              {ach.progress.toLocaleString()}/{ach.target.toLocaleString()}
                            </span>
                          )}
                        </div>
                        {!ach.unlocked && (
                          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#0d0a07]">
                            <div
                              className="h-full rounded-full transition-all duration-300"
                              style={{
                                width: `${pct}%`,
                                backgroundColor: ach.accent,
                              }}
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Arena Victory Badges (Balanced 5-map grid) */}
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <div className="font-display text-lg font-bold tracking-wide text-[#f8ecd0]">
                    Conquered Arenas
                  </div>
                  <span className="text-xs font-bold tabular-nums text-[#86efac]">
                    {profile.mapCleared.length}/{ARENA_MAP_ORDER.length}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                  {ARENA_MAP_ORDER.map((id) => {
                    const cleared = profile.mapCleared.includes(id);
                    return (
                      <div
                        key={id}
                        className={`flex flex-col items-center rounded-xl border px-1.5 py-2.5 text-center transition-colors ${
                          cleared
                            ? 'border-[#fde047]/65 bg-[#3b2d12]'
                            : 'border-[#6b583d]/35 bg-[#16120d] opacity-60'
                        }`}
                      >
                        <CrownIcon className={`h-5 w-5 ${cleared ? '' : 'grayscale opacity-50'}`} />
                        <div className="mt-1 text-[11px] font-bold leading-tight text-[#f8ecd0]">
                          {ARENA_MAPS[id].shortName}
                        </div>
                        <div className="mt-0.5 text-[10px] font-semibold text-[#cbbfa6]">
                          {cleared ? 'Won' : 'Open'}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : null}
        </div>

        {/* Signed-in Footer Actions */}
        {user && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#a68656]/30 bg-[#1b150f]/90 px-5 py-3">
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="cursor-pointer inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-[#e6b3ad] transition-colors hover:bg-[#4a1c19] hover:text-[#fee2e2]"
              >
                <TrashIcon className="h-3.5 w-3.5 shrink-0" />
                <span>Delete Cloud Data</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => void handleDeleteCloudData()}
                  className="cursor-pointer rounded-lg border border-[#ef4444] bg-[#7f1d1d] px-3 py-1.5 text-xs font-bold text-[#fee2e2] hover:bg-[#991b1b] disabled:opacity-60"
                >
                  {deleting ? 'Deleting…' : 'Confirm Delete'}
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setConfirmDelete(false)}
                  className="cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#cbbfa6] hover:text-[#f8ecd0]"
                >
                  Cancel
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="btn-slate cursor-pointer min-h-[40px] rounded-lg px-4 py-1.5 font-display text-base font-bold tracking-wide uppercase"
            >
              Sign Out
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
