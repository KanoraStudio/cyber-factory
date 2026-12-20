import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// 公開先: https://kanora-hp.pages.dev/games/cyber-factory/
export default defineConfig({
  plugins: [react()],
  base: '/games/cyber-factory/'
})
