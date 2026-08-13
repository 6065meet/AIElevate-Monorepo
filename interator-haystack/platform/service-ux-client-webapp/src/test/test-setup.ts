import '@testing-library/jest-dom'
import createFetchMock from 'vitest-fetch-mock'

vi.setSystemTime(new Date('2025-04-17T12:00:00Z'))

const fetchMocker = createFetchMock(vi)

fetchMocker.mockResponse('{}')

fetchMocker.enableMocks()
