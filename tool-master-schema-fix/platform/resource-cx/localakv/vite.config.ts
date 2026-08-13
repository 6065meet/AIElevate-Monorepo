import path from 'node:path'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const currentDir = path.dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@/api': path.resolve(currentDir, 'src/api'),
      '@/web': path.resolve(currentDir, 'src/web'),
      '@/common': path.resolve(currentDir, 'src/common'),
      '@/library-common-resources': path.resolve(
        currentDir,
        '../../library-nodejs-common/library-common-resources/src'
      )
    }
  },
  server: {
    host: '127.0.0.1',
    port: 3700,
    proxy: {
      '/api': {
        target: 'http://localhost:3701',
        changeOrigin: true
      }
    }
  },
  build: {
    outDir: 'dist/web'
  }
})
