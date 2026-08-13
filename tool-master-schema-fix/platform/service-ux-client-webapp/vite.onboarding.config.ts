import path from 'node:path'
import { codecovVitePlugin } from '@codecov/vite-plugin'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type ProxyOptions, type UserConfig } from 'vite'
import svgr from 'vite-plugin-svgr'

export default defineConfig(() => {
  const env = loadEnv('development', __dirname, '')
  const applyViteProxy = env.APPLY_VITE_PROXY !== 'false'
  const devApiPrefix = '/api'
  const proxy: Record<string, string | ProxyOptions> = {}

  if (applyViteProxy) {
    const proxyTarget =
      !env.REST_BASE_URL || env.REST_BASE_URL === devApiPrefix
        ? 'http://localhost:3000'
        : env.REST_BASE_URL

    env.REST_BASE_URL = devApiPrefix

    proxy[devApiPrefix] = {
      target: proxyTarget,
      changeOrigin: true,
      rewrite: (requestPath: string) => requestPath.replace(/^\/api/, '')
    }
  }

  const plugins: UserConfig['plugins'] = [
    svgr(),
    react(),
    codecovVitePlugin({
      enableBundleAnalysis: Boolean(process.env.CODECOV_TOKEN),
      bundleName: 'service-ux-client-webapp-onboarding',
      uploadToken: process.env.CODECOV_TOKEN,
      gitService: 'github',
      telemetry: false,
      debug: false,
      uploadOverrides: {
        branch: process.env.BRANCH_NAME
      }
    })
  ]

  const config: UserConfig = {
    base: '/onboarding/',
    root: path.resolve(__dirname, 'src-onboarding'),
    cacheDir: path.resolve(__dirname, 'node_modules/.vite-onboarding'),
    envDir: __dirname,
    server: {
      host: '0.0.0.0',
      port: 5174,
      proxy
    },
    optimizeDeps: {
      include: [
        'react',
        'react-dom',
        'react-aria-components',
        'mobx',
        'mobx-react-lite'
      ]
    },
    resolve: {
      alias: {
        '@/src-onboarding': path.resolve(__dirname, './src-onboarding'),
        '@/library-common-resources': path.resolve(
          __dirname,
          '../library-nodejs-common/library-common-resources/src'
        ),
        '@/service-design-system': path.resolve(
          __dirname,
          './libraries/design-system/service-design-system/src'
        )
      }
    },
    plugins,
    build: {
      minify: true,
      outDir: '../dist/onboarding',
      emptyOutDir: true
    },
    clearScreen: false
  }

  return config
})
