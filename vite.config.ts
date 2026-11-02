import { defineConfig } from 'vite'

// The Raven Forge site is a single self-contained index.html (vanilla JS +
// Three.js/GSAP from CDN), so no framework plugin is required.
export default defineConfig({
  server: { port: 3000, host: '0.0.0.0', allowedHosts: true },
})
