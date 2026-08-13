import { addCucumberPreprocessorPlugin } from '@badeball/cypress-cucumber-preprocessor'
import createEsbuildPlugin from '@badeball/cypress-cucumber-preprocessor/esbuild'
import createBundler from '@bahmutov/cypress-esbuild-preprocessor'
import { defineConfig } from 'cypress'
import * as fs from 'fs'
import * as path from 'path'

// NOTE on package.json `cypress-cucumber-preprocessor` block:
//   - `softErrors: true` is enabled so a single corrupt scenario (e.g. an
//     EHR Before-hook failure under parallel auth contention) is converted
//     to a soft warning instead of crashing the preprocessor's state machine
//     and producing the `Unexpected state in afterSpecHandler` end-of-run
//     error that previously surfaced in the ADO pipeline logs.
//   - `json` output is re-enabled so generate-report.js and the pwsh
//     `Extract Test Results` step in automated-sanity-web-test.yaml can find
//     cypress/reports/json/cucumber-report.json.

async function setupNodeEvents(on: Cypress.PluginEvents, config: Cypress.PluginConfigOptions) {
  await addCucumberPreprocessorPlugin(on, config)

  on(
    'file:preprocessor',
    createBundler({
      plugins: [createEsbuildPlugin(config)]
    })
  )

  on('before:browser:launch', (browser, launchOptions) => {
    // Keep Cypress from reusing stale lazy-route modules between specs. This
    // showed up locally as Firefox trying to import a deleted Vite module after
    // the dev server had already served the current route graph. Disabling the
    // browser HTTP cache is safe for live environments too: these QA scenarios
    // assert app workflows, not browser-cache behavior, and CI should behave
    // like a fresh browser profile rather than depending on cached chunks.
    if (browser.family === 'firefox') {
      launchOptions.preferences['browser.cache.disk.enable'] = false
      launchOptions.preferences['browser.cache.memory.enable'] = false
      launchOptions.preferences['network.http.use-cache'] = false
    }

    if (browser.family === 'chromium' && browser.name !== 'electron') {
      launchOptions.args.push('--disable-cache')
      launchOptions.args.push('--disk-cache-size=0')
    }

    return launchOptions
  })

  // Ensure cypress/fixtures/runtime/user.json exists at plugin startup. The
  // apihelper's deleteInternalUser() does cy.readFile on this path inside
  // AfterAll without an existence probe — guaranteeing the file is present
  // here removes the need for a fragile cy.task('fileExists',...) call from
  // a lifecycle hook (the previous implementation produced
  // `cy.task() must only be invoked from spec/support` under parallel load).
  const runtimeDir = path.join(__dirname, 'cypress', 'fixtures', 'runtime')
  const runtimeUserFile = path.join(runtimeDir, 'user.json')
  if (!fs.existsSync(runtimeDir)) {
    fs.mkdirSync(runtimeDir, { recursive: true })
  }
  if (!fs.existsSync(runtimeUserFile)) {
    fs.writeFileSync(runtimeUserFile, '{}')
  }

  // 🔑 Dynamic retries based on TAGS passed from CLI
  const tags = String(config.env.TAGS || '')
  const noRetryForClaimsFetch = tags.includes('@claimsfetch')

  config.retries = {
    runMode: noRetryForClaimsFetch ? 0 : 2,
    openMode: 0
  }

  // The `log`, `deleteFile` and `fileExists` task handlers remain registered
  // because pages outside the AfterAll lifecycle still use them (claimspage,
  // dashboardpage, ehrconnectionautomationpage). cy.task is safe in test
  // bodies — the parallel-load fragility only affects calls made from the
  // before-all / after-all hook context, which apihelper has been refactored
  // away from.
  on('task', {
    log(message: any) {
      console.log(message)
      return null
    },
    deleteFile(filePath: string) {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath)
        return null
      }
      return null
    },

    fileExists(filePath: string) {
      return fs.existsSync(filePath)
    }
  })

  return config
}

export default defineConfig({
  screenshotOnRunFailure: true,
  video: false,
  e2e: {
    specPattern: '**/*.feature',
    setupNodeEvents,
    experimentalModifyObstructiveThirdPartyCode: true,
    experimentalMemoryManagement: true,
    numTestsKeptInMemory: 0,
    defaultCommandTimeout: 10000,
    viewportWidth: 1400,
    viewportHeight: 900,
    screenshotOnRunFailure: true,
    video: false,
    screenshotsFolder: 'cypress/reports/screenshots'
  }
})
