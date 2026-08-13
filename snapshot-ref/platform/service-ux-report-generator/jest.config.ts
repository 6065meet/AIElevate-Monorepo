import type { JestConfigWithTsJest } from 'ts-jest'

const config: JestConfigWithTsJest = {
  preset: 'ts-jest',
  verbose: true,
  testEnvironment: 'node',
  moduleFileExtensions: ['ts', 'js'],
  transform: {
    '^.+\\.(ts|tsx)$': [
      'ts-jest',
      {
        tsconfig: 'tsconfig.json'
      }
    ]
  },
  testMatch: ['**/__tests__/**/*.test.ts'],
  setupFiles: ['<rootDir>/src/__tests__/setup.ts'],
  clearMocks: true,
  restoreMocks: true,
  moduleNameMapper: {
    '^@/library-common-resources/(.*)$':
      '<rootDir>/../library-nodejs-common/library-common-resources/src/$1',
    '^@/library-common-metrics/(.*)$':
      '<rootDir>/../library-nodejs-common/library-common-metrics/src/$1',
    '^@/src/(.*)$': '<rootDir>/src/$1'
  }
}

export default config
