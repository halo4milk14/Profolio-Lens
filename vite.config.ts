import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
// GitHub Pages serves the built app under /Profolio-Lens/; local dev runs at root.
export default defineConfig(({ command }) => ({
  plugins: [react()],
  base: command === 'build' ? '/Profolio-Lens/' : '/',
}))
