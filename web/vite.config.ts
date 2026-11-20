import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// En desarrollo el panel llama a la API por el mismo origen (proxy): así la cookie de sesión es
// SameSite=Strict y no hace falta CORS. En producción la API sirve el panel compilado (PANEL_DIR).
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { '/v1': { target: process.env.EDUKIDS_API ?? 'http://localhost:3000', changeOrigin: false } },
  },
  build: { target: 'es2022', sourcemap: true },
  test: { include: ['tests/**/*.test.ts'], environment: 'node' },
})
