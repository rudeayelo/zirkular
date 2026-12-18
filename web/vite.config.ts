import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// `just dev` points ZIRKULAR_API at the server it started.
const api = process.env.ZIRKULAR_API ?? 'http://127.0.0.1:7780'

export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/api': api } },
  test: { environment: 'node' },
})
