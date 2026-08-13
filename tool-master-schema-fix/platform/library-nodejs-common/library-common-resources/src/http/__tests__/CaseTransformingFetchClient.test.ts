import { describe, expect, it } from 'vitest'
import {
  CaseTransformingFetchClient,
  createCaseTransformingFetchClient
} from '../CaseTransformingFetchClient'
import { FetchClientError } from '../FetchClientError'
import { isFetchClientError } from '../isFetchClientError'
import { MockedFetchClient } from '../MockedFetchClient'

describe('CaseTransformingFetchClient', () => {
  it('should camelCase successful response payloads', async () => {
    const mockClient = new MockedFetchClient()
    mockClient.mockResponse('GET', '/test', {
      data: { first_name: 'Ada', last_name: 'Lovelace' },
      status: 200,
      statusText: 'OK',
      headers: {},
      config: {}
    })

    const client = new CaseTransformingFetchClient(mockClient)
    const response = await client.get('/test')

    expect(response.data).toEqual({
      firstName: 'Ada',
      lastName: 'Lovelace'
    })
  })

  it('should camelCase error response payloads', async () => {
    const mockClient = new MockedFetchClient()
    const upstreamError = new FetchClientError(
      'Request failed with status code 400'
    )
    upstreamError.isFetchClientError = true
    upstreamError.response = {
      data: {
        error_code: 'bad_request',
        error_message: 'Invalid payload'
      },
      status: 400,
      statusText: 'Bad Request',
      headers: {},
      config: {}
    }

    mockClient.mockError('GET', '/test-error', upstreamError)

    const client = createCaseTransformingFetchClient(mockClient)

    try {
      await client.get('/test-error')
      throw new Error('Expected request to throw')
    } catch (error) {
      expect(error).toBe(upstreamError)
      expect(isFetchClientError(error)).toBe(true)

      if (isFetchClientError(error) && error.response) {
        expect(error.response.data).toEqual({
          errorCode: 'bad_request',
          errorMessage: 'Invalid payload'
        })
      }
    }
  })
})
