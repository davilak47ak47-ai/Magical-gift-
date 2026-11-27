# Moja App Security Specification & Hardening Plan

## 1. Data Invariants

1. **Strict UID Ownership**: All personal workspace documents (`/users/{userId}/private/{docId}`, `/users/{userId}/projects/{projectId}`, `/users/{userId}/contacts/{contactId}`, `/users/{userId}/savedLinks/{linkId}`, `/users/{userId}/mediaRefs/{mediaId}`) belong strictly to the authenticated, email-verified user whose `request.auth.uid == userId` AND `incoming().ownerUid == request.auth.uid` (or `incoming().uid == request.auth.uid` for `private/info`).
2. **Zero Cross-User Visibility**: No user A may `get`, `list`, `create`, `update`, or `delete` any document under `/users/{userB}`—not even `owner` via Firestore user collections.
3. **PII Split Isolation**: User email, display name, photo URL, and personal notification preferences live strictly inside `/users/{userId}/private/info` readable only by `userId`.
4. **Immutable Ownership & Creation Timestamps**: `ownerUid`/`uid` and `createdAt` cannot be changed after document creation (`incoming().ownerUid == existing().ownerUid && incoming().createdAt == existing().createdAt`).
5. **Server Timestamp Enforcement**: `createdAt` must equal `request.time` on `create`, and `updatedAt` must equal `request.time` on both `create` and `update`. Client-forged timestamps are rejected.
6. **Path ID Poisoning Prevention**: Every document ID path variable (`userId`, `projectId`, `contactId`, `linkId`, `mediaId`, `configId`) is bounded (`size() <= 128`) and matched against `^[a-zA-Z0-9_\-]+$` on single-document operations (`get`, `create`, `update`, `delete`), and must match the internal `id`/`uid` field.
7. **Schema & Shadow-Field Strictness**: Every `create` checks `keys().hasAll(...) && keys().hasOnly(...)` and every `update` branches cleanly via explicit allowed action paths using `incoming().diff(existing()).affectedKeys().hasOnly(...)`.
8. **Private Owner Controls Bootstrapping**: Only verified `davil.ak47ak47@gmail.com` (`request.auth.token.email_verified == true`) or a document present in `/admins/{uid}` is recognized as `isOwner()`. Client accounts cannot self-write `/admins/{uid}` or `/appConfig/{configId}`.
9. **Terminal Rule**: Global catch-all `match /{document=**} { allow read, write: if false; }` locks all unmatched paths.

---

## 2. The "Dirty Dozen" Attack Payloads (Expected: `PERMISSION_DENIED`)

1. **Cross-User Project Read**: Authenticated User B attempts `get(/users/userA/projects/proj_1)`.
2. **Cross-User Project Create / Spoofed `ownerUid`**: Authenticated User A writes to `/users/userA/projects/proj_1` with `{ ownerUid: "userB", ... }` or writes to `/users/userB/projects/proj_1`.
3. **Unverified Email Spoof Attack**: Attacker token has `email: "davil.ak47ak47@gmail.com"` with `email_verified: false` and attempts to write `/appConfig/public` or any user project.
4. **Privilege Escalation Self-Admin**: Authenticated User B attempts `setDoc(/admins/userB, { role: "owner" })`.
5. **Shadow Ghost Field Injection (`create`)**: Authenticated User A creates a project under `/users/userA/projects/proj_2` adding unexpected field `isVerified: true` or `adminOverride: true`.
6. **Shadow Ghost Field Injection (`update`)**: Authenticated User A updates a valid project modifying an undocumented key or mutating `ownerUid` / `createdAt`.
7. **Forged Client Timestamp**: Authenticated User A creates or updates a contact with `createdAt: Timestamp(2020-01-01)` or `updatedAt: Timestamp(2099-01-01)` instead of `serverTimestamp()`.
8. **ID Poisoning Payload**: Authenticated User A targets `/users/userA/projects/${"a".repeat(200)}` or `/users/userA/projects/bad..id`.
9. **String Resource Exhaustion ("Denial of Wallet")**: Authenticated User A writes a `notes` or `url` field exceeding `maxLength` (e.g., 5,000 chars in `savedLinks.url` or `contacts.notes`).
10. **PII Cross-Read**: Authenticated User B attempts `get(/users/userA/private/info)` or `list(/users/userA/private)`.
11. **Value Poisoning Type Mismatch**: Authenticated User A updates `savedLinks.title` with a boolean `true` or integer `123` instead of a string.
12. **Unauthenticated AppConfig Write / Unmatched Collection Probe**: Anonymous or unauthenticated caller writes `/appConfig/public` or any arbitrary `/secretLogs/item1` path.
