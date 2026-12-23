import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { redisBridge } from './server/redisBridge.ts'

export default defineConfig({
  plugins: [react(), redisBridge({ port: 6390 })],
  server: { host: '127.0.0.1', port: 5199 },
  preview: { host: '127.0.0.1', port: 5199 },
})
