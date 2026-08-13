import type { JestConfigWithTsJest } from 'ts-jest'
const config: JestConfigWithTsJest = {
  preset: "ts-jest",
  verbose: true,
  testEnvironment: 'node',
  transform: {
    '^.+.tsx?$': ['ts-jest', {}],
  },
  collectCoverageFrom: ["src/**/*"],
  coveragePathIgnorePatterns: [
    "node_modules",
    "src/types/*", //ingnored because they should only contain type and interface definitions
    "src/index.ts", //ignored because it is mainly app functions from @slack/bolt, which are already tested by the dev. Functions that they call are tested seperately
    "src/app.ts", //temp ignored for same reason for index.ts, will remove and write tests for custom routes once implemented
    "src/services/database.ts", //ignored because will be changed in the future, here for testing at the moment
    "src/routes/metrics.ts", //temp ignored because not yet implemented
  ]
}
export default config
