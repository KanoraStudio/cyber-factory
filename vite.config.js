import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Cloudflare Workers custom domain: deploy at the domain root.
export default defineConfig({
  plugins: [react()],
  base: '/'
})
