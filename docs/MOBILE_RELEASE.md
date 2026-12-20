# Medilo — Android APK & Web PWA Release Guide

## 1. Primary Mobile Target — Android Preview APK (`com.medilo.app`)

Medilo ships a standalone **Android-only** Expo SDK 58 app inside `/mobile`, strictly isolated from root `package.json` `workspaces` so the Cloud Run web/API publish artifact stays small (`frontend/.next` ≈ **4.6 MB**).

- **Application ID:** `com.medilo.app` (provisional for hackathon distribution; unverified for Play Store)
- **Expo SDK:** **SDK 58** (`expo ~58.1.4`, Expo Router, React 19.3.1, React Native 0.89.1)
- **Live API Endpoint:** `https://medilo-678728763778.asia-southeast1.run.app` (no localhost or LAN IPs)
- **Distribution:** **Android `preview` APK only** (`internal` distribution via EAS Build)
- **Maps & Keys:** Zero paid Google Maps SDK or API keys. Directions open free OpenStreetMap directions URLs (`https://www.openstreetmap.org/directions?...`) directly in the browser.
- **Sessions:** `jose` Bearer JWT stored in Android Keystore via `expo-secure-store` (`X-Client-Type: mobile`). Admin credentials are never embedded in the app.
- **Voice / Native Extras:** `expo-speech-recognition` is intentionally excluded in Phase 1 (APK-only, incompatible with Expo Go; planned as a guarded enhancement in Phase 2+).
- **Out of scope (per Phase 1 decision `D-011`):** iOS native build/permissions and Expo Go QR / EAS Update distribution.

### Copy-Paste PowerShell Commands to Build the Android Preview APK

Run these from the repository root on Windows PowerShell (requires a free Expo account for EAS cloud build):

```powershell
# 1. Enter isolated mobile directory and install dependencies
Set-Location mobile
npm install

# 2. Validate Expo config and TypeScript types
npx expo-doctor
npx tsc --noEmit

# 3. Install EAS CLI globally (skip if already installed) and sign in
npm install -g eas-cli
eas login

# 4. Initialize EAS project link once (accept linking to your Expo account)
#    Update extra.eas.projectId if prompted — do not commit personal tokens.
eas build:configure -p android

# 5. Build the installable Android preview APK (internal distribution)
eas build -p android --profile preview
```

When the build completes, EAS prints a **direct `.apk` download link and QR code** usable on any Android phone (enable "Install unknown apps" for the browser when sideloading). Paste that download link into `docs/SUBMISSION.md`.

### Local Dev Check (Optional)

```powershell
Set-Location mobile
npx expo start --android
```

## 2. iPhone / Universal Fallback — Installable Web PWA

For iPhone users and judges without sideloading an APK, Medilo ships as an installable Progressive Web App (`frontend/src/app/manifest.ts` + `frontend/public/sw.js`):

- **Android (Chrome / Edge):** Open `https://medilo-678728763778.asia-southeast1.run.app` → tap **Install App** (or browser menu → **Add to Home screen / Install app**).
- **iOS (Safari):** Open `https://medilo-678728763778.asia-southeast1.run.app` → tap **Share** → **Add to Home Screen**.
- **Offline safety:** `/offline-emergency.json` (`108` / `112` / `104` / `14416` / `1098` helplines and red-flag guidance) and shell routes remain reachable offline. Auth, Care Plan, and Admin endpoints are never cached.
