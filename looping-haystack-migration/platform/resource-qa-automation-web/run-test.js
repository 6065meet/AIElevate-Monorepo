// run-tests.js
const { execSync } = require('child_process');
const args = require('minimist')(process.argv.slice(2));

const env = args.env || 'test';
const locale = args.locale || 'us';
const browser = args.browser || 'chrome';
const tags = args.tags || '';

console.log(`\n Running Cypress tests:
   ENV: ${env}
   LOCALE: ${locale}
   BROWSER: ${browser}
   TAGS: ${tags}\n`);

const command = `npx cypress run --env env=${env},locale=${locale},tags=${tags} --browser ${browser}`;

try {
  execSync(command, { stdio: 'inherit' });
} catch (error) {
  process.exit(1);
}
