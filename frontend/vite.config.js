import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      // What is meant for the server is passed on to it. On the public site, vercel.json does the same.
      '/api': 'http://localhost:8000',
      '/health': 'http://localhost:8000',
    },
  },
})
