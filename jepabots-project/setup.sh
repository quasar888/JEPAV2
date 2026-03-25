#!/bin/bash
# ═══════════════════════════════════════════════════════════════
# 🤖 JEPABOTS PLAYGROUND — Full Project Setup
# From Vite React → Android APK (Capacitor)
# ═══════════════════════════════════════════════════════════════
#
# PREREQUISITES:
#   - Node.js 18+ (https://nodejs.org)
#   - Android Studio + SDK (for APK build)
#   - Java JDK 17+
#
# RUN:  chmod +x setup.sh && ./setup.sh
# ═══════════════════════════════════════════════════════════════

set -e
echo "🤖 JepaBots Playground — Project Setup"
echo "═══════════════════════════════════════"

# ──────────────────────────────────
# STEP 1: Create Vite + React project
# ──────────────────────────────────
echo ""
echo "📦 Step 1: Creating Vite + React project..."
npm create vite@latest jepabots-playground -- --template react
cd jepabots-playground

# ──────────────────────────────────
# STEP 2: Install dependencies
# ──────────────────────────────────
echo ""
echo "📦 Step 2: Installing dependencies..."
npm install

# Capacitor for APK
npm install @capacitor/core @capacitor/cli
npm install @capacitor/android @capacitor/app @capacitor/haptics
npm install @capacitor/status-bar @capacitor/splash-screen

# ──────────────────────────────────
# STEP 3: Clean default files
# ──────────────────────────────────
echo ""
echo "🧹 Step 3: Cleaning default files..."
rm -f src/App.css src/App.jsx src/index.css

# ──────────────────────────────────
# STEP 4: Write main entry files
# ──────────────────────────────────
echo ""
echo "✍️  Step 4: Writing project files..."

# ── main.jsx ──
cat > src/main.jsx << 'MAINEOF'
import React from 'react'
import ReactDOM from 'react-dom/client'
import JepaBotsPlayground from './JepaBotsPlayground'

// Global styles
const style = document.createElement('style')
style.textContent = `
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  html, body, #root {
    width: 100%; min-height: 100vh; height: 100%;
    background: #0a0a12; overflow-x: hidden;
    -webkit-tap-highlight-color: transparent;
    -webkit-user-select: none; user-select: none;
  }
  body { overscroll-behavior: none; }
`
document.head.appendChild(style)

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <JepaBotsPlayground />
  </React.StrictMode>
)
MAINEOF

echo "  ✅ src/main.jsx"

# ── index.html ──
cat > index.html << 'HTMLEOF'
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
    <meta name="theme-color" content="#0a0a12" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
    <title>JepaBots Playground</title>
    <link rel="icon" type="image/svg+xml" href="/vite.svg" />
    <style>
      body { background: #0a0a12; margin: 0; }
    </style>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.jsx"></script>
  </body>
</html>
HTMLEOF

echo "  ✅ index.html"

# ── vite.config.js ──
cat > vite.config.js << 'VITEEOF'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  base: './',  // Important for Capacitor
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
    minify: 'terser',
    target: 'es2020',
  },
  server: {
    port: 3000,
    host: true,  // Expose to network for mobile testing
  }
})
VITEEOF

echo "  ✅ vite.config.js"

echo ""
echo "📋 Step 5: Copy JepaBotsPlayground.jsx into src/"
echo "   → Place the component file at: src/JepaBotsPlayground.jsx"
echo "   (The artifact file from Claude)"
echo ""

# ──────────────────────────────────
# STEP 5: Storage polyfill for native
# ──────────────────────────────────
cat > src/storage.js << 'STORAGEEOF'
// Storage polyfill — uses localStorage for native/web builds
// (Replaces Claude artifact's window.storage API)

const StorageAPI = {
  async get(key) {
    try {
      const val = localStorage.getItem(`jepabots_${key}`);
      return val ? { key, value: val } : null;
    } catch {
      return null;
    }
  },

  async set(key, value) {
    try {
      localStorage.setItem(`jepabots_${key}`, value);
      return { key, value };
    } catch {
      return null;
    }
  },

  async delete(key) {
    try {
      localStorage.removeItem(`jepabots_${key}`);
      return { key, deleted: true };
    } catch {
      return null;
    }
  },

  async list(prefix = '') {
    try {
      const keys = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k.startsWith('jepabots_')) {
          const cleanKey = k.replace('jepabots_', '');
          if (!prefix || cleanKey.startsWith(prefix)) {
            keys.push(cleanKey);
          }
        }
      }
      return { keys };
    } catch {
      return { keys: [] };
    }
  }
};

// Mount globally
if (typeof window !== 'undefined') {
  window.storage = StorageAPI;
}

export default StorageAPI;
STORAGEEOF

echo "  ✅ src/storage.js"

# ── Update main.jsx to import storage ──
cat > src/main.jsx << 'MAIN2EOF'
import React from 'react'
import ReactDOM from 'react-dom/client'
import './storage'  // Initialize storage polyfill
import JepaBotsPlayground from './JepaBotsPlayground'

const style = document.createElement('style')
style.textContent = `
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  html, body, #root {
    width: 100%; min-height: 100vh; height: 100%;
    background: #0a0a12; overflow-x: hidden;
    -webkit-tap-highlight-color: transparent;
    -webkit-user-select: none; user-select: none;
  }
  body { overscroll-behavior: none; }
`
document.head.appendChild(style)

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <JepaBotsPlayground />
  </React.StrictMode>
)
MAIN2EOF

echo "  ✅ src/main.jsx (updated with storage)"

# ──────────────────────────────────
# STEP 6: Initialize Capacitor
# ──────────────────────────────────
echo ""
echo "⚡ Step 6: Initializing Capacitor..."

cat > capacitor.config.ts << 'CAPEOF'
import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.jepa.botsplayground',
  appName: 'JepaBots Playground',
  webDir: 'dist',
  server: {
    androidScheme: 'https'
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 2000,
      backgroundColor: '#0a0a12',
      showSpinner: false,
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#0a0a12',
    }
  }
};

export default config;
CAPEOF

echo "  ✅ capacitor.config.ts"

echo ""
echo "═══════════════════════════════════════"
echo "🎮 SETUP COMPLETE! Next steps:"
echo "═══════════════════════════════════════"
echo ""
echo "  1. Copy JepaBotsPlayground.jsx → src/"
echo ""
echo "  2. Test in browser:"
echo "     npm run dev"
echo ""
echo "  3. Build for production:"
echo "     npm run build"
echo ""
echo "  4. Add Android platform:"
echo "     npx cap add android"
echo ""
echo "  5. Sync web → native:"
echo "     npx cap sync"
echo ""
echo "  6. Open in Android Studio:"
echo "     npx cap open android"
echo ""
echo "  7. Build APK in Android Studio:"
echo "     Build → Build Bundle / APK → Build APK"
echo ""
echo "  Or build from CLI:"
echo "     cd android"
echo "     ./gradlew assembleDebug"
echo "     # APK at: android/app/build/outputs/apk/debug/app-debug.apk"
echo ""
echo "═══════════════════════════════════════"
echo "🤖 Happy botting!"
echo "═══════════════════════════════════════"
