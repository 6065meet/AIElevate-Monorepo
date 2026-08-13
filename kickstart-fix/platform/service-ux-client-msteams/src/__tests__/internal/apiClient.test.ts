import { fetchFromApi } from '../../internal/apiClient'

global.fetch = jest.fn()

describe('apiClient', () => {
  const originalConsoleError = console.error
  beforeEach(() => {
    console.error = jest.fn()
    jest.clearAllMocks()
    process.env.API_GATEWAY_URL = 'https://api.test.com'
  })

  afterEach(() => {
    console.error = originalConsoleError
  })

  it('should successfully fetch data from API', async () => {
    const mockData = { success: true }
    const mockResponse = {
      ok: true,
      json: jest.fn().mockResolvedValue(mockData)
    }
    ;(global.fetch as jest.Mock).mockResolvedValue(mockResponse)

    const endpoint = '/test-endpoint'
    const result = await fetchFromApi(endpoint)

    expect(global.fetch).toHaveBeenCalledWith(
      'https://api.test.com/test-endpoint',
      expect.objectContaining({
        headers: {
          'Content-Type': 'application/json'
        }
      })
    )
    expect(result).toEqual(mockData)
  })

  it('should handle API error responses', async () => {
    const errorMessage = 'Not Found'
    const mockResponse = {
      ok: false,
      status: 404,
      text: jest.fn().mockResolvedValue(errorMessage)
    }
    ;(global.fetch as jest.Mock).mockResolvedValue(mockResponse)

    const endpoint = '/test-endpoint'
    await expect(fetchFromApi(endpoint)).rejects.toThrow(
      `API Error: 404 - ${errorMessage}`
    )
  })

  it('should handle network errors', async () => {
    const networkError = new Error('Network Error')
    ;(global.fetch as jest.Mock).mockRejectedValue(networkError)

    const endpoint = '/test-endpoint'
    await expect(fetchFromApi(endpoint)).rejects.toThrow('Network Error')
  })

  it('should pass custom options to fetch', async () => {
    const mockData = { success: true }
    const mockResponse = {
      ok: true,
      json: jest.fn().mockResolvedValue(mockData)
    }
    ;(global.fetch as jest.Mock).mockResolvedValue(mockResponse)

    const endpoint = '/test-endpoint'
    const options = {
      method: 'POST',
      headers: {
        Authorization: 'Bearer token'
      },
      body: JSON.stringify({ test: true })
    }

    await fetchFromApi(endpoint, options)

    expect(global.fetch).toHaveBeenCalledWith(
      'https://api.test.com/test-endpoint',
      expect.objectContaining({
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer token'
        },
        body: JSON.stringify({ test: true })
      })
    )
  })
})
