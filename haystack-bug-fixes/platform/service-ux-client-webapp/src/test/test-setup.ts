import '@testing-library/jest-dom'
import { Settings } from 'luxon'
import createFetchMock from 'vitest-fetch-mock'

// Set fixed timezone for consistent test results
Settings.defaultZone = 'America/New_York'

vi.setSystemTime(new Date('2025-04-17T12:00:00Z'))

const fetchMocker = createFetchMock(vi)

fetchMocker.mockResponse('{}')

fetchMocker.enableMocks()
