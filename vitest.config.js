import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.js'],
    // Two workers keeps the heaviest jsdom render (300 slogan rows) inside its
    // timeout on this machine; unbounded workers starve it.
    maxWorkers: 2,
  },
})
