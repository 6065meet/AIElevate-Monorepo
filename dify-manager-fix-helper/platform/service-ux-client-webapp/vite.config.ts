import { execSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { codecovVitePlugin } from '@codecov/vite-plugin'
import { TanStackRouterVite } from '@tanstack/router-plugin/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type ProxyOptions } from 'vite'
import svgr from 'vite-plugin-svgr'

const THEME = 'default' // if you change this, also change tsconfig.json to avoid type errors

// Function to get allowed environment variables from .env.template
function getAllowedEnvVariables(templatePath: string): string[] {
  const templateContent = fs.readFileSync(templatePath, 'utf-8')
  const variableNames = templateContent
    .split('\n')
    .filter(line => line.includes('='))
    .map(line => line.replace(/^#/, '').split('=')[0].trim())
  return variableNames
}
const getLastCommitHash = () => {
  try {
    return execSync('git rev-parse HEAD').toString().trim()
  } catch (e) {
    console.error(e)
    return 'unknown'
  }
}
const getCurrentBranch = () => {
  try {
    return execSync('git rev-parse --abbrev-ref HEAD').toString().trim()
  } catch (e) {
    console.error(e)
    return 'unknown'
  }
}
// Function to read package version from package.json
const getPackageVersion = () => {
  try {
    const packageJson = JSON.parse(
      fs.readFileSync(path.resolve(__dirname, 'package.json'), 'utf-8')
    )
    const version = packageJson.version
    console.log(`🚀 Building version: ${version}`)
    return version
  } catch (e) {
    console.error('Failed to read package.json version:', e)
    return 'unknown'
  }
}

export default defineConfig(async ({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const ISPROD = mode === 'production'
  const APPLY_VITE_PROXY = !ISPROD && env.APPLY_VITE_PROXY !== 'false'
  const DEV_API_PREFIX: string = '/api'
  const proxy: Record<string, string | ProxyOptions> = {}

  if (APPLY_VITE_PROXY) {
    // mimic behavior in production by applying a proxy to the API
    // this is useful for local development with a backend server running on a different port
    // otherwise the API calls might fail with a CORS error
    const PROXY_TARGET =
      !env.REST_BASE_URL || env.REST_BASE_URL === DEV_API_PREFIX
        ? `http://localhost:${mode === 'fake' ? 3030 : 3000}`
        : env.REST_BASE_URL
    env.REST_BASE_URL = DEV_API_PREFIX
    proxy[DEV_API_PREFIX] = {
      target: PROXY_TARGET,
      changeOrigin: true,
      rewrite: (path: string) => path.replace(/^\/api/, '')
    }
  }

  // Get allowed environment variables from .env.template
  const allowedEnvKeys = getAllowedEnvVariables(
    path.resolve(__dirname, '.env.template')
  )
  const filteredEnv = Object.fromEntries(
    Object.entries(env).filter(([key]) => allowedEnvKeys.includes(key))
  )
  filteredEnv.LAST_COMMIT_HASH = getLastCommitHash()
  filteredEnv.BRANCH_NAME = getCurrentBranch()

  return {
    server: {
      host: '0.0.0.0',
      proxy
    },
    define: {
      'process.env': filteredEnv
    },
    optimizeDeps: {
      // Force certain dependencies to be excluded from optimization to prevent cache issues
      exclude: [
        // Large libraries that can cause optimization issues
        'ag-grid-enterprise',
        'ag-grid-community',
        '@tanstack/router-devtools',
        '@tanstack/react-query-devtools'
      ],
      // Include dependencies that should be optimized but might not be detected
      include: [
        'react',
        'react-dom',
        '@tanstack/react-router',
        '@tanstack/react-query',
        'axios',
        'mobx',
        'mobx-react-lite'
      ],
      // Force re-optimization when dependencies change
      force: mode !== 'production'
    },
    resolve: {
      alias: {
        '@/src': path.resolve(__dirname, './src'),
        '@/theme': path.resolve(__dirname, `./src/theme/${THEME}`),
        '@/library-common-resources': path.resolve(
          __dirname,
          '../library-nodejs-common/library-common-resources/src'
        ),
        '@/service-design-system': path.resolve(
          __dirname,
          './libraries/design-system/service-design-system/src'
        ),
        // Force single React instance to avoid hooks issues (So the DesignSystem will import the same React instance as the app)
        react: path.resolve(__dirname, './node_modules/react'),
        'react-dom': path.resolve(__dirname, './node_modules/react-dom')
      }
    },
    plugins: [
      TanStackRouterVite(),
      svgr(),
      react(),
      codecovVitePlugin({
        enableBundleAnalysis: Boolean(process.env.CODECOV_TOKEN),
        bundleName: 'service-ux-client-webapp',
        uploadToken: process.env.CODECOV_TOKEN,
        gitService: 'github',
        telemetry: false,
        debug: false,
        uploadOverrides: {
          branch: process.env.BRANCH_NAME
        }
      })
    ],
    build: {
      minify: true,
      emptyOutDir: true
    },
    clearScreen: false
  }
})
