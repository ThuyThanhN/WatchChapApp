import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  base: '/WatchChatApp/',
  plugins: [react()],
  build: {
    outDir: 'docs', // 👈 QUAN TRỌNG
  },
})