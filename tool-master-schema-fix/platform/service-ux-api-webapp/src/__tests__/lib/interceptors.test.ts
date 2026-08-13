import { ServiceUnavailableError } from '@/library-common-resources/errors/exceptions'
import type { FetchClientResponse } from '@/library-common-resources/http'
import { createTestEnvironment } from '@/src/environment/createTestEnvironment'
import {
  createServiceUnavailableInterceptor,
  createValidationErrorInterceptor
} from '@/src/lib/interceptors'

describe('createServiceUnavailableInterceptor', () => {
  const testEnvironment = createTestEnvironment()
  const loggerErrorSpy = () => testEnvironment.spies.logger.spyFor('error')
  const createResponse = <T>(
    status: number,
    data: T
  ): FetchClientResponse<T> => ({
    data,
    status,
    statusText: '',
    headers: {},
    config: {}
  })

  beforeEach(() => {
    testEnvironment.mockClear()
  })

  it('returns response unchanged when status is not 503', async () => {
    const interceptor = createServiceUnavailableInterceptor(testEnvironment)
    const response = createResponse(500, {
      detail: 'Elasticsearch not configured',
      status: 'setup'
    })

    const result = await interceptor(response)

    expect(result).toBe(response)
    expect(loggerErrorSpy()).not.toHaveBeenCalled()
  })

  it('throws ServiceUnavailableError for any 503 response payload', async () => {
    const interceptor = createServiceUnavailableInterceptor(testEnvironment)
    const response = createResponse(503, {
      detail: 'Temporary outage',
      status: 'setup'
    })

    await expect(interceptor(response)).rejects.toBeInstanceOf(
      ServiceUnavailableError
    )

    expect(loggerErrorSpy()).toHaveBeenCalledWith({
      message: 'Service Unavailable Error',
      metadata: { status: 503 }
    })
  })

  it('throws ServiceUnavailableError for canonical 503 payloads too', async () => {
    const interceptor = createServiceUnavailableInterceptor(testEnvironment)
    const response = createResponse(503, {
      detail: 'Elasticsearch not configured',
      status: 'setup'
    })

    await expect(interceptor(response)).rejects.toBeInstanceOf(
      ServiceUnavailableError
    )

    expect(loggerErrorSpy()).toHaveBeenCalledWith({
      message: 'Service Unavailable Error',
      metadata: { status: 503 }
    })
  })
})

describe('createValidationErrorInterceptor', () => {
  const testEnvironment = createTestEnvironment()
  const loggerErrorSpy = () => testEnvironment.spies.logger.spyFor('error')
  const createResponse = <T>(
    status: number,
    data: T
  ): FetchClientResponse<T> => ({
    data,
    status,
    statusText: '',
    headers: {},
    config: {}
  })

  beforeEach(() => {
    testEnvironment.mockClear()
  })

  it('returns response unchanged when status is not 400', async () => {
    const interceptor = createValidationErrorInterceptor(testEnvironment)
    const response = createResponse(422, {
      detail: 'Host is invalid'
    })

    const result = await interceptor(response)

    expect(result).toBe(response)
    expect(loggerErrorSpy()).not.toHaveBeenCalled()
  })

  it('throws ValidationError preserving the upstream payload in meta', async () => {
    const interceptor = createValidationErrorInterceptor(testEnvironment)
    const response = createResponse(400, {
      detail: 'Host is invalid',
      data_api: {
        host: ['This field is required']
      }
    })

    await expect(interceptor(response)).rejects.toMatchObject({
      message: 'Host is invalid',
      meta: {
        upstreamPayload:
          '{"detail":"Host is invalid","data_api":{"host":["This field is required"]}}'
      }
    })

    expect(loggerErrorSpy()).toHaveBeenCalledWith({
      message: 'Validation Error',
      errorMessage: 'Host is invalid'
    })
  })
})
