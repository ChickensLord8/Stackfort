import { onAuthStateChanged, type User } from 'firebase/auth';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  auth,
  deleteSurveyResponse,
  fetchCommunitySurveyResponses,
  fetchMySurveyResponse,
  isSurveyAdmin,
  signInWithGoogleForSurvey,
  signOutSurvey,
  submitSurveyResponse,
} from '../core/firebase';
import {
  aggregateSurveyResponses,
  FAVORITE_MODES,
  FEATURE_WISHES,
  FUN_RATING_CAPTIONS,
  NEXT_MAP_VIBES,
  SURVEY_MAX_WISHES,
  SURVEY_NAME_MAX_LEN,
  SURVEY_SUGGESTION_MAX_LEN,
  type FavoriteModeId,
  type FeatureWishId,
  type NextMapVibeId,
  type SurveyDraft,
  type SurveyResponseRecord,
} from '../shared/survey';
import {
  BackArrowIcon,
  CheckReadyIcon,
  CloseIcon,
  CrownIcon,
  FeatureWishIcon,
  RefreshIcon,
  ScrollVoteIcon,
  TrashIcon,
} from './Icons';

interface SurveyModalProps {
  open: boolean;
  initialTab?: 'vote' | 'results';
  defaultMode?: FavoriteModeId;
  onClose: () => void;
}

const DEFAULT_DRAFT: SurveyDraft = {
  displayName: '',
  featureVotes: [],
  favoriteMode: 'solo',
  nextMapVibe: 'desert',
  funRating: 5,
  suggestion: '',
  visibility: 'public',
};

