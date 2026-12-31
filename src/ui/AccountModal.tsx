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
  ShieldIcon,
  SwordFlameIcon,
  TrashIcon,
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
      <div className="panel-wood relative my-auto flex max-h-[92vh] w-full max-w-[540px] flex-col overflow-hidden rounded-2xl animate-modal-in">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#a68656]/35 bg-[#1b150f]/82 px-5 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#e6b85c]/55 bg-[#2d2214]">
              <AccountCrestIcon className="h-7 w-7" />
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
                  : 'Create your free account with Google to save progress'}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close account modal"
            onClick={onClose}
            className="btn-slate cursor-pointer flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[#e6d7b8]"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {errorMsg && (
            <div
              role="alert"
              className="mb-3.5 rounded-lg border border-[#ef4444]/65 bg-[#4a1c19]/90 px-3.5 py-2.5 text-xs font-semibold text-[#fee2e2]"
            >
              {errorMsg}
            </div>
          )}

          {!user ? (
            <div className="flex flex-col items-center text-center py-3">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-[#e6b85c]/45 bg-[#211910]">
                <CrownIcon className="h-10 w-10" />
              </div>
              <h3 className="font-display text-2xl font-extrabold tracking-wide text-[#f8ecd0]">
                Keep Every Victory
              </h3>
              <p className="mt-1.5 max-w-sm text-sm text-[#cbbfa6]">
                Link your Google account to create a Commander Profile and sync your records on any device.
              </p>

              <div className="mt-5 grid w-full grid-cols-1 gap-2 text-left sm:grid-cols-3">
                <div className="rounded-xl border border-[#a68656]/30 bg-[#1a140e] p-3">
                  <CrownIcon className="mb-1.5 h-5 w-5" />
                  <div className="font-display text-base font-bold text-[#f8ecd0]">Best Wave &amp; Wins</div>
                  <p className="mt-0.5 text-[11px] leading-snug text-[#b8aa90]">
                    Syncs Solo &amp; 1v1 records automatically.
                  </p>
                </div>
                <div className="rounded-xl border border-[#a68656]/30 bg-[#1a140e] p-3">
                  <ShieldIcon className="mb-1.5 h-5 w-5" />
                  <div className="font-display text-base font-bold text-[#f8ecd0]">Rank &amp; Badges</div>
                  <p className="mt-0.5 text-[11px] leading-snug text-[#b8aa90]">
                    Earn XP &amp; conquer all 3 arena forts.
                  </p>
                </div>
                <div className="rounded-xl border border-[#a68656]/30 bg-[#1a140e] p-3">
                  <SwordFlameIcon className="mb-1.5 h-5 w-5" />
                  <div className="font-display text-base font-bold text-[#f8ecd0]">Callsign &amp; Map</div>
                  <p className="mt-0.5 text-[11px] leading-snug text-[#b8aa90]">
                    Pre-fills your name in 1v1 lobbies.
                  </p>
                </div>
              </div>

              {localBestWave > 0 && (
                <div className="mt-4 rounded-lg border border-[#fde047]/35 bg-[#332710] px-3.5 py-2 text-xs font-semibold text-[#fef08a]">
                  Your current local record (Wave {localBestWave}) will merge right into your new account.
                </div>
              )}

              <button
                type="button"
                data-google-signin="true"
                disabled={signingIn}
                onClick={() => void handleSignIn()}
                className="btn-brass mt-5 cursor-pointer flex min-h-[50px] w-full max-w-[320px] items-center justify-center gap-2.5 rounded-xl px-6 py-2.5 font-display text-xl font-extrabold tracking-wide uppercase disabled:opacity-60"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white shadow-sm">
                  <GoogleMarkIcon className="h-4.5 w-4.5" />
                </span>
                <span>{signingIn ? 'Opening Google…' : 'Continue with Google'}</span>
              </button>

              <p className="mt-3 max-w-sm text-[11px] text-[#a99b82]">
                Private by design: Stackfort only stores your chosen Commander Name and game stats — never your email or photo.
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
                  <div className="grid grid-cols-3 gap-1.5">
                    {ARENA_MAP_ORDER.map((id) => {
                      const active = mapInput === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setMapInput(id)}
                          className={`cursor-pointer min-h-[36px] rounded-lg border px-2 py-1 text-xs font-bold transition-colors whitespace-nowrap ${
                            active
                              ? 'border-[#f2c155] bg-[#4a3714] text-[#fff3c4]'
                              : 'border-[#6b583d]/45 bg-[#14100c] text-[#cbbfa6] hover:bg-[#282018]'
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
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 tabular-nums">
                <div className="rounded-xl border border-[#a68656]/25 bg-[#17120d] px-3 py-2.5">
                  <div className="text-[11px] font-medium text-[#b8aa90]">Best Wave</div>
                  <div className="font-display text-2xl font-extrabold leading-tight text-[#fde07a]">
                    {profile.bestWave}
                  </div>
                </div>
                <div className="rounded-xl border border-[#a68656]/25 bg-[#17120d] px-3 py-2.5">
                  <div className="text-[11px] font-medium text-[#b8aa90]">Solo Record</div>
                  <div className="font-display text-2xl font-extrabold leading-tight text-[#f8ecd0]">
                    {profile.soloWins}W / {profile.soloGames}G
                  </div>
                </div>
                <div className="rounded-xl border border-[#a68656]/25 bg-[#17120d] px-3 py-2.5">
                  <div className="text-[11px] font-medium text-[#b8aa90]">1v1 Record</div>
                  <div className="font-display text-2xl font-extrabold leading-tight text-[#93c5fd]">
                    {profile.mpWins}W / {profile.mpMatches}M
                  </div>
                </div>
                <div className="rounded-xl border border-[#a68656]/25 bg-[#17120d] px-3 py-2.5">
                  <div className="text-[11px] font-medium text-[#b8aa90]">Total Kills</div>
                  <div className="font-display text-2xl font-extrabold leading-tight text-[#fca5a5]">
                    {profile.totalKills.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-xl border border-[#a68656]/25 bg-[#17120d] px-3 py-2.5">
                  <div className="text-[11px] font-medium text-[#b8aa90]">Gold Earned</div>
                  <div className="font-display text-2xl font-extrabold leading-tight text-[#facc15]">
                    {formatCompactGold(profile.totalGoldEarned)}
                  </div>
                </div>
                <div className="rounded-xl border border-[#a68656]/25 bg-[#17120d] px-3 py-2.5">
                  <div className="text-[11px] font-medium text-[#b8aa90]">Forts Cleared</div>
                  <div className="font-display text-2xl font-extrabold leading-tight text-[#86efac]">
                    {profile.mapCleared.length}/{ARENA_MAP_ORDER.length}
                  </div>
                </div>
              </div>

              {/* Arena Victory Badges */}
              <div>
                <div className="mb-1.5 font-display text-lg font-bold tracking-wide text-[#f8ecd0]">
                  Conquered Arenas
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {ARENA_MAP_ORDER.map((id) => {
                    const cleared = profile.mapCleared.includes(id);
                    return (
                      <div
                        key={id}
                        className={`flex flex-col items-center rounded-xl border px-2 py-2.5 text-center transition-colors ${
                          cleared
                            ? 'border-[#fde047]/65 bg-[#3b2d12]'
                            : 'border-[#6b583d]/35 bg-[#16120d] opacity-60'
                        }`}
                      >
                        <CrownIcon className={`h-6 w-6 ${cleared ? '' : 'grayscale opacity-50'}`} />
                        <div className="mt-1 text-xs font-bold leading-tight text-[#f8ecd0]">
                          {ARENA_MAPS[id].shortName}
                        </div>
                        <div className="mt-0.5 text-[10px] font-semibold text-[#cbbfa6]">
                          {cleared ? 'Conquered' : 'Unclaimed'}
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
