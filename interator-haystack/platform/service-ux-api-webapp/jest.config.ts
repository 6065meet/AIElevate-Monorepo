import type { JestConfigWithTsJest } from 'ts-jest'

const config: JestConfigWithTsJest = {
  preset: 'ts-jest',
  verbose: true,
  testEnvironment: 'node',
  moduleFileExtensions: ['ts', 'js'],
  transform: {
    '^.+\\.[tj]sx?$': [
      'ts-jest',
      {
        tsconfig: 'tsconfig.json'
      }
    ]
  },
  testMatch: ['**/__tests__/**/*.test.ts', '!**/__tests__/**/*.skip.test.ts'],
  setupFiles: ['<rootDir>/src/__tests__/setup.ts'],
  clearMocks: true,
  restoreMocks: true,

  // map TS path aliases to Jest
  moduleNameMapper: {
    '^@/src/(.*)$': '<rootDir>/src/$1',
    '^@/library-common-resources/(.*)$':
      '<rootDir>/../library-nodejs-common/library-common-resources/src/$1',
    '^@/library-common-metrics/(.*)$':
      '<rootDir>/../library-nodejs-common/library-common-metrics/src/$1'
  },
  transformIgnorePatterns: [
    // 👇 include faker, zocker, and uuid from *any* node_modules location
    '/node_modules/(?!(@faker-js/faker|zocker|uuid))'
  ]
}

export default config
