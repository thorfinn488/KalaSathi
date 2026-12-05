# KalaSathi Mobile

KalaSathi uses Capacitor to package the existing React/Vite frontend (`frontend/`) for Android and iOS. The app talks to the existing API; it does not duplicate server-side business logic. Android and iOS projects already exist under `frontend/`.

## Requirements

- Node.js 22+
- Android builds: Android Studio/SDK and JDK 21+
- iOS builds: macOS, Xcode, and CocoaPods

## Configure a mobile build

Install the committed dependencies:

```powershell
npm ci --prefix frontend
```

Copy `frontend/.env.example` to an untracked environment file such as `frontend/.env.production`. Set these values for the target environment:

```env
VITE_API_URL=https://your-api-host.example/api
VITE_APP_URL=https://your-app-host.example
VITE_APP_LINK_HOST=your-app-host.example
```

The API and app URLs must be HTTPS. `VITE_APP_LINK_HOST` is a host name without a scheme and must match `VITE_APP_URL`. Never commit credentials or environment files. The repository currently has both `backend/` and `server/`; confirm which deployed API is canonical before configuring a release. Include `capacitor://localhost` and `https://localhost` in its CORS allowlist (iOS and Android origins).

## Build and run

From the repository root:

```powershell
npm run build --prefix frontend
npm run test --prefix frontend
npm run test:ui --prefix frontend
npm run mobile:sync --prefix frontend
```

Android debug APK:

```powershell
cd frontend\android
.\gradlew.bat assembleDebug
```

Open the native projects in Android Studio or Xcode with:

```powershell
npm run mobile:android --prefix frontend
npm run mobile:ios --prefix frontend
```

iOS device builds and signing require macOS/Xcode. `npx cap sync` copies the built web assets and registers the native plugins.

## Mobile behavior and security

- Native sessions use Keychain/Keystore-backed storage; the web build uses browser storage. Biometric unlock is opt-in and uses the operating system prompt. Logout clears the saved token and biometric preference.
- The native shell handles network status, offline/retry messaging, pull-to-refresh, Android back navigation, same-domain navigation, and external HTTPS links in the system browser.
- Product links use `VITE_APP_URL`; image sharing downloads only from the configured API/app hosts and then opens the native share sheet.
- HTTPS is enforced for native API calls. Android cleartext traffic and iOS arbitrary loads are disabled.
- Images selected by existing upload inputs use the platform file/photo picker. Product images shared from the app are staged in the app cache.
- Static web assets are bundled into the native app. Account and marketplace data still require a network connection.
- No certificate pinning is configured; the team does not currently have a documented certificate rotation process.

## CI

`.github/workflows/mobile-build.yml` type-checks/tests the frontend and builds an Android debug APK and an unsigned iOS Simulator app on pushes and pull requests to `main`. It is a build-verification workflow, not a signed release or store-upload workflow. It uses reserved `.invalid` hosts and does not access production.

## Store listing draft

- **Name:** KalaSathi
- **Subtitle:** Discover Indian Craft
- **Description:** Discover handcrafted products from India's artisan communities. Explore craft clusters, learn about product provenance, connect with makers, and request samples or wholesale proposals through KalaSathi.
- **Keywords:** Indian crafts, artisan, handmade, heritage, GI products, handicrafts, marketplace
- **Screenshots to prepare:** marketplace, product detail/provenance, cluster map, sign-in, artisan dashboard, buyer opportunity/quote flow. Capture current iPhone and iPad sizes and representative Android phone/tablet sizes in both light and dark appearance.
- **Support URL, privacy-policy URL, age rating, review demo account:** required from the app owner; not currently configured.

## Data/privacy inventory to verify for store forms

The app sends account and business information (such as name, phone number, role, email or company details when provided), authentication requests, product/catalogue data, uploaded craft images, and marketplace/order/quote actions to the configured API. Session tokens are stored in platform secure storage on native devices. Shared image files are temporarily held in the app cache. The app does not read contacts or device location, and biometric templates remain under operating-system control.

The app currently does not initialize native analytics, crash reporting, or push registration; `VITE_SENTRY_DSN` alone is not an integration. Confirm backend retention, processors, deletion behavior, and consent requirements before completing App Store privacy or Google Play Data Safety declarations.

## Release blockers and risks

1. **Production ownership/configuration:** provide the canonical API endpoint, app domain, iOS Team ID, and Android signing certificate fingerprint. Universal Links/App Links need AASA and `assetlinks.json` association files for that owned domain.
2. **Push delivery:** Firebase/APNs project configuration and a backend device-registration plus notification-delivery API are not present. The push plugin is installed but is not registered or requested at runtime.
3. **Analytics/crash reporting:** choose the provider, provide its public project configuration/DSN, and approve a consent flow before enabling collection.
4. **Separate staging identity:** the current native application ID is `in.kalasathi.app`; staging bundle/application IDs and native build flavors are not configured.
5. **Signed store releases:** signing credentials, App Store Connect/TestFlight access, Play Console access, and secure CI secrets are not available. The workflow intentionally does not sign, publish, or upload builds.
6. **Device validation:** run the manual matrix on iOS 16+ and Android 12+ phones/tablets, including large system text and both themes. This Windows environment cannot build or run Xcode/iOS.
7. **Store policy:** supply final privacy/support URLs, data-retention details, a review account if required, and store screenshots. A web wrapper needs meaningful native value; the current native foundations are secure storage/biometrics, offline handling, deep-link groundwork, and file sharing, but store acceptance is not guaranteed.

## Manual release checklist

- Verify clean-checkout frontend tests/build and both native platform builds.
- Test login/session restore, biometric opt-in/disable, logout, offline retry, Android back, product sharing, file/photo selection, and deep links.
- Validate all mobile API/media requests use HTTPS and only owned app domains are associated with the installed app.
- Complete privacy labels/Data Safety, store copy/assets, review notes, signing, staged rollout, and rollback procedures.
