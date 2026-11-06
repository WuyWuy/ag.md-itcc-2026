import basicSsl from '@vitejs/plugin-basic-ssl'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  // `npm run dev:web:phone`: phones reach the laptop over the LAN, and a browser only gives camera access on HTTPS.
  plugins: [react(), tailwindcss(), ...(mode === 'phone' ? [basicSsl()] : [])],
  server: {
    allowedHosts: ['.trycloudflare.com'], // fallback when a phone refuses the self-signed certificate (see README)
    // The web app calls relative paths (/api/..., /files/...); Vite forwards them to the API (npm run dev:api).
    proxy: {
      '/api': 'http://localhost:4000',
      '/health': 'http://localhost:4000',
      '/files': 'http://localhost:4000', // stored photos: order images on Review, pallet photos
    },
  },
}))