function formatFriendlyError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('Quota exceeded')) {
    return 'Community voting hit today’s free limit — it resets at midnight Pacific. Please try again tomorrow!';
  }
  if (msg.includes('popup-closed-by-user') || msg.includes('cancelled-popup-request')) {
    return 'Sign-in cancelled — tap again whenever you’re ready to cast your vote.';
  }
  if (msg.includes('popup-blocked')) {
    return 'Your browser blocked the sign-in window. Please allow pop-ups and try again.';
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

export function SurveyModal({
  open,
  initialTab = 'vote',
  defaultMode = 'solo',
  onClose,
}: SurveyModalProps) {
  const [tab, setTab] = useState<'vote' | 'results'>(initialTab);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [draft, setDraft] = useState<SurveyDraft>(() => ({
    ...DEFAULT_DRAFT,
    favoriteMode: defaultMode,
  }));
  const [user, setUser] = useState<User | null>(() => auth.currentUser);
  const [hasExistingVote, setHasExistingVote] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [celebrating, setCelebrating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [maxHint, setMaxHint] = useState(false);

  const [results, setResults] = useState<SurveyResponseRecord[]>([]);
  const [loadingResults, setLoadingResults] = useState(false);
  const [resultsError, setResultsError] = useState<string | null>(null);
  const [adminViewAll, setAdminViewAll] = useState(false);

  const isAdmin = isSurveyAdmin(user);

  // Sync auth state once mounted
  useEffect(() => {
    return onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
    });
  }, []);

  // Reset tab/defaultMode when modal reopens
  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
    setErrorMsg(null);
    setCelebrating(false);
    setDraft((prev) => ({
      ...prev,
      favoriteMode: hasExistingVote ? prev.favoriteMode : defaultMode,
    }));
  }, [open, initialTab, defaultMode, hasExistingVote]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  // Load user's saved vote when signed in & modal opens
  useEffect(() => {
    if (!open || !user) {
      setHasExistingVote(false);
      return;
    }
    let cancelled = false;
    void fetchMySurveyResponse(user.uid)
      .then((mine) => {
        if (cancelled) return;
        if (mine) {
          setHasExistingVote(true);
          setDraft({
            displayName: mine.displayName,
            featureVotes: mine.featureVotes,
            favoriteMode: mine.favoriteMode,
            nextMapVibe: mine.nextMapVibe,
            funRating: mine.funRating,
            suggestion: mine.suggestion,
            visibility: mine.visibility,
          });
        } else {
          setHasExistingVote(false);
          setDraft((prev) => ({
            ...prev,
            displayName: prev.displayName || user.displayName?.split(' ')[0]?.slice(0, SURVEY_NAME_MAX_LEN) || '',
          }));
        }
      })
      .catch(() => {
        // Non-fatal if initial check fails
      });
    return () => {
      cancelled = true;
    };
  }, [open, user]);

  const loadResults = useCallback(
    async (allForAdmin: boolean) => {
      if (!auth.currentUser) {
        setResults([]);
        setResultsError(null);
        return;
      }
      setLoadingResults(true);
      setResultsError(null);
      try {
        const list = await fetchCommunitySurveyResponses(allForAdmin);
        setResults(list);
      } catch (err) {
        setResultsError(formatFriendlyError(err));
      } finally {
        setLoadingResults(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (!open || tab !== 'results' || !user) return;
    void loadResults(adminViewAll && isAdmin);
  }, [open, tab, user, adminViewAll, isAdmin, loadResults]);

  const aggregate = useMemo(() => aggregateSurveyResponses(results), [results]);

  if (!open) return null;

  const toggleWish = (id: FeatureWishId) => {
    setErrorMsg(null);
    setDraft((prev) => {
      if (prev.featureVotes.includes(id)) {
        return { ...prev, featureVotes: prev.featureVotes.filter((w) => w !== id) };
      }
      if (prev.featureVotes.length >= SURVEY_MAX_WISHES) {
        setMaxHint(true);
        window.setTimeout(() => setMaxHint(false), 1200);
        return prev;
      }
      return { ...prev, featureVotes: [...prev.featureVotes, id] };
    });
  };

  const handleSignIn = async (): Promise<User | null> => {
    setSigningIn(true);
    setErrorMsg(null);
    try {
      const signedIn = await signInWithGoogleForSurvey();
      setUser(signedIn);
      return signedIn;
    } catch (err) {
      setErrorMsg(formatFriendlyError(err));
      return null;
    } finally {
      setSigningIn(false);
    }
  };

  const handleSubmit = async () => {
    if (draft.featureVotes.length < 1) {
      setStep(1);
      setErrorMsg('Pick at least 1 feature you would love to see added!');
      return;
    }
    setErrorMsg(null);

    let activeUser = user;
    if (!activeUser) {
      activeUser = await handleSignIn();
      if (!activeUser) return;
    }

    setSubmitting(true);
    try {
      // Double-check whether doc exists if user just signed in
      let exists = hasExistingVote;
      if (!exists) {
        const prev = await fetchMySurveyResponse(activeUser.uid).catch(() => null);
        exists = Boolean(prev);
      }
      await submitSurveyResponse(
        {
          ...draft,
          displayName:
            draft.displayName.trim() ||
            activeUser.displayName?.split(' ')[0]?.slice(0, SURVEY_NAME_MAX_LEN) ||
            'Commander',
        },
        exists,
      );
      setHasExistingVote(true);
      setCelebrating(true);
      await loadResults(adminViewAll && isSurveyAdmin(activeUser));
      window.setTimeout(() => {
        setCelebrating(false);
        setTab('results');
      }, 1050);
    } catch (err) {
      setErrorMsg(formatFriendlyError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteSurveyResponse(id);
      if (id === user?.uid) {
        setHasExistingVote(false);
      }
      await loadResults(adminViewAll && isAdmin);
    } catch (err) {
      setResultsError(formatFriendlyError(err));
    }
  };

  const topVibeCount = Math.max(1, ...Object.values(aggregate.vibeCounts));
  const stepPct = step === 1 ? 33 : step === 2 ? 66 : 100;

  return (
    <div
      className="safe-hud fixed inset-0 z-40 flex items-center justify-center overflow-y-auto bg-[#0a120e]/76 p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sf-survey-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="panel-wood relative my-auto flex max-h-[92vh] w-full max-w-[660px] flex-col overflow-hidden rounded-2xl animate-modal-in">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#a68656]/35 bg-[#1b150f]/80 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#e6b85c]/55 bg-[#2d2214]">
              <ScrollVoteIcon className="h-7 w-7" />
            </div>
            <div>
              <h2
                id="sf-survey-title"
                className="font-display text-2xl sm:text-3xl font-extrabold leading-none tracking-wide text-[#f8ecd0]"
              >
                Shape Stackfort
              </h2>
              <p className="mt-1 text-xs sm:text-sm font-medium text-[#cbbfa6]">
                Vote on what we build next &amp; drop your wildest ideas
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close survey"
            onClick={onClose}
            className="btn-slate cursor-pointer flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[#e6d7b8]"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>

        {/* Mode Switch Tabs */}
        <div className="flex items-center justify-between gap-2 border-b border-[#a68656]/25 bg-[#221a12] px-5 py-2.5">
          <div className="flex gap-1.5" role="tablist" aria-label="Survey views">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'vote'}
              data-survey-tab="vote"
              onClick={() => setTab('vote')}
              className={`cursor-pointer rounded-md px-3.5 py-1.5 font-display text-base font-bold tracking-wide transition-colors ${
                tab === 'vote'
                  ? 'border border-[#f2c155] bg-[#4a3714] text-[#fff3c4]'
                  : 'border border-transparent text-[#cbbfa6] hover:bg-[#31261a] hover:text-[#f8ecd0]'
              }`}
            >
              {hasExistingVote ? 'Edit My Vote' : 'Cast Vote'}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'results'}
              data-survey-tab="results"
              onClick={() => setTab('results')}
              className={`cursor-pointer rounded-md px-3.5 py-1.5 font-display text-base font-bold tracking-wide transition-colors ${
                tab === 'results'
                  ? 'border border-[#f2c155] bg-[#4a3714] text-[#fff3c4]'
                  : 'border border-transparent text-[#cbbfa6] hover:bg-[#31261a] hover:text-[#f8ecd0]'
              }`}
            >
              Live Results
            </button>
          </div>

          {user ? (
            <div className="flex items-center gap-2 text-[11px] font-semibold text-[#d9ccb2]">
              <span className="hidden sm:inline truncate max-w-[140px]">
                {user.displayName || 'Verified Player'}
              </span>
              <button
                type="button"
                onClick={() => void signOutSurvey()}
                className="cursor-pointer rounded px-2 py-1 text-[#f5cb75] hover:bg-[#3a2d1b]"
              >
                Sign out
              </button>
            </div>
          ) : (
            <span className="hidden sm:inline text-[11px] font-medium text-[#b8aa90]">
              Takes ~20 seconds
            </span>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {celebrating ? (
            <div className="flex flex-col items-center justify-center py-14 text-center animate-modal-in">
              <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-full border-2 border-[#fde047] bg-[#3f2f10] shadow-[0_0_32px_rgba(250,204,21,0.45)]">
                <CrownIcon className="h-12 w-12" />
              </div>
              <h3 className="font-display text-4xl font-extrabold tracking-wide text-[#fde047]">
                Vote Cast!
              </h3>
              <p className="mt-2 max-w-xs text-sm text-[#efe4cb]">
                Thanks for helping shape Stackfort&apos;s next update. Loading live community results…
              </p>
            </div>
          ) : tab === 'vote' ? (
            <div>
              {/* Step progress bar */}
              <div className="mb-4">
                <div className="mb-1.5 flex items-center justify-between text-xs font-bold tracking-wide text-[#d9ccb2]">
                  <span>
                    {step === 1
                      ? 'Step 1 of 3 · Pick up to 3 top wishes'
                      : step === 2
                        ? 'Step 2 of 3 · Quick pulse check'
                        : 'Step 3 of 3 · Share your wildest idea'}
                  </span>
                  {step === 1 && (
                    <span
                      className={`tabular-nums transition-colors ${
                        maxHint ? 'text-[#fb923c]' : 'text-[#fde07a]'
                      }`}
                    >
                      {draft.featureVotes.length}/{SURVEY_MAX_WISHES} picked
                      {maxHint ? ' (max 3!)' : ''}
                    </span>
                  )}
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#16120d]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#d99b32] via-[#facc15] to-[#fde68a] transition-all duration-300"
                    style={{ width: `${stepPct}%` }}
                  />
                </div>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="mb-3 rounded-lg border border-[#ef4444]/65 bg-[#4a1c19]/90 px-3.5 py-2 text-xs font-semibold text-[#fee2e2]"
                >
                  {errorMsg}
                </div>
              )}

              {/* STEP 1: Feature Wish Card Deck */}
              {step === 1 && (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {FEATURE_WISHES.map((wish) => {
                    const selected = draft.featureVotes.includes(wish.id);
                    return (
                      <button
                        key={wish.id}
                        type="button"
                        data-wish-card={wish.id}
                        aria-pressed={selected}
                        onClick={() => toggleWish(wish.id)}
                        className={`cursor-pointer group relative flex items-center gap-3 rounded-xl border p-3 text-left transition-all ${
                          selected
                            ? 'border-[#fde047] bg-[#3d2f14] shadow-[0_0_0_1px_rgba(253,224,71,0.35)]'
                            : 'border-[#a68656]/30 bg-[#1e1812]/90 hover:border-[#d9aa4a]/65 hover:bg-[#2a2219]'
                        }`}
                      >
                        <div
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-black/35 bg-[#14100c]"
                          style={{
                            boxShadow: selected ? `0 0 14px ${wish.accent}44` : undefined,
                          }}
                        >
                          <FeatureWishIcon id={wish.id} className="h-7 w-7" />
                        </div>
                        <div className="min-w-0 flex-1 pr-5">
                          <div className="font-display text-lg font-extrabold leading-tight tracking-wide text-[#f8ecd0]">
                            {wish.label}
                          </div>
                          <div className="mt-0.5 text-[11px] leading-snug text-[#c7baa0]">
                            {wish.tagline}
                          </div>
                        </div>
                        {selected && (
                          <span className="absolute right-2.5 top-2.5">
                            <CheckReadyIcon className="h-5 w-5" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* STEP 2: Crowns + Favorite Mode + Map Vibe */}
              {step === 2 && (
                <div className="flex flex-col gap-5 py-1">
                  {/* Fun Rating Crowns */}
                  <div>
                    <div className="flex items-center justify-between">
                      <label className="font-display text-xl font-bold tracking-wide text-[#f8ecd0]">
                        How fun is Stackfort right now?
                      </label>
                      <span className="font-display text-lg font-extrabold text-[#fde047]">
                        {FUN_RATING_CAPTIONS[draft.funRating]}
                      </span>
                    </div>
                    <div className="mt-2.5 flex items-center justify-center gap-2 sm:gap-3 rounded-xl border border-[#a68656]/30 bg-[#1b150f] py-3.5">
                      {[1, 2, 3, 4, 5].map((score) => {
                        const lit = score <= draft.funRating;
                        return (
                          <button
                            key={score}
                            type="button"
                            data-rating-crown={score}
                            aria-label={`${score} out of 5 crowns — ${FUN_RATING_CAPTIONS[score]}`}
                            aria-pressed={draft.funRating === score}
                            onClick={() => setDraft((prev) => ({ ...prev, funRating: score }))}
                            className={`cursor-pointer rounded-lg p-1.5 transition-transform hover:scale-110 active:scale-95 ${
                              lit ? 'opacity-100 drop-shadow-[0_0_8px_rgba(250,204,21,0.5)]' : 'opacity-30 grayscale'
                            }`}
                          >
                            <CrownIcon className="h-10 w-10 sm:h-11 sm:w-11" />
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Favorite Mode */}
                  <div>
                    <div className="mb-2 font-display text-xl font-bold tracking-wide text-[#f8ecd0]">
                      Favorite way to play
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {FAVORITE_MODES.map((m) => {
                        const active = draft.favoriteMode === m.id;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() =>
                              setDraft((prev) => ({ ...prev, favoriteMode: m.id }))
                            }
                            className={`cursor-pointer min-h-[42px] rounded-lg border px-2.5 py-2 text-xs font-bold transition-colors ${
                              active
                                ? 'border-[#fde047] bg-[#4a3714] text-[#fff3c4]'
                                : 'border-[#a68656]/30 bg-[#1b150f] text-[#d9ccb2] hover:bg-[#2a2219]'
                            }`}
                          >
                            {m.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Next Map Biome Vibe */}
                  <div>
                    <div className="mb-2 font-display text-xl font-bold tracking-wide text-[#f8ecd0]">
                      Which biome map should we build next?
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {NEXT_MAP_VIBES.map((v) => {
                        const active = draft.nextMapVibe === v.id;
                        return (
                          <button
                            key={v.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() =>
                              setDraft((prev) => ({ ...prev, nextMapVibe: v.id }))
                            }
                            className={`cursor-pointer flex min-h-[44px] items-center justify-center gap-2 rounded-lg border px-2.5 py-2 text-xs font-bold transition-colors ${
                              active
                                ? 'border-[#fde047] bg-[#4a3714] text-[#fff3c4]'
                                : 'border-[#a68656]/30 bg-[#1b150f] text-[#d9ccb2] hover:bg-[#2a2219]'
                            }`}
                          >
                            <span
                              className="h-3.5 w-3.5 shrink-0 rounded-full border border-black/45"
                              style={{ backgroundColor: v.swatch }}
                              aria-hidden="true"
                            />
                            <span>{v.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 3: Free-text Idea & Cast Vote */}
              {step === 3 && (
                <div className="flex flex-col gap-4 py-1">
                  <div>
                    <label
                      htmlFor="sf-survey-name"
                      className="mb-1.5 block font-display text-lg font-bold tracking-wide text-[#f8ecd0]"
                    >
                      Your Commander Name <span className="font-sans text-xs font-normal text-[#b8aa90]">(optional)</span>
                    </label>
                    <input
                      id="sf-survey-name"
                      type="text"
                      maxLength={SURVEY_NAME_MAX_LEN}
                      value={draft.displayName}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, displayName: e.target.value }))
                      }
                      placeholder="Commander"
                      className="w-full rounded-lg border border-[#a68656]/45 bg-[#16120d] px-3.5 py-2.5 text-sm font-medium text-[#f8ecd0] placeholder-[#8c7e68] focus:border-[#fde047] focus:outline-none"
                    />
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-baseline justify-between">
                      <label
                        htmlFor="sf-survey-idea"
                        className="font-display text-lg font-bold tracking-wide text-[#f8ecd0]"
                      >
                        What would you love to add? <span className="font-sans text-xs font-normal text-[#b8aa90]">(optional)</span>
                      </label>
                      <span className="text-[11px] font-medium tabular-nums text-[#b8aa90]">
                        {draft.suggestion.length}/{SURVEY_SUGGESTION_MAX_LEN}
                      </span>
                    </div>
                    <textarea
                      id="sf-survey-idea"
                      rows={4}
                      maxLength={SURVEY_SUGGESTION_MAX_LEN}
                      value={draft.suggestion}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, suggestion: e.target.value }))
                      }
                      placeholder="A chain-lightning spire? Flying dragons? Night mode with glowing torches? Tell us everything!"
                      className="w-full resize-none rounded-lg border border-[#a68656]/45 bg-[#16120d] px-3.5 py-2.5 text-sm leading-relaxed text-[#f8ecd0] placeholder-[#8c7e68] focus:border-[#fde047] focus:outline-none"
                    />
                  </div>

                  <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-[#a68656]/25 bg-[#1b150f] px-3 py-2.5 text-xs font-medium text-[#e6d7b8]">
                    <input
                      type="checkbox"
                      checked={draft.visibility === 'public'}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          visibility: e.target.checked ? 'public' : 'private',
                        }))
                      }
                      className="h-4 w-4 accent-[#e5b145]"
                    />
                    <span>Show my nickname &amp; idea on the public Community Board (never shares your email).</span>
                  </label>

                  {!user && (
                    <div className="rounded-lg border border-[#e6b85c]/35 bg-[#2a2013] px-3.5 py-2.5 text-xs text-[#f2e2b8]">
                      Quick Google verification keeps votes fair (1 vote per player, updatable anytime).
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            /* LIVE COMMUNITY RESULTS TAB */
            <div className="flex flex-col gap-5">
              {!user ? (
                <div className="flex flex-col items-center justify-center rounded-xl border border-[#a68656]/30 bg-[#1b150f] px-6 py-10 text-center">
                  <ScrollVoteIcon className="mb-3 h-12 w-12" />
                  <h3 className="font-display text-2xl font-extrabold text-[#f8ecd0]">
                    See What Players Want Most
                  </h3>
                  <p className="mt-1.5 max-w-sm text-sm text-[#cbbfa6]">
                    Sign in with Google to view live community vote totals, upcoming map winners, and player ideas.
                  </p>
                  <button
                    type="button"
                    disabled={signingIn}
                    onClick={() => void handleSignIn()}
                    className="btn-brass mt-5 cursor-pointer min-h-[46px] rounded-lg px-6 py-2 font-display text-xl font-extrabold tracking-wide uppercase disabled:opacity-60"
                  >
                    {signingIn ? 'Opening Sign-In…' : 'Sign in with Google'}
                  </button>
                  {errorMsg && (
                    <p className="mt-3 text-xs font-semibold text-[#fca5a5]">{errorMsg}</p>
                  )}
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-4 tabular-nums">
                      <div>
                        <div className="text-[11px] font-medium text-[#b8aa90]">Total Votes</div>
                        <div className="font-display text-3xl font-extrabold leading-none text-[#f8ecd0]">
                          {aggregate.totalResponses}
                        </div>
                      </div>
                      <div className="h-8 w-px bg-[#a68656]/30" />
                      <div>
                        <div className="text-[11px] font-medium text-[#b8aa90]">Fun Score</div>
                        <div className="flex items-center gap-1.5 font-display text-3xl font-extrabold leading-none text-[#fde047]">
                          <CrownIcon className="h-6 w-6" />
                          <span>{aggregate.totalResponses > 0 ? `${aggregate.avgRating}/5` : '—'}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => setAdminViewAll((v) => !v)}
                          className={`cursor-pointer rounded-md border px-2.5 py-1.5 text-xs font-bold transition-colors ${
                            adminViewAll
                              ? 'border-[#fde047] bg-[#4a3714] text-[#fff3c4]'
                              : 'border-[#a68656]/40 bg-[#1b150f] text-[#cbbfa6]'
                          }`}
                        >
                          {adminViewAll ? 'Showing All (Creator)' : 'Creator View'}
                        </button>
                      )}
                      <button
                        type="button"
                        aria-label="Refresh results"
                        onClick={() => void loadResults(adminViewAll && isAdmin)}
                        className="btn-slate cursor-pointer flex h-9 w-9 items-center justify-center rounded-lg text-[#e6d7b8]"
                      >
                        <RefreshIcon className={`h-4 w-4 ${loadingResults ? 'animate-spin' : ''}`} />
                      </button>
                    </div>
                  </div>

                  {resultsError && (
                    <div className="rounded-lg border border-[#ef4444]/65 bg-[#4a1c19] px-3 py-2 text-xs font-semibold text-[#fee2e2]">
                      {resultsError}
                    </div>
                  )}

                  {loadingResults && results.length === 0 ? (
                    <div className="py-10 text-center text-sm font-medium text-[#cbbfa6]">
                      Loading community votes…
                    </div>
                  ) : results.length === 0 ? (
                    <div className="rounded-xl border border-[#a68656]/30 bg-[#1b150f] px-5 py-8 text-center">
                      <p className="font-display text-2xl font-bold text-[#f8ecd0]">
                        Be the first commander to vote!
                      </p>
                      <p className="mt-1 text-xs text-[#cbbfa6]">
                        Once players cast votes, live feature rankings and ideas appear here.
                      </p>
                      <button
                        type="button"
                        onClick={() => setTab('vote')}
                        className="btn-brass mt-4 cursor-pointer rounded-lg px-5 py-2 font-display text-lg font-extrabold uppercase"
                      >
                        Cast First Vote
                      </button>
                    </div>
                  ) : (
                    <>
                      {/* Top Feature Leaderboard */}
                      <div className="flex flex-col gap-2">
                        <h3 className="font-display text-xl font-bold tracking-wide text-[#f8ecd0]">
                          Most Wanted Features
                        </h3>
                        {aggregate.topWishes.map(({ def, count, pct }) => (
                          <div
                            key={def.id}
                            className="rounded-lg border border-[#a68656]/25 bg-[#1b150f] px-3 py-2"
                          >
                            <div className="mb-1 flex items-center justify-between gap-2 text-xs font-bold">
                              <span className="inline-flex items-center gap-2 text-[#f8ecd0]">
                                <FeatureWishIcon id={def.id} className="h-4 w-4 shrink-0" />
                                <span>{def.label}</span>
                              </span>
                              <span className="tabular-nums text-[#fde07a]">
                                {count} {count === 1 ? 'vote' : 'votes'} · {pct}%
                              </span>
                            </div>
                            <div className="h-2 w-full overflow-hidden rounded-full bg-[#0e0b08]">
                              <div
                                className="h-full rounded-full transition-all duration-500"
                                style={{
                                  width: `${pct}%`,
                                  backgroundColor: def.accent,
                                }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Next Map Vibe Votes */}
                      <div>
                        <h3 className="mb-2 font-display text-xl font-bold tracking-wide text-[#f8ecd0]">
                          Next Biome Theme
                        </h3>
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                          {NEXT_MAP_VIBES.map((v) => {
                            const cnt = aggregate.vibeCounts[v.id];
                            const barPct = Math.round((cnt / topVibeCount) * 100);
                            return (
                              <div
                                key={v.id}
                                className="rounded-lg border border-[#a68656]/25 bg-[#1b150f] p-2.5 text-center"
                              >
                                <div className="text-xs font-bold text-[#f8ecd0]">{v.label}</div>
                                <div className="my-1 font-display text-xl font-extrabold tabular-nums text-[#fde07a]">
                                  {cnt}
                                </div>
                                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#0e0b08]">
                                  <div
                                    className="h-full rounded-full"
                                    style={{ width: `${barPct}%`, backgroundColor: v.swatch }}
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Player Ideas Wall */}
                      <div>
                        <h3 className="mb-2 font-display text-xl font-bold tracking-wide text-[#f8ecd0]">
                          Player Ideas Board
                        </h3>
                        <div className="flex flex-col gap-2">
                          {results
                            .filter((r) => r.suggestion.trim().length > 0)
                            .slice(0, 20)
                            .map((r) => {
                              const canDel = r.authorId === user.uid || isAdmin;
                              return (
                                <div
                                  key={r.id}
                                  className="rounded-lg border border-[#a68656]/25 bg-[#1b150f] p-3"
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="flex flex-wrap items-center gap-2 text-xs">
                                      <span className="font-bold text-[#fde07a]">
                                        {r.displayName}
                                      </span>
                                      <span className="tabular-nums text-[#cbbfa6]">
                                        {r.funRating}/5 crowns
                                      </span>
                                      {r.visibility === 'private' && (
                                        <span className="rounded bg-[#3b2f1e] px-1.5 py-0.5 text-[10px] font-bold text-[#f5cb75]">
                                          Private
                                        </span>
                                      )}
                                    </div>
                                    {canDel && (
                                      <button
                                        type="button"
                                        aria-label="Delete response"
                                        onClick={() => void handleDelete(r.id)}
                                        className="cursor-pointer rounded p-1 text-[#b8aa90] hover:bg-[#4a1c19] hover:text-[#fca5a5]"
                                      >
                                        <TrashIcon className="h-3.5 w-3.5" />
                                      </button>
                                    )}
                                  </div>
                                  <p className="mt-1.5 whitespace-pre-wrap break-words text-sm leading-snug text-[#f2e8cf]">
                                    {r.suggestion}
                                  </p>
                                </div>
                              );
                            })}
                          {results.every((r) => r.suggestion.trim().length === 0) && (
                            <p className="rounded-lg border border-[#a68656]/20 bg-[#1b150f] p-3 text-center text-xs text-[#b8aa90]">
                              No written ideas yet — share the first wild idea!
                            </p>
                          )}
                        </div>
                      </div>
                    </>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {/* Footer Controls */}
        {!celebrating && tab === 'vote' && (
          <div className="flex items-center justify-between gap-2 border-t border-[#a68656]/30 bg-[#1b150f]/90 px-5 py-3.5">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
                className="btn-slate cursor-pointer flex min-h-[44px] items-center gap-1.5 rounded-lg px-4 py-2 font-display text-lg font-bold uppercase"
              >
                <BackArrowIcon className="h-4 w-4" />
                <span>Back</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setTab('results')}
                className="cursor-pointer text-xs font-bold text-[#e6d7b8] underline-offset-2 hover:text-[#fde07a] hover:underline"
              >
                Skip to results
              </button>
            )}

            {step < 3 ? (
              <button
                type="button"
                data-survey-next="true"
                onClick={() => {
                  if (step === 1 && draft.featureVotes.length < 1) {
                    setErrorMsg('Pick at least 1 feature card to continue!');
                    return;
                  }
                  setErrorMsg(null);
                  setStep((s) => (s === 1 ? 2 : 3));
                }}
                className="btn-brass cursor-pointer min-h-[46px] rounded-lg px-6 py-2 font-display text-xl font-extrabold tracking-wide uppercase"
              >
                Next
              </button>
            ) : (
              <button
                type="button"
                data-survey-submit="true"
                disabled={submitting || signingIn}
                onClick={() => void handleSubmit()}
                className="btn-brass cursor-pointer min-h-[46px] rounded-lg px-6 py-2 font-display text-xl font-extrabold tracking-wide uppercase disabled:opacity-60"
              >
                {signingIn
                  ? 'Signing in…'
                  : submitting
                    ? 'Saving Vote…'
                    : user
                      ? hasExistingVote
                        ? 'Update My Vote'
                        : 'Cast My Vote'
                      : 'Sign in & Cast Vote'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
