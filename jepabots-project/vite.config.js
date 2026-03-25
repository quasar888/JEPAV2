import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  base: './',  // Required for Capacitor file:// protocol
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
    minify: 'terser',
    target: 'es2020',
  },
  server: {
    port: 3000,
    host: true,  // Expose to local network for mobile testing
  }
})
