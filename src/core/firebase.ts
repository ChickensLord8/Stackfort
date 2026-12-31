import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  createDefaultPlayerProfile,
  PLAYER_MAP_IDS,
  sanitizeMapCleared,
  sanitizeProfileFields,
  sanitizeProfileName,
  type PlayerProfile,
} from '../shared/playerProfile';
import type { MapId } from '../shared/mpRules';
import {
  sanitizeSurveyDraft,
  SURVEY_ADMIN_EMAIL,
  type FavoriteModeId,
  type FeatureWishId,
  type NextMapVibeId,
  type SurveyDraft,
  type SurveyResponseRecord,
  type SurveyVisibility,
} from '../shared/survey';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export function isSurveyAdmin(user: User | null): boolean {
  return Boolean(
    user && user.emailVerified && user.email?.toLowerCase() === SURVEY_ADMIN_EMAIL.toLowerCase(),
  );
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

export const signInWithGoogleForSurvey = signInWithGoogle;
export const signOutSurvey = signOutAccount;

function toRecord(id: string, data: Record<string, unknown>): SurveyResponseRecord {
  const toMs = (val: unknown): number => {
    if (val instanceof Timestamp) return val.toMillis();
    if (typeof val === 'number') return val;
    return Date.now();
  };
  return {
    id,
    authorId: String(data.authorId ?? id),
    displayName: String(data.displayName ?? 'Commander'),
    featureVotes: Array.isArray(data.featureVotes)
      ? (data.featureVotes.filter((v) => typeof v === 'string') as FeatureWishId[])
      : [],
    favoriteMode: (data.favoriteMode as FavoriteModeId) ?? 'solo',
    nextMapVibe: (data.nextMapVibe as NextMapVibeId) ?? 'desert',
    funRating: typeof data.funRating === 'number' ? data.funRating : 5,
    suggestion: typeof data.suggestion === 'string' ? data.suggestion : '',
    visibility: (data.visibility as SurveyVisibility) === 'private' ? 'private' : 'public',
    createdAtMs: toMs(data.createdAt),
    updatedAtMs: toMs(data.updatedAt),
  };
}

const COLLECTION_NAME = 'surveyResponses';

export async function fetchMySurveyResponse(uid: string): Promise<SurveyResponseRecord | null> {
  const path = `${COLLECTION_NAME}/${uid}`;
  try {
    const snap = await getDoc(doc(db, COLLECTION_NAME, uid));
    if (!snap.exists()) return null;
    return toRecord(snap.id, snap.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchCommunitySurveyResponses(
  includeAllForAdmin = false,
): Promise<SurveyResponseRecord[]> {
  if (!auth.currentUser) return [];
  try {
    const colRef = collection(db, COLLECTION_NAME);
    const q =
      includeAllForAdmin && isSurveyAdmin(auth.currentUser)
        ? query(colRef, orderBy('createdAt', 'desc'), limit(100))
        : query(
            colRef,
            where('visibility', '==', 'public'),
            orderBy('createdAt', 'desc'),
            limit(100),
          );
    const snap = await getDocs(q);
    return snap.docs.map((d) => toRecord(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, COLLECTION_NAME);
  }
}

export async function submitSurveyResponse(
  draft: SurveyDraft,
  hasExistingDoc: boolean,
): Promise<void> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in with Google to cast your vote.');
  }
  const { valid, error, cleaned } = sanitizeSurveyDraft(draft);
  if (!valid) {
    throw new Error(error ?? 'Invalid survey response.');
  }

  const ref = doc(db, COLLECTION_NAME, user.uid);
  const path = `${COLLECTION_NAME}/${user.uid}`;

  if (hasExistingDoc) {
    try {
      await updateDoc(ref, {
        displayName: cleaned.displayName,
        featureVotes: cleaned.featureVotes,
        favoriteMode: cleaned.favoriteMode,
        nextMapVibe: cleaned.nextMapVibe,
        funRating: cleaned.funRating,
        suggestion: cleaned.suggestion,
        visibility: cleaned.visibility,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  } else {
    try {
      await setDoc(ref, {
        authorId: user.uid,
        displayName: cleaned.displayName,
        featureVotes: cleaned.featureVotes,
        favoriteMode: cleaned.favoriteMode,
        nextMapVibe: cleaned.nextMapVibe,
        funRating: cleaned.funRating,
        suggestion: cleaned.suggestion,
        visibility: cleaned.visibility,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  }
}

export async function deleteSurveyResponse(responseId: string): Promise<void> {
  const path = `${COLLECTION_NAME}/${responseId}`;
  try {
    await deleteDoc(doc(db, COLLECTION_NAME, responseId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

const PLAYERS_COLLECTION = 'players';

function toPlayerProfile(id: string, data: Record<string, unknown>): PlayerProfile {
  const toMs = (val: unknown): number => {
    if (val instanceof Timestamp) return val.toMillis();
    if (typeof val === 'number') return val;
    return Date.now();
  };
  const preferredMap = PLAYER_MAP_IDS.includes(data.preferredMapId as MapId)
    ? (data.preferredMapId as MapId)
    : 'valley';

  return sanitizeProfileFields({
    ownerId: String(data.ownerId ?? id),
    displayName: typeof data.displayName === 'string' ? data.displayName : 'Commander',
    preferredMapId: preferredMap,
    bestWave: typeof data.bestWave === 'number' ? data.bestWave : 0,
    soloWins: typeof data.soloWins === 'number' ? data.soloWins : 0,
    soloGames: typeof data.soloGames === 'number' ? data.soloGames : 0,
    totalKills: typeof data.totalKills === 'number' ? data.totalKills : 0,
    totalGoldEarned: typeof data.totalGoldEarned === 'number' ? data.totalGoldEarned : 0,
    mpWins: typeof data.mpWins === 'number' ? data.mpWins : 0,
    mpMatches: typeof data.mpMatches === 'number' ? data.mpMatches : 0,
    mapCleared: sanitizeMapCleared(data.mapCleared),
    createdAtMs: toMs(data.createdAt),
    updatedAtMs: toMs(data.updatedAt),
  });
}

export async function fetchPlayerProfile(uid: string): Promise<PlayerProfile | null> {
  const path = `${PLAYERS_COLLECTION}/${uid}`;
  try {
    const snap = await getDoc(doc(db, PLAYERS_COLLECTION, uid));
    if (!snap.exists()) return null;
    return toPlayerProfile(snap.id, snap.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function ensurePlayerProfile(
  user: User,
  localBestWave: number,
  preferredMapId: MapId,
): Promise<PlayerProfile> {
  const existing = await fetchPlayerProfile(user.uid);
  if (existing) {
    const safeLocalBest = Math.max(0, Math.min(999, Math.trunc(localBestWave)));
    if (safeLocalBest > existing.bestWave) {
      const upgraded = sanitizeProfileFields({
        ...existing,
        bestWave: safeLocalBest,
        updatedAtMs: Date.now(),
      });
      await savePlayerProfileProgress(user.uid, upgraded);
      return upgraded;
    }
    return existing;
  }

  const fallbackName = user.displayName?.split(' ')[0] || 'Commander';
  const fresh = createDefaultPlayerProfile(
    user.uid,
    fallbackName,
    localBestWave,
    preferredMapId,
    Date.now(),
  );
  const path = `${PLAYERS_COLLECTION}/${user.uid}`;
  try {
    await setDoc(doc(db, PLAYERS_COLLECTION, user.uid), {
      ownerId: fresh.ownerId,
      displayName: fresh.displayName,
      preferredMapId: fresh.preferredMapId,
      bestWave: fresh.bestWave,
      soloWins: fresh.soloWins,
      soloGames: fresh.soloGames,
      totalKills: fresh.totalKills,
      totalGoldEarned: fresh.totalGoldEarned,
      mpWins: fresh.mpWins,
      mpMatches: fresh.mpMatches,
      mapCleared: fresh.mapCleared,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return fresh;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function savePlayerProfileProgress(
  uid: string,
  nextProfile: PlayerProfile,
): Promise<void> {
  const clean = sanitizeProfileFields(nextProfile);
  const path = `${PLAYERS_COLLECTION}/${uid}`;
  try {
    await updateDoc(doc(db, PLAYERS_COLLECTION, uid), {
      displayName: clean.displayName,
      preferredMapId: clean.preferredMapId,
      bestWave: clean.bestWave,
      soloWins: clean.soloWins,
      soloGames: clean.soloGames,
      totalKills: clean.totalKills,
      totalGoldEarned: clean.totalGoldEarned,
      mpWins: clean.mpWins,
      mpMatches: clean.mpMatches,
      mapCleared: clean.mapCleared,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updatePlayerProfilePreferences(
  uid: string,
  displayName: string,
  preferredMapId: MapId,
): Promise<{ displayName: string; preferredMapId: MapId }> {
  const cleanName = sanitizeProfileName(displayName, 'Commander');
  const cleanMap = PLAYER_MAP_IDS.includes(preferredMapId) ? preferredMapId : 'valley';
  const path = `${PLAYERS_COLLECTION}/${uid}`;
  try {
    await updateDoc(doc(db, PLAYERS_COLLECTION, uid), {
      displayName: cleanName,
      preferredMapId: cleanMap,
      updatedAt: serverTimestamp(),
    });
    return { displayName: cleanName, preferredMapId: cleanMap };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePlayerProfile(uid: string): Promise<void> {
  const path = `${PLAYERS_COLLECTION}/${uid}`;
  try {
    await deleteDoc(doc(db, PLAYERS_COLLECTION, uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
