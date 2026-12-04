# KalaSathi Mobile App (Capacitor: Android & iOS)

The KalaSathi mobile app packages the production `frontend/` React + TypeScript application inside a native Capacitor shell (`in.kalasathi.app`) for Android and iOS, connecting directly to the Spring Boot API.

## Prerequisites

- **Node.js 22+**
- **Android:** Android Studio + Android SDK (for APK/AAB builds)
- **iOS:** macOS + Xcode + CocoaPods (for IPA/App Store builds)

## 1. Install Mobile Dependencies (first time)

```powershell
npm --prefix frontend install @capacitor/core @capacitor/app @capacitor/status-bar @capacitor/splash-screen
npm --prefix frontend install -D @capacitor/cli @capacitor/android @capacitor/ios
```

## 2. Configure the Production API URL

Native WebViews cannot use relative `/api` routes. Set `VITE_API_URL` in `frontend/.env.production` (do not commit `.env*` files) to your HTTPS Spring Boot API URL, and include `capacitor://localhost` and `https://localhost` in `CORS_ORIGIN` on the Spring Boot server:

```env
VITE_API_URL=https://api.kalasathi.example.com/api
```

## 3. Add Native Platforms & Sync Build

```powershell
cd frontend
npx cap add android
npx cap add ios
npm run mobile:sync
```

## 4. Open Native IDE & Run

```powershell
# Android Studio
npm run mobile:android

# Xcode (macOS)
npm run mobile:ios
```
