# Install Alder Lane on Android (No PC · No USB Debugging)

This project includes a ready-to-build **Capacitor Android project** (`capacitor.config.json` + `android/`) and an automated **GitHub Actions cloud APK builder** (`.github/workflows/build-android-apk.yml`) so you can compile and install the APK directly from your Android phone's browser.

## Step-by-Step (Phone Only)

1. **Sync or Push this project to a GitHub repository**
   - From AI Studio / your project export, push or upload the repository to GitHub (make sure `.github/workflows/build-android-apk.yml`, `capacitor.config.json`, and `android/` are included).
2. **Run the Cloud APK Build on GitHub**
   - Open your GitHub repository in **Android Chrome**.
   - Tap the **Actions** tab → select **Build Android APK** → tap **Run workflow** (it also runs automatically on every push to `main`).
   - Wait ~3–4 minutes for the green checkmark.
3. **Download the APK Directly to Your Phone**
   - Go to the repository's **Releases** page → open **Alder Lane Android APK (Latest)** → tap **`AlderLane-Android.apk`** to download directly (no zip extraction needed!).
   - Alternatively, you can download `AlderLane-Android-APK` from the **Artifacts** section of the completed Actions run.
4. **Install on Android (No USB Debugging Needed)**
   - Tap the downloaded `AlderLane-Android.apk` file in Chrome or your **Files / Downloads** app.
   - If Android prompts for permission, tap **Settings** → enable **Allow from this source** for Chrome or Files → go back and tap **Install**.
   - Launch **Alder Lane** directly from your home screen!

## Android WebView & Graphics Notes

- Hardware acceleration (`android:hardwareAccelerated="true"`) is enabled in `android/app/src/main/AndroidManifest.xml` for smooth WebGL2 / Three.js rendering.
- Use **Pause → Settings → Graphics Quality** (`Performance` / `Balanced` / `High`) to match your phone's GPU and thermal envelope.
- Touch controls (left virtual analog joystick + right-side sprint, interact, jump, and camera buttons) are built in and active automatically on touch devices.
