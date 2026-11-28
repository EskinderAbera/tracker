import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// `base: './'` produces relative asset paths, so the same build works on
// GitHub Pages (served from /<repo>/), Vercel and Netlify (served from /).
// Routing uses HashRouter, so no server rewrite rules are needed anywhere.
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
})
