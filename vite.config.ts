import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  base: "/WatchChatApp/",
  build: {
    outDir: "docs", // build ra docs
    emptyOutDir: true,
  },
})
