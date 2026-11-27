# Moja – The Magical Gift: Audit, Security Hardening, Photo Studio & Multi-User Platform Walkthrough

# Security Summary

## Threat Model & Assets Protected
- **Assets**: Multi-user account credentials (`scrypt` password hashes + TOTP secrets), session tokens (`mg_auth_sid`, `mg_creator_sid`, `mg_responder_sid`, `mg_unlock_*`), uploaded user media (`/api/media/*` & per-user Cloud Media Vault ownership records), personalized surprises (`./data/surprises/*.json`), two-way recipient responses, and owner/admin platform controls.
- **Threat Actors & Vectors**: Cross-site request forgery (CSRF), cross-tenant media/surprise tampering (IDOR), spoofed MIME uploads / polyglot binaries, path traversal (`../`) on storage endpoints, brute-force password/OTP/passcode guessing, unauthorized access to `passcode` or `private` surprises, XSS via unvalidated URLs or SVG/HTML injections, and stale client sessions after admin suspension or GDPR account erasure.

## Security Controls Implemented & Verified
1. **Password Hashing & Multi-Factor Authentication (`/server/accountStore.ts`)**:
   - Passwords hashed with Node `crypto.scrypt` using 16-byte per-user random salts and timing-safe comparison (`crypto.timingSafeEqual`).
   - Session tokens prefixed with `mgt_` generated from 32 cryptographically random bytes, stored hashed (`sha256Hex`) server-side, and delivered in `HttpOnly`, `SameSite=Lax` (or `SameSite=None; Secure; Partitioned` over HTTPS) cookies.
   - Optional RFC 6238 TOTP 2FA setup/verification (`/api/account/2fa/setup`, `/api/account/2fa/verify`, `/api/account/2fa/disable`) with 6-digit codes and time-window drift tolerance.
   - Time-bounded email verification and password reset OTP codes (`/api/auth/verify-email`, `/api/auth/forgot-password`, `/api/auth/reset-password`).
2. **CSRF Protection & Rate Limiting (`/server.ts`)**:
   - All `POST`, `PUT`, `PATCH`, and `DELETE` requests under `/api/*` pass through `passesCsrfCheck()`, requiring either matching `Origin` vs `Host` or the custom `X-Requested-With: MagicalGift` header.
   - Auth endpoints (`/api/auth/register`, `/api/auth/login`, `/api/auth/forgot-password`, `/api/auth/reset-password`, `/api/auth/resend-verification`, `/api/admin/claim-owner`) are protected by per-IP/route sliding-window rate limiters (`authRateLimiter`: 20 hits / 10 min); surprise passcode unlock attempts are throttled via `unlockRateLimiter` (25 hits / 10 min).
3. **Upload & Storage Security (`/server/surpriseStore.ts`, `/server/accountStore.ts`, `/server.ts`)**:
   - Strict MIME allowlist (`image/png`, `image/jpeg`, `image/webp`, `image/gif`, `video/mp4`, `video/webm`, `video/quicktime`, `audio/mpeg`, `audio/wav`, `audio/ogg`, `audio/mp4`, etc.) paired with binary **magic-byte header inspection** (`validateMediaMagicBytes`) rejecting spoofed files (e.g., plain text sent as `image/png` returns HTTP `400`).
   - Path containment enforced via strict filename regex (`MEDIA_FILENAME_REGEX`) + `resolveSafeChildPath()` preventing directory traversal.
   - Per-user Cloud Media Vault quota enforcement (`quotaMb`, clamped `[25, 5000]`) checked pre-write (`HTTP 413` on quota exceedance) and cross-user deletion blocked (`HTTP 403`).
   - Atomic file writes (`writeFile` temp + `rename`) and URL scheme sanitization (`isSafeHttpOrMediaUrl`) stripping `javascript:`, `data:text/html`, and unsafe protocols.
