# Student mobile plan

## Current state (Phase 1 — shipped)

The student portal is a responsive web app. Phase 1 adds an installable **student PWA**:

- `public/student-manifest.webmanifest` — name, icon, `start_url: /student`, `display: standalone`.
- `public/icons/student-icon-192.png` and `student-icon-512.png` — install icons.
- `public/sw.js` — caches only the app shell (login/student pages, assets, manifest, icons).
- `public/student.html` links the manifest/theme/icon; `public/assets/student.js` registers the worker.

Students open the portal in Chrome/Safari and choose **Add to Home Screen**. It opens in a standalone window
without an app store. The existing session cookie, student API, 2FA-free student login and release rules are unchanged.

**Hard rule:** the service worker never caches `/api/*`, `/healthz`, `/admin`, `/reset-password`, `/verify-email`
or any URL with a query string. Grade responses are fetched live and are never stored offline.

## What the PWA does not do

- No APK/IPA, no Play Store/App Store listing, no push notifications.
- No offline grades. If the server is unreachable, the shell opens but grade requests fail.
- No native camera/contacts/file integration. Printing uses the existing browser print sheet.
- iOS background/push behaviour is limited compared with a native app.
- Installation depends on HTTPS (or `localhost` during development). A real certificate is strongly preferred;
  asking families to trust an internal CA on personal phones is a deployment blocker for a wider rollout.

## Phase 2 — APK/IPA via Capacitor (not started)

This is the path if the school needs a downloadable app like KARA-OKAY, but it is still the existing web UI in a
native WebView. It needs more than a manifest because the WebView origin differs from the portal origin, so the
current `SameSite=Strict` cookie and same-origin CSRF check will block plain API calls.

### Required changes

1. **Mobile auth API** (student role only):
   - `POST /api/mobile/login` — same generic errors and lockout as `/api/login`; returns an opaque token,
     expiry, role and `mustChangePassword`. No student ID is accepted from the client.
   - `GET /api/mobile/me`, `POST /api/mobile/logout`, and optionally `POST /api/mobile/refresh`.
   - Reuse `GET /api/student/grades`; accept `Authorization: Bearer <token>` on student routes.
   - Store token hashes in a `mobile_tokens` table (or add a `kind` to `sessions`) with expiry, revocation,
     creation IP and last-used time.
   - Revoke mobile tokens on password reset, account disable and "sign out everywhere".
   - Students have no 2FA and no self-service email recovery, so mobile login remains password-only unless that
     policy changes.
2. **Token storage in the app:** Android Keystore / iOS Keychain. Never `localStorage`, never bundled in source,
   never logged. Add a short-lived access token plus an opt-in refresh token; keep refresh rotation and reuse
   detection if refresh is added.
3. **API hardening:** rate limits for mobile login, bearer parsing on only the student routes, `Cache-Control:
   no-store` on grade responses, certificate pinning only if the school can operate it safely, and tests for
   expiry, revocation, role isolation and unreleased-grade nulling.
4. **Capacitor wrapper:** `@capacitor/core`, `@capacitor/cli`, `@capacitor/android`, `@capacitor/ios`; a
   `capacitor.config` with the HTTPS portal URL. During development the WebView loads the live site; a bundled
   build would need a separate static release pipeline and still calls the same API.
5. **Distribution:** signing keys held by the school, version/code bump process, APK sideload or store review,
   privacy policy/URL, and an update channel. Sideloading avoids store review but puts update responsibility on
   the school. Internal-CA TLS makes both paths painful; use a real certificate if personal devices are involved.
6. **Offline posture:** cache only the shell and static assets. Do not persist grades, tokens in plaintext, or
   screenshots of grade screens. Consider blocking screenshots on the grade view only after a privacy review.

### Effort

Medium-to-high: backend token API + tests, Capacitor project, signing/distribution, and a security/privacy review
before release. It is a real app release, not just a frontend tweak.

## Phase 3 — native student UI (only if Phase 2 is insufficient)

React Native or Flutter would give better native UX and OS integration, but it is a second client with its own
API consumer, accessibility work, release pipeline and maintenance. It is justified only if the school needs
features the WebView cannot provide ( richer notifications, deep OS integration, fully offline behaviour with an
approved data policy). The token API from Phase 2 is reused.

## Decision gates before Phase 2

1. Measure PWA adoption for one term; confirm families actually need an installed APK.
2. Owner approves the mobile token API and the token-storage/revocation design.
3. School IT confirms a real HTTPS certificate, signing keys and a distribution method.
4. Independent security review covers the new auth surface.
5. Registrar/privacy sign-off covers installed-app access to published grades.

Until those gates pass, keep the PWA as the supported student mobile experience.
