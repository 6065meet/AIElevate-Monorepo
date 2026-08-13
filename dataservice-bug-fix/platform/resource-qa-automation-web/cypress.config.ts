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

  config.env = {
    ...config.env,
    ...envConfig,
    env: envName,
  };

  return config;
}

export default defineConfig({
  screenshotOnRunFailure: true,
  video: false,
  e2e: {
    specPattern: '**/*.feature',
    setupNodeEvents,
    experimentalModifyObstructiveThirdPartyCode: true,
    defaultCommandTimeout: 5000,
    viewportWidth: 1400,
    viewportHeight: 900,
    retries: {
      runMode: 2,
      openMode: 0
    },
    screenshotOnRunFailure: true,
    video: false,
    screenshotsFolder: 'cypress/reports/screenshots'
  },
});
