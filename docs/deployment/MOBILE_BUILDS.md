# ENE Mobile Builds Guide (Capacitor Android & iOS)

ENE packages the exact same Phaser 3 / Vite production web bundle (`apps/game-client/dist`) using **Capacitor 9** (`com.ene.villa`).

## Android (Android Studio)

The Android project is initialized inside `apps/game-client/android/`.

1. Build the latest web client:
   ```bash
   npm run build:client
   ```
   *(For production, set `VITE_MULTIPLAYER_URL=wss://...` and `VITE_API_URL=https://...` before building!)*
2. Sync web assets into Android:
   ```bash
   cd apps/game-client && npx cap sync android
   ```
3. Open in Android Studio:
   ```bash
   npx cap open android
   ```
4. Wait for Gradle sync, pick an emulator or USB device, and click **Run** (or **Build → Build APK(s)** / signed App Bundle for Play Store).

### Recommended Android Manifest Check
- Landscape orientation works best for gameplay (`android:screenOrientation="sensorLandscape"` optional in `MainActivity`).
- Never ship `cleartext` HTTP in production; always point `VITE_MULTIPLAYER_URL` to `wss://`.

---

## iOS (Requires macOS + Xcode)

Because `pod install` and Xcode builds require macOS, iOS native project generation is skipped on Windows machines. When moving to a Mac:

1. Install Xcode + CocoaPods (`sudo gem install cocoapods` or `brew install cocoapods`).
2. Build and add the iOS platform:
   ```bash
   npm run build:client
   cd apps/game-client
   npx cap add ios
   npx cap sync ios
   npx cap open ios
   ```
3. Inside Xcode:
   - Set your Apple Developer **Signing Team** under **Signing & Capabilities**.
   - Confirm `capacitor://localhost` is listed in your server's `CORS_ORIGINS`.
   - Run on Simulator or physical iPhone and test safe areas, rotation, and Web Audio unlock on first tap.
