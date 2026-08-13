import { defineConfig } from 'cypress';
import createBundler from '@bahmutov/cypress-esbuild-preprocessor';
import { addCucumberPreprocessorPlugin } from '@badeball/cypress-cucumber-preprocessor';
import createEsbuildPlugin from '@badeball/cypress-cucumber-preprocessor/esbuild';
import getEnvConfig from './cypress/config';

async function setupNodeEvents(on: Cypress.PluginEvents, config: Cypress.PluginConfigOptions) {
  await addCucumberPreprocessorPlugin(on, config);

  on(
    'file:preprocessor',
    createBundler({
      plugins: [createEsbuildPlugin(config)],
    })
  );

  const envName = config.env.env || 'test';
  const envConfig = getEnvConfig(envName);

  // merge env from CLI + file
  config.env = {
    ...config.env,
    ...envConfig,
    env: envName,
  };

  // 🔑 Dynamic retries based on TAGS passed from CLI
  const tags = String(config.env.TAGS || '');
  const noRetryForClaimsFetch = tags.includes('@claimsfetch');

  config.retries = {
    runMode: noRetryForClaimsFetch ? 0 : 2,
    openMode: 0,
  };

  on('task', {
    log(message: any) {
      console.log(message);
      return null;
    },
    deleteFile(filePath: string) {
      const fs = require('fs');
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
        return null;
      }
      return null;
    },

    fileExists(filePath: string) {
      const fs = require('fs')
      return fs.existsSync(filePath)
    }
  });

  return config;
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
    screenshotsFolder: 'cypress/reports/screenshots',
  },
});
