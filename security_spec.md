# Stackfort Security Specification (Phase 0)

## Collections & Data Invariants

### `/surveyResponses/{responseId}`
1. One vote per verified account (`responseId == request.auth.uid`, `email_verified == true`).
2. Zero PII stored; exact 10-field schema with strict bounds (`displayName` 1..28, `featureVotes` 1..3 allowlisted strings, `suggestion` <= 400, `funRating` int 1..5).
3. `allow list` evaluates `existing().visibility == 'public' || existing().authorId == request.auth.uid || isAdmin()`.
4. Verified publisher admin (`nouraei.muhammad@gmail.com`, `email_verified == true`) may read private feedback and delete spam.

### `/players/{userId}`
1. **Strictly Private Owner-Only**: `get`, `create`, `update`, `delete` require `isValidId(userId) && isOwner(userId)` (writes also require `isVerified()`). NO `allow list` rule — accounts cannot be enumerated or scraped.
2. **Zero PII**: No `email`, `phone`, or `photoURL` stored in Firestore.
3. **Strict Schema & Bounds**:
   - Exact 13 required/allowed keys (`hasAll` + `hasOnly`).
   - `ownerId == request.auth.uid` (immutable on update).
   - `displayName`: string, 1..28 chars.
   - `preferredMapId`: `'valley' | 'twin_pillars' | 'canyon'`.
   - `bestWave`: int `0..999`.
   - `soloWins`, `soloGames`, `mpWins`, `mpMatches`: int `0..1000000`.
   - `totalKills`: int `0..100000000`.
   - `totalGoldEarned`: int `0..1000000000`.
   - `mapCleared`: list `size() <= 3`, all entries inside `['valley', 'twin_pillars', 'canyon']`.
   - `createdAt == request.time` on create; immutable on update.
   - `updatedAt == request.time` on create & update.

## Dirty Dozen Attack Payloads (PlayerProfile + SurveyResponse)
1. Shadow field injection (`isAdmin: true`, `gems: 9999`) -> DENIED (`hasOnly`).
2. Cross-user profile read/write (`/players/victimUid` as `attackerUid`) -> DENIED (`isOwner`).
3. List query scraping `/players` -> DENIED (no `allow list`).
4. Unverified email write to `/players/{uid}` -> DENIED (`isVerified()`).
5. Poisoned userId/responseId (>128 chars or invalid chars) -> DENIED (`isValidId`).
6. Negative or overflow stats (`bestWave: -5`, `soloWins: 999999999`) -> DENIED (range checks).
7. Invalid map enum (`preferredMapId: "hacked_map"`) -> DENIED (`in [...]`).
8. Invalid/oversized `mapCleared` array (`["valley", "a", "b", "c"]` or `["bad"]`) -> DENIED (`size() <= 3 && hasOnly(...)`).
9. Mutating `ownerId` or `createdAt` during profile update -> DENIED (immutability checks).
10. Unauthenticated write -> DENIED (`request.auth != null`).
11. Invalid `funRating` or `suggestion.length > 400` on survey -> DENIED.
12. Private survey scraping via unscoped list query -> DENIED (`allow list` enforces `resource.data`).
