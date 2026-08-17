# Destiny Protocol

Destiny Protocol is split into two independent TypeScript applications:

- `client` — React web application built with Vite and packaged for Android and iOS with Capacitor.
- `server` — Express API.

## Requirements

- Node.js 24 (pinned per project with Volta)
- Android Studio and a supported JDK for Android builds
- macOS with Xcode for iOS builds

## Client

```bash
cd client
npm install
npm run dev
```

Build and synchronize the native projects:

```bash
npm run build
npm run cap:sync
```

Open a native project:

```bash
npm run cap:open:android
npm run cap:open:ios
```

The iOS project is generated on every platform, but compiling it requires macOS and Xcode.

## Server

```bash
cd server
Copy-Item .env.example .env
npm install
npm run dev
```

The API defaults to `http://localhost:4000`; its health endpoint is `GET /api/health`.

## Android updates

The Android app checks the latest public release from `tarinagarwal/Destiny-Protocol` whenever the app starts or returns to the foreground. A newer release must:

1. Use a semantic tag such as `v1.0.1`.
2. Include an `.apk` release asset.
3. Have a version newer than `versionName` in `client/android/app/build.gradle` and a higher `versionCode`.

The app downloads the APK into its private cache. Android may require the user to grant Destiny Protocol permission to install unknown apps and always shows its system installation confirmation.
