import '@testing-library/jest-dom'
import createFetchMock from 'vitest-fetch-mock'

vi.setSystemTime(new Date('2025-04-17T12:00:00Z'))

vi.mock('launchdarkly-react-client-sdk', () => ({
  useFlags: () => ({
    releaseUxAi3957ExportDashboardPdf: true,
    releaseUxAi5377ClaimFlow: true
    // other feature flags...
  }),
  useLDClient: () => ({
    // mock client methods
  }),
  LDProvider: ({ children }: { children: React.ReactNode }) => children
}))

const fetchMocker = createFetchMock(vi)

fetchMocker.mockResponse('{}')

fetchMocker.enableMocks()
