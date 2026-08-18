# Destiny Protocol

Destiny Protocol contains two TypeScript applications:

- `client` — React, Vite, Tailwind CSS, shadcn-style UI components, and Capacitor for Android/iOS.
- `server` — Express, MongoDB/Mongoose, JWT authentication, email OTP, Google identity verification, and KYC-gated routes.

## Requirements

- Node.js 24 (pinned to this repository through Volta metadata)
- JDK 21 and Android SDK for Android builds
- macOS with Xcode for iOS builds

## Configuration

Copy the example environment files before starting either application:

```powershell
Copy-Item server/.env.example server/.env
Copy-Item client/.env.example client/.env
```

The server requires `MONGODB_URI` and a production-safe `JWT_SECRET`. SMTP is already wired for email OTP; add the SMTP values when credentials are available. Without SMTP, development mode returns the OTP in the API response so the flow remains testable. DigiLocker uses Sandbox.co.in through `SANDBOX_API_KEY` and `SANDBOX_API_SECRET`; configure the public HTTPS return route with `DIGILOCKER_REDIRECT_URL`.

Google sign-in uses the same Web OAuth client ID in `server/.env` as `GOOGLE_CLIENT_ID` and in `client/.env` as `VITE_GOOGLE_CLIENT_ID`. In Google Cloud project `destiny-protocol-2026`, create:

- A Web OAuth client for server-side ID-token verification.
- An Android OAuth client with package `com.destinyprotocol.app` and the signing certificate SHA-1.
- An iOS OAuth client with bundle ID `com.destinyprotocol.app` before building on macOS.

## Development

```powershell
cd server
npm install
npm run dev
```

```powershell
cd client
npm install
npm run dev
```

The API defaults to `http://localhost:4000`; its health endpoint is `GET /api/health`.

The test API is deployed on Cloud Run at `https://destiny-protocol-api-526386645911.asia-south1.run.app`. Production client builds use this HTTPS endpoint by default, while Vite development continues to use the local API unless `VITE_API_URL` overrides it.

## Authentication flow

Email signup creates a MongoDB user, hashes the password, records an `account_created` activity, and sends a six-digit OTP. Password sign-in also requires a fresh, password-bound email OTP before the server issues a token. Capacitor stores the token in Android Keystore or iOS Keychain-backed secure storage.

Pending users first see a data-free Welcome screen, followed by the versioned DPDP consent notice. Acceptance is stored on the MongoDB user with the server timestamp, request IP, user agent, and notice version, plus a separate `consent_accepted` activity event. Returning users with saved consent resume directly at the DigiLocker stage.

DigiLocker verification is initiated exclusively by the server. Destiny opens the provider authorization URL in Capacitor's in-app browser, receives the HTTPS return, and resumes through the `destiny://kyc/complete` deep link. The server owns the provider session, fetches the consented Aadhaar XML only after success, persists only legal name, birth date, address, and the last four Aadhaar digits, then discards the source document. A separate `identity_verified` activity event records completion without putting Aadhaar data in the audit log.

Every protected application route passes through the server KYC guard. Until `kycStatus` is `verified`, the client shows mandatory onboarding and the API returns `KYC_REQUIRED` for gated routes.

## Android build

```powershell
cd client
npm run build
npx cap sync android
cd android
./gradlew assembleDebug
```

The debug APK is written to `client/android/app/build/outputs/apk/debug/app-debug.apk`.

## Android updates

The Android app checks the latest public release from `tarinagarwal/Destiny-Protocol` at startup and when it returns to the foreground. A newer release must:

1. Use a semantic tag such as `v1.1.0`.
2. Include an `.apk` release asset.
3. Have a newer `versionName` and a higher `versionCode` in `client/android/app/build.gradle`.

The app downloads the APK into private cache and launches Android's package installer. Android may first ask the user to allow Destiny Protocol to install unknown apps, and always shows the system installation confirmation.