4. **Gift Privacy & Owner Admin Access Control (`/server.ts`, `/server/surpriseStore.ts`)**:
   - Surprises support `public-link`, `passcode`, and `private` visibility modes. `GET /api/surprises/:id` returns HTTP `423` with zero private content (`messages`, `subtitle`, media) for locked passcode gifts and HTTP `403` for `private` gifts unless authorized via `mg_unlock_<id>` cookie or verified creator ownership.
   - First-run owner claim (`/api/admin/claim-owner`) locks once any owner exists (`HTTP 409` on subsequent claim attempts).
   - Admin status changes (`suspended` / `revoked`) immediately revoke/invalidate all active user sessions on the next request (`HTTP 401`).
   - All runtime API responses obey strict security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy`, `Cross-Origin-Resource-Policy: same-origin` on media).
5. **Privacy, Cookies, GDPR & CCPA Compliance (`/server.ts`, `/src/components/PrivacyComplianceModal.tsx`, `/src/components/PrivacyConsentBanner.tsx`, `/src/components/ClientAccountModal.tsx`)**:
   - Full GDPR JSON data export (`GET /api/account/export` returning `account`, `mediaVault`, `surprises`, and `responses`).
   - Password-confirmed permanent account deletion (`POST /api/account/delete`) purging user account record, active auth sessions, owned Cloud Media Vault binaries (`404` on subsequent `/api/media/:filename`), and disconnecting/scrubbing owned surprises.
   - Granular cookie consent banner & Do-Not-Sell / CCPA / Privacy Policy modal with persistent user preference synchronization.
6. **Dependency Audit**:
   - `bun audit` completed with **0 critical** and **0 high** vulnerabilities (**2 moderate** build-time transitive advisories in `glob` / `minimatch` inside `@capacitor/cli` and `vite-plugin-pwa`, not exposed in runtime Express request paths).

---

## PoC Verification

### 1. Build, Type-Check & Unit Test Verification
- `compile_applet` (`vite build` + client assets): **PASSED** (`dist/` + `dist/sw.js` PWA service worker generated).
- `lint_applet` (`tsc --noEmit`): **PASSED (0 TypeScript errors)**.
- Full unit test suite (`npx tsx --test src/utils/giftLogic.test.ts src/utils/photoEditorEngine.test.ts server/surpriseStore.test.ts server/accountStore.test.ts`): **36 passed, 0 failed** covering:
  - Server surprise & response ownership, slug allocation, custom sections, 3D studio config, and safe defaults.
  - Account `scrypt` authentication, TOTP 2FA, password reset, per-user media quotas, and permanent GDPR deletion (`server/accountStore.test.ts`).
  - Photo Studio 14 filters (`PHOTO_FILTERS`), pixel adjustment recipes, B&W luminance, Warm/Cool channel shifts, 3x3 sharpness convolution, and oriented crop/rotation dimensions (`src/utils/photoEditorEngine.test.ts`).
  - Universal media URL resolver, backup/restore merging, step reordering, audio/video mime validators, and exclusive media coordinator (`src/utils/giftLogic.test.ts`).

### 2. Live HTTP End-to-End Verification (`NODE_ENV=production`)
Executed against a live Express server bound on `127.0.0.1` (`createAppServer({ dataDir })` in an isolated temporary directory) via `npx tsx`:
- **CSRF Guard**: Mutation without `X-Requested-With: MagicalGift` or matching `Origin` rejected (`403`).
- **Health, Status & Distribution**: `GET /api/health` (`200`), `GET /api/app-status` (`200`, `ownerConfigured: false`), and permanent `GET /install` (`200`) verified.
- **First-Run Owner Claim**: `POST /api/admin/claim-owner` (`201`, `role: 'owner'`), followed by duplicate claim blocked (`409`).
- **Registration & Email OTP**: `POST /api/auth/register` (`201`) + `POST /api/auth/verify-email` using `verificationPreviewCode` (`200`, `emailVerified: true`).
- **Media Upload Magic-Byte Validation & Cross-Tenant Isolation**: Plaintext masquerading as `image/png` rejected (`400`); valid PNG binary accepted (`201`, `mediaId`, `mediaUrl`); cross-user `DELETE /api/my-media/:mediaId` rejected (`403`).
- **Quota Enforcement**: Admin updates user quota to `25 MB` floor (`PATCH /api/admin/users/:id` -> `200`); subsequent `26 MB` PNG upload rejected (`413`).
- **Passcode Surprise Gating**: Created surprise with `privacy.mode = 'passcode'` (`201`). Anonymous `GET /api/surprises/:slug` returned `423` with zero leak of `welcome.subtitle` or `messages`; wrong passcode unlock rejected (`403`); valid passcode unlock issued `mg_unlock_*` session cookie (`200`), permitting subsequent unlocked `GET /api/surprises/:slug` (`200`).
- **GDPR Export, Admin Suspension & Account Erasure**: `GET /api/account/export` returned complete JSON bundle (`account.email`, `mediaVault`, `surprises`); `PATCH /api/admin/users/:id` (`suspended`) immediately invalidated Bob's session (`GET /api/my-media` -> `401`); `POST /api/account/delete` scrubbed Alice's session (`user: null`) and deleted Alice's uploaded media (`GET /api/media/...` -> `404`).
- Result: **`E2E_HTTP_VERIFICATION_PASSED` (Exit Code 0)**.

---

## Feature & Architecture Overview
- **Photo Editing Studio (`/src/utils/photoEditorEngine.ts`, `/src/components/PhotoEditorModal.tsx`)**: 14 filters (`Original`, `Natural Glow`, `Warm Sunlight`, `Vintage Film`, `Golden Hour`, `Soft Pastel`, `Vibrant Pop`, `Cinema Tone`, `Cool Mist`, `Sunset Rose`, `Retro Fade`, `Dramatic Dark`, `Black & White`, `HDR Crisp`), intensity slider, Light/Color adjustments (`brightness`, `contrast`, `highlights`, `shadows`, `saturation`, `temperature`, `sharpness`, `vignette`, `blur`), crop aspect presets (`free`, `1:1`, `4:3`, `16:9`, `3:4`), rotate, flip, and straighten, wired cleanly into custom sections, messages, and main photo galleries.
- **Camera & Video Studio (`/src/components/CameraVideoStudioModal.tsx`)**: Real browser camera preview on explicit user action with all 14 live CSS-equivalent filters, before/after capture, and seamless handoff to Photo Studio.
- **Premium Photo Viewer (`/src/components/PhotoLightboxModal.tsx`)**: Customizable backdrop modes (dark, solid, linear gradients, ambient floating particles), touch swipe navigation, pan/zoom, thumbnail strip, and direct edit shortcut.
- **Multi-User Platform, Owner Admin & Distribution (`/src/components/ClientAccountModal.tsx`, `/src/components/OwnerAdminModal.tsx`, `/src/components/MojaDistributionView.tsx`, `/server/androidZip.ts`)**: Client self-service accounts, Cloud Media Vault usage meter, Owner Admin dashboard (analytics, quota & suspension controls, maintenance/announcement banners), permanent `/install` hub with QR sharing, PWA install prompt, Apple/Android App Links well-known endpoints, and downloadable pre-configured Android Studio Capacitor ZIP export (`/api/android-project.zip`).
