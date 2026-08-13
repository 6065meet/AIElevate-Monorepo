import '@testing-library/jest-dom'
import { Settings } from 'luxon'
import createFetchMock from 'vitest-fetch-mock'

// Set fixed timezone for consistent test results
Settings.defaultZone = 'America/New_York'

vi.setSystemTime(new Date('2025-04-17T12:00:00Z'))

const fetchMocker = createFetchMock(vi)

fetchMocker.mockResponse('{}')

fetchMocker.enableMocks()

// Suppress EnvironmentTeardownError caused by TanStack Router lazy route imports
// that resolve after vitest tears down the test environment. This is a known timing
// issue in vitest 4.x with file-based routing — lazy imports triggered during module
// evaluation may complete after fast-running tests finish.
process.on('unhandledRejection', reason => {
  if (reason instanceof Error && reason.name === 'EnvironmentTeardownError') {
    return
  }
  // Re-throw non-teardown rejections so vitest still catches real issues
  throw reason
})
