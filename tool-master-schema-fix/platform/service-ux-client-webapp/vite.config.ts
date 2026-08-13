import { execSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { codecovVitePlugin } from '@codecov/vite-plugin'
import { tanstackRouter } from '@tanstack/router-plugin/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type ProxyOptions, type UserConfig } from 'vite'
import svgr from 'vite-plugin-svgr'

const THEME = 'default'

const DESIGN_SYSTEM_DIR = './libraries/design-system/service-design-system'

/**
 * Packages that must resolve to exactly one copy across the app and the design
 * system.
 *
 * The design system is a submodule compiled from source, so its imports resolve
 * by ordinary Node lookup — which finds its own `node_modules` first whenever
 * one exists (e.g. after running the DS's `npm ci` to work on it). That yields
 * two instances of shared singletons, and the failures are confusing rather
 * than obvious: ag-grid's Theming API registers the theme on the DS's copy
 * while the grid is constructed from the app's, so the grid renders completely
 * unstyled. React had the same problem, which is what the react/react-dom
 * aliases below were patching case-by-case.
 *
 * The DS's own peerDependencies are exactly the "host must provide one copy"
 * list, so deriving from it keeps this in sync as that list changes instead of
 * needing another alias each time a singleton is added.
 */
function getDesignSystemPeers(): string[] {
  const pkgPath = path.resolve(__dirname, DESIGN_SYSTEM_DIR, 'package.json')
  // The submodule may be uninitialized (fresh clone without `submodule update`).
  if (!fs.existsSync(pkgPath)) {
    return []
  }
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'))
  return Object.keys(pkg.peerDependencies ?? {})
}

function getAllowedEnvVariables(templatePath: string): string[] {
  const templateContent = fs.readFileSync(templatePath, 'utf-8')

  return templateContent
    .split('\n')
    .filter(line => line.includes('='))
    .map(line => line.replace(/^#/, '').split('=')[0].trim())
}

function getLastCommitHash(): string {
  try {
    return execSync('git rev-parse HEAD').toString().trim()
  } catch (error) {
    console.error(error)
    // Falls back to a timestamp rather than a static string: this value feeds
    // cache-busted asset URLs (see the favicon versioning below), and a static
    // fallback would make every build with a failed git lookup share the same
    // "version", silently defeating that cache-busting.
    return Date.now().toString()
  }
}

function getCurrentBranch(): string {
  try {
    return execSync('git rev-parse --abbrev-ref HEAD').toString().trim()
  } catch (error) {
    console.error(error)
    return 'unknown'
  }
}

function getPackageVersion(): string {
  try {
    const packageJson = JSON.parse(
      fs.readFileSync(path.resolve(__dirname, 'package.json'), 'utf-8')
    )
    const version = packageJson.version
    console.log(`🚀 Building version: ${version}`)
    return version
  } catch (error) {
    console.error('Failed to read package.json version:', error)
    return 'unknown'
  }
}

export default defineConfig(async ({ mode }) => {
  const env = loadEnv(mode, __dirname, '')
  const isProd = mode === 'production'
  const applyViteProxy = !isProd && env.APPLY_VITE_PROXY !== 'false'
  const parsedFakeApiPort = Number.parseInt(env.FAKE_API_PORT || '', 10)
  const fakeApiPort = Number.isNaN(parsedFakeApiPort) ? 3030 : parsedFakeApiPort
  const devApiPrefix = '/api'
  const proxy: Record<string, string | ProxyOptions> = {}

  if (applyViteProxy) {
    const proxyTarget =
      !env.REST_BASE_URL || env.REST_BASE_URL === devApiPrefix
        ? `http://localhost:${mode === 'fake' ? fakeApiPort : 3000}`
        : env.REST_BASE_URL

    env.REST_BASE_URL = devApiPrefix

    proxy[devApiPrefix] = {
      target: proxyTarget,
      changeOrigin: true,
      rewrite: (requestPath: string) => requestPath.replace(/^\/api/, '')
    }

    proxy['/onboarding/api'] = {
      target: proxyTarget,
      changeOrigin: true,
      rewrite: (requestPath: string) =>
        requestPath.replace(/^\/onboarding\/api/, '')
    }
  }

  if (!isProd) {
    proxy['/onboarding'] = {
      target: 'http://localhost:5174',
      changeOrigin: true,
      ws: true
    }
  }

  const allowedEnvKeys = getAllowedEnvVariables(
    path.resolve(__dirname, '.env.template')
  )
  const filteredEnv = Object.fromEntries(
    Object.entries(env).filter(([key]) => allowedEnvKeys.includes(key))
  )

  const lastCommitHash = getLastCommitHash()
  filteredEnv.LAST_COMMIT_HASH = lastCommitHash
  filteredEnv.BRANCH_NAME = getCurrentBranch()

  const plugins: UserConfig['plugins'] = [
    tanstackRouter({
      routesDirectory: './src/routes',
      generatedRouteTree: './src/init/router/routeTree.gen.ts'
    }),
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
    }),
    {
      // Stamps the static favicon link in index.html with a real, per-commit
      // version so its URL actually changes when the icon does. Without this,
      // browsers (Firefox in particular) can keep serving a favicon they cached
      // for this URL from before a rebrand indefinitely, since nothing about the
      // URL itself ever changed.
      // This does a blind substring replace across the whole HTML file, including
      // comments -- never write the literal token `%%FAVICON_BUILD_VERSION%%` in
      // any index.html prose/comment, or it will get replaced too.
      name: 'inject-favicon-build-version',
      transformIndexHtml(html) {
        return html.replaceAll('%%FAVICON_BUILD_VERSION%%', lastCommitHash)
      }
    }
  ]

  const config: UserConfig = {
    envDir: __dirname,
    server: {
      host: '0.0.0.0',
      port: 5173,
      proxy
    },
    // `vite preview` (used by the performance harness to serve the production
    // build against the fake API) does not inherit `server.proxy`; it has its
    // own proxy config.
    preview: {
      host: '0.0.0.0',
      port: 4173,
      proxy
    },
    define: {
      'process.env': filteredEnv
    },
    optimizeDeps: {
      exclude: [
        'ag-grid-enterprise',
        'ag-grid-community',
        '@tanstack/router-devtools',
        '@tanstack/react-query-devtools'
      ],
      include: [
        'react',
        'react-dom',
        '@tanstack/react-router',
        '@tanstack/react-query',
        'mobx',
        'mobx-react-lite'
      ],
      force: mode !== 'production'
    },
    resolve: {
      // See getDesignSystemPeers: keeps the design system from pulling in a
      // second copy of a shared singleton out of its own node_modules.
      // zod is added explicitly: it is not a DS peer, but library-common-
      // resources is aliased by source path and resolves its own node_modules
      // copy, which otherwise bundles zod twice (~220KB per copy).
      dedupe: [...getDesignSystemPeers(), 'zod'],
      alias: {
        '@/src': path.resolve(__dirname, './src'),
        '@/src-onboarding': path.resolve(__dirname, './src-onboarding'),
        '@/theme': path.resolve(__dirname, `./src/theme/${THEME}`),
        '@/library-common-resources': path.resolve(
          __dirname,
          '../library-nodejs-common/library-common-resources/src'
        ),
        '@/service-design-system': path.resolve(
          __dirname,
          './libraries/design-system/service-design-system/src'
        ),
        react: path.resolve(__dirname, './node_modules/react'),
        'react-dom': path.resolve(__dirname, './node_modules/react-dom')
      }
    },
    plugins,
    build: {
      minify: true,
      outDir: 'dist',
      emptyOutDir: true,
      rolldownOptions: {
        output: {
          // Coalesce the boot-critical graph: without this the build emits the
          // initial load as ~75 micro-chunks (median ~1KB), and on HTTP/1.1
          // (~6 connections) the request waterfall costs more load time than
          // the bytes themselves. '$initial' captures every module statically
          // reachable from the entry into one chunk. (No maxSize split: it
          // reorders module execution across the resulting chunks and breaks
          // the app at boot.) Lazy route chunks are untouched.
          // PERF_NO_BOOT_GROUP=1 disables the grouping for bundle analysis,
          // where per-module chunk names show what is boot-reachable and why.
          codeSplitting: process.env.PERF_NO_BOOT_GROUP
            ? undefined
            : {
                groups: [
                  {
                    name: 'boot',
                    tags: ['$initial']
                  }
                ]
              }
        }
      }
    },
    clearScreen: false
  }

  getPackageVersion()

  return config
})
