# Firestore Security Specification (Phase 0 TDD & Audit)

## 1. Data Invariants
1. **Strict Ownership Isolation:** Every document in `/users/{userId}/projects/{projectId}` and `/users/{userId}/conversations/{conversationId}` must belong exclusively to `request.auth.uid == userId`, with `ownerId == request.auth.uid` and `request.auth.token.email_verified == true`.
2. **ID & Path Integrity:** All path IDs (`userId`, `projectId`, `conversationId`) must match `^[a-zA-Z0-9_\-]+$` (1–128 chars) on single-document operations (`get`, `create`, `update`, `delete`), and `data.id` must equal the document ID.
3. **Strict Key & Size Enforcement:** Shadow fields are blocked via `hasAll` + `hasOnly`. Every string is strictly bounded (`name <= 200`, `folderName <= 200`, `description <= 2000`, `title <= 300`).
4. **Temporal & Immutable Fields:** `createdAt` must equal `request.time` on creation and remain immutable on update. `updatedAt` must equal `request.time` on both creation and update. `id` and `ownerId` are immutable.
5. **Query Enforcer:** `allow list` verifies `isOwner(userId) && resource.data.ownerId == request.auth.uid`.

## 2. The "Dirty Dozen" Payloads
1. **Unauthenticated Write:** `auth = null` attempting to create `/users/u1/projects/p1`.
2. **Unverified Email Write:** `auth = { uid: 'u1', token: { email_verified: false } }` attempting to create `/users/u1/projects/p1`.
3. **Cross-User Spoofing (Path Mismatch):** `auth.uid = 'u2'` writing to `/users/u1/projects/p1`.
4. **OwnerId Spoofing (Payload Mismatch):** `auth.uid = 'u1'` writing `ownerId: 'u2'` to `/users/u1/projects/p1`.
5. **Shadow / Ghost Field Injection:** Payload includes `isAdmin: true` or `isVerified: true`.
6. **ID Poisoning (Oversized / Invalid Chars):** `projectId` with spaces/special chars or > 128 chars.
7. **Denial-of-Wallet String Overflow:** `name` > 200 chars or `description` > 2000 chars.
8. **Type Confusion Attack:** `filesCount: "ten"` (string instead of int) or `isPinned: "yes"`.
9. **Forged Client Timestamp on Create:** `createdAt` set to past/future timestamp instead of `request.time`.
10. **Immutable Field Mutation on Update:** Attempting to modify `createdAt`, `ownerId`, or `id` during update.
11. **Unauthorized Field Mutation on Update:** Attempting to add or mutate unlisted keys outside `affectedKeys().hasOnly(...)`.
12. **Cross-User List / Read Scraping:** `auth.uid = 'u2'` attempting `get` or `list` on `/users/u1/projects`.
