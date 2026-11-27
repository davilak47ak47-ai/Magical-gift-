# Building & Installing the Moja Android App (Android 14 / Infinix & All Android Phones)

## Why isn't a binary `.apk` pre-compiled inside this web container?
This cloud workspace runs a Node.js Linux environment without a Java JDK (`java`), Android SDK, or Gradle build toolchain installed. Rather than shipping a broken or placeholder binary, Moja App includes:
1. A **complete Capacitor Android project** (`/android/`) configured for **Android 14 (compileSdk 34 / targetSdk 34, minSdk 24)** with Camera, Microphone, Audio/Storage, and Internet permissions.
2. **Instant Phone Install (PWA)**: Tap **Install App on Phone** in Android Chrome or Edge to run Moja full-screen right away without waiting for Gradle!
3. **One-Click Android Project ZIP** via the top **Get Android App** studio modal (`GET /api/android-project.zip`) with your custom App Name, Package ID, and Server URL pre-configured.
4. A ready-to-run **GitHub Actions APK Builder** (`.github/workflows/build-android-apk.yml`) that compiles `app-debug.apk` in the cloud if you push the downloaded project to GitHub.

---

## Option A — Instant Home-Screen App on Infinix / Android (Zero Tools Required)
1. Open your Moja App URL in **Google Chrome** on your Android phone.
2. Tap the **3-dot menu** -> **Add to Home screen** / **Install app**.
3. Moja App installs with its gold-and-burgundy gift icon and works cleanly with Camera, Microphone, and local project auto-saves.

---

## Option B — Compile the Signed / Debug `.apk` Locally (Windows / macOS / Linux)
1. Download the **Moja Android Studio Project (.zip)** from **Get Android App** in Moja App and extract it.
2. Install **Android Studio** (includes Android SDK API 34 & Java 17) and **Node.js 20+**.
3. Open a terminal inside the extracted folder and run:
   ```bash
   npm install
   npm run build
   npx cap sync android
   ```
4. To build an installable APK from terminal:
   ```bash
   cd android
   ./gradlew assembleDebug
   ```
   *(On Windows PowerShell use `.\gradlew.bat assembleDebug`)*
   Your APK is generated at:
   `android/app/build/outputs/apk/debug/app-debug.apk`
5. Or open the `android/` folder in **Android Studio** -> **Build** -> **Generate Signed Bundle / APK...** -> choose **APK** -> create or select your keystore -> **Release**.

---

## Option C — Compile APK Automatically on GitHub (No Android Studio Needed)
1. Unzip the downloaded Android project and upload it to a GitHub repository.
2. Open the **Actions** tab on GitHub -> run **Build Android APK (Moja - The Magical Gift)**.
3. Download the compiled `Moja-Magical-Gift-APK` artifact containing `app-debug.apk`.

---

## Installing Privately on Android 14 / Infinix Phones
1. Copy `app-debug.apk` (or signed `app-release.apk`) to your phone's **Downloads** folder.
2. Open the Infinix **Files** app -> tap the `.apk` file.
3. If prompted: tap **Settings** -> toggle **Allow from this source** for the Files app.
4. Tap **Install**. (If Google Play Protect asks, choose **Install anyway** for private personal builds).
5. Launch **Moja – The Magical Gift**, grant Camera/Microphone only when recording videos or voice notes, and share `/g/<slug>` surprise links — recipients can always open gift links directly in their web browser without installing the Android app!
