# ═══════════════════════════════════════════════════════════════
# 🤖 JEPABOTS — Quick Commands Reference
# ═══════════════════════════════════════════════════════════════

# ──────────────────────────────────
# 📋 PREREQUISITES
# ──────────────────────────────────

# Install Node.js 18+
#   → https://nodejs.org

# Install Android Studio
#   → https://developer.android.com/studio
#   → SDK Manager: Install Android SDK 33+
#   → Set ANDROID_HOME environment variable:
export ANDROID_HOME=$HOME/Android/Sdk        # Linux
# export ANDROID_HOME=~/Library/Android/sdk   # macOS
# set ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk # Windows

# Install Java JDK 17
#   → https://adoptium.net/


# ──────────────────────────────────
# 🚀 FULL SETUP (run once)
# ──────────────────────────────────

# 1. Create project
npm create vite@latest jepabots-playground -- --template react
cd jepabots-playground

# 2. Install deps
npm install
npm install @capacitor/core @capacitor/cli
npm install @capacitor/android @capacitor/app
npm install @capacitor/haptics @capacitor/status-bar @capacitor/splash-screen

# 3. Copy files from Claude output:
#    - JepaBotsPlayground.jsx → src/JepaBotsPlayground.jsx
#    - storage.js             → src/storage.js
#    - Update main.jsx        (import storage + component)
#    - Update index.html      (viewport meta)
#    - Update vite.config.js  (base: './')
#    - Create capacitor.config.ts


# ──────────────────────────────────
# 🖥️  DEV (browser)
# ──────────────────────────────────

npm run dev
# → Opens at http://localhost:3000
# → Hot reload enabled
# → Test on phone: use your local IP (e.g. http://192.168.1.X:3000)


# ──────────────────────────────────
# 📱 BUILD APK
# ──────────────────────────────────

# Step 1: Build web
npm run build

# Step 2: Add Android (first time only)
npx cap add android

# Step 3: Sync web → Android
npx cap sync

# Step 4a: Open in Android Studio (GUI)
npx cap open android
# → Build → Build Bundle/APK → Build APK

# Step 4b: OR build from terminal (no GUI needed)
cd android
./gradlew assembleDebug

# APK location:
#   android/app/build/outputs/apk/debug/app-debug.apk

# For release APK (signed):
./gradlew assembleRelease
# → Needs signing config in android/app/build.gradle


# ──────────────────────────────────
# 🔄 UPDATE CYCLE (after code changes)
# ──────────────────────────────────

npm run build          # Rebuild web
npx cap sync           # Sync to Android
npx cap open android   # Open in studio
# OR
cd android && ./gradlew assembleDebug  # CLI build


# ──────────────────────────────────
# 📱 INSTALL ON DEVICE
# ──────────────────────────────────

# Via ADB (USB debugging enabled):
adb install android/app/build/outputs/apk/debug/app-debug.apk

# Or transfer the .apk file to your phone and install it


# ──────────────────────────────────
# 🔧 OPTIONAL: Live reload on device
# ──────────────────────────────────

# In capacitor.config.ts, add:
#   server: {
#     url: 'http://YOUR_LOCAL_IP:3000',
#     cleartext: true
#   }
# Then: npm run dev + npx cap run android


# ──────────────────────────────────
# 🌐 OPTIONAL: .NET Backend API
# ──────────────────────────────────

# Create .NET WebAPI project alongside:
dotnet new webapi -n JepaBotsApi
cd JepaBotsApi

# Add CORS in Program.cs:
# builder.Services.AddCors(options => {
#     options.AddDefaultPolicy(policy => {
#         policy.AllowAnyOrigin().AllowAnyMethod().AllowAnyHeader();
#     });
# });

# Add proxy in vite.config.js:
# server: {
#   proxy: { '/api': 'http://localhost:5000' }
# }

dotnet run
# → API at http://localhost:5000


# ──────────────────────────────────
# 📁 FINAL PROJECT STRUCTURE
# ──────────────────────────────────

# jepabots-playground/
# ├── android/                    ← Capacitor Android project
# │   ├── app/
# │   │   ├── build/outputs/apk/  ← APK output
# │   │   └── src/main/
# │   └── gradlew
# ├── dist/                       ← Built web files
# ├── src/
# │   ├── JepaBotsPlayground.jsx  ← Main component (from Claude)
# │   ├── storage.js              ← localStorage polyfill
# │   └── main.jsx                ← Entry point
# ├── capacitor.config.ts
# ├── index.html
# ├── package.json
# └── vite.config.js
