# Stackfort Survey — Security Specification (Phase 0)

## 1. Data Invariants
1. **Default Deny**: Every unmatched path denies both reads and writes.
2. **One Vote Per Verified Account**: Each document ID `responseId` in `/surveyResponses/{responseId}` MUST match `^[a-zA-Z0-9_\-]+$` (<= 128 chars), match `request.auth.uid`, and require `request.auth.token.email_verified == true`.
3. **Zero PII**: Survey documents never store emails, phone numbers, addresses, or OAuth metadata.
4. **Strict Schema & Bounds**:
   - Exact required/allowed keys (`hasAll` + `hasOnly`).
   - `displayName`: string, 1..28 chars.
   - `featureVotes`: list, 1..3 strings, all inside the 8-item roadmap allowlist.
   - `favoriteMode`: `'solo' | 'defender' | 'attacker' | 'spectator'`.
   - `nextMapVibe`: `'desert' | 'tundra' | 'volcano' | 'swamp'`.
   - `funRating`: integer `1..5`.
   - `suggestion`: string, 0..400 chars.
   - `visibility`: `'public' | 'private'`.
   - `createdAt == request.time` on create; immutable on update.
   - `updatedAt == request.time` on create & update.
5. **Public vs Private List Enforcement**: `allow list` evaluates `resource.data.visibility == 'public' || resource.data.authorId == request.auth.uid || isAdmin()`.
6. **Admin Moderation**: Only the verified publisher (`email == 'nouraei.muhammad@gmail.com' && email_verified == true`) can delete any response or read private responses; normal owners may delete only their own response.

## 2. The "Dirty Dozen" Attack Payloads
1. **Shadow Field Injection**: `{ ...valid, isAdmin: true }` -> DENIED (`hasOnly`).
2. **Identity Spoofing**: `authorId: "other-uid"` on `/surveyResponses/{myUid}` -> DENIED (`authorId == request.auth.uid`).
3. **Cross-User Overwrite**: Creating/updating `/surveyResponses/victimUid` as `attackerUid` -> DENIED (`responseId == request.auth.uid`).
4. **Unverified Email Write**: Valid payload with `email_verified: false` -> DENIED (`isVerified()`).
5. **Unauthenticated Write**: Valid payload with `request.auth == null` -> DENIED.
6. **Poisoned Document ID**: `/surveyResponses/` + 200-char junk ID -> DENIED (`isValidId`).
7. **Unbounded Feature Votes Array**: `featureVotes: ["new_towers", "new_maps", "hero_units", "coop_mode"]` (4 items) -> DENIED (`size() <= 3`).
8. **Arbitrary Feature Vote Value**: `featureVotes: ["hack_the_game"]` -> DENIED (`hasOnly(allowlist)`).
9. **Oversized Suggestion**: `suggestion: "x".repeat(401)` -> DENIED (`size() <= 400`).
10. **Invalid Rating Type / Range**: `funRating: 99` or `funRating: "five"` -> DENIED (`is int && >= 1 && <= 5`).
11. **Forged Timestamp / CreatedAt Mutation**: `createdAt` changed during update or not equal to `request.time` -> DENIED.
12. **Private Response Scraping**: Non-admin user listing `/surveyResponses` without `where('visibility', '==', 'public')` (includes private docs) -> DENIED (`allow list` checks `resource.data`).
