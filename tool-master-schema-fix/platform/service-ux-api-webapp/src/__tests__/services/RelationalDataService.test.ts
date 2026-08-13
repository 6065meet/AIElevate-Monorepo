import {
  BadGatewayError,
  ValidationError
} from '@/library-common-resources/errors/exceptions'
import type {
  FetchClientRequestConfig,
  FetchClientResponse
} from '@/library-common-resources/http'
import { FetchClientError } from '@/library-common-resources/http'
import { createFixture } from '@/library-common-resources/testing/utils'
import { RelationalDataDomain } from '@/library-common-resources/validators/domains/RelationalData'
import { createTestEnvironment } from '@/src/environment/createTestEnvironment'
import type { RelationalDataRequestContext } from '@/src/services/RelationalDataService'

/**
 * Creates a complete FetchClient response around schema-generated test data
 */
function createFetchResponse<T>(data: T): FetchClientResponse<T> {
  return {
    data,
    status: 200,
    statusText: 'OK',
    headers: {},
    config: {}
  }
}

describe('RelationalDataService', () => {
  const testEnvironment = createTestEnvironment()
  const service = testEnvironment.relationalDataService
  const context = {
    requestId: 'request-123',
    userId: 'user@example.com'
  } satisfies RelationalDataRequestContext
  const requestConfig = {
    headers: {
      'x-request-id': context.requestId,
      'x-user-id': context.userId
    },
    timeout: 10000
  } satisfies FetchClientRequestConfig

  beforeEach(() => {
    testEnvironment.logger.level = 'silent'
    testEnvironment.mockClear()
    vi.clearAllMocks()
  })

  it('gets service status through the gateway with correlation headers', async () => {
    const status = createFixture(
      RelationalDataDomain.validators.RelationalDataStatusResponseSchema
    )
    testEnvironment.spies.fetchClient
      .spyFor('get')
      .mockResolvedValue(createFetchResponse(status))

    await expect(service.getStatus(context)).resolves.toEqual(status)

    expect(
      testEnvironment.spies.fetchClient.spyFor('get')
    ).toHaveBeenCalledWith(
      'http://localhost:8000/relational-data/api/v1/status',
      {
        headers: {
          'x-request-id': context.requestId,
          'x-user-id': context.userId
        },
        timeout: 10000
      }
    )
  })

  it('lists rows with validated pagination query parameters', async () => {
    const response = createFixture(
      RelationalDataDomain.validators.PaginatedTableResponseSchema
    )
    testEnvironment.spies.fetchClient
      .spyFor('get')
      .mockResolvedValue(createFetchResponse(response))

    await expect(
      service.listRows('app_user', { page: 2, pageSize: 25 }, context)
    ).resolves.toEqual(response)

    expect(
      testEnvironment.spies.fetchClient.spyFor('get')
    ).toHaveBeenCalledWith(
      'http://localhost:8000/relational-data/api/v1/tables/app_user?page=2&page_size=25',
      {
        headers: {
          'x-request-id': context.requestId,
          'x-user-id': context.userId
        },
        timeout: 10000
      }
    )
  })

  it('gets a row with encoded identifiers and eager-load joins', async () => {
    const response = createFixture(
      RelationalDataDomain.validators.RowResponseSchema
    )
    testEnvironment.spies.fetchClient
      .spyFor('get')
      .mockResolvedValue(createFetchResponse(response))

    await expect(
      service.getRow(
        'app_user',
        'user/1',
        ['roles', 'organizations.connections'],
        context
      )
    ).resolves.toEqual(response)

    expect(
      testEnvironment.spies.fetchClient.spyFor('get')
    ).toHaveBeenCalledWith(
      'http://localhost:8000/relational-data/api/v1/tables/app_user/user%2F1?joins=roles%2Corganizations.connections',
      {
        headers: {
          'x-request-id': context.requestId,
          'x-user-id': context.userId
        },
        timeout: 10000
      }
    )
  })

  it('queries a table and fills gateway request defaults', async () => {
    const response = createFixture(
      RelationalDataDomain.validators.PaginatedTableResponseSchema
    )
    const request = {
      filters: [{ field: 'name', operator: 'contains', value: 'health' }],
      order_by: [{ field: 'name', direction: 'asc' }]
    } satisfies RelationalDataDomain.TableQueryRequest
    testEnvironment.spies.fetchClient
      .spyFor('post')
      .mockResolvedValue(createFetchResponse(response))

    await expect(
      service.queryRows('organization', request, context)
    ).resolves.toEqual(response)

    expect(
      testEnvironment.spies.fetchClient.spyFor('post')
    ).toHaveBeenCalledWith(
      'http://localhost:8000/relational-data/api/v1/tables/organization/query',
      {
        filters: request.filters,
        joins: [],
        order_by: request.order_by,
        page: 1,
        page_size: 50
      },
      requestConfig
    )
  })

  it('forwards create, update, upsert, and delete row operations', async () => {
    const row = createFixture(RelationalDataDomain.validators.RowResponseSchema)
    const createRequest = {
      data: { name: 'Example' }
    } satisfies RelationalDataDomain.CreateRowRequest
    const updateRequest = {
      data: { name: 'Updated' }
    } satisfies RelationalDataDomain.UpdateRowRequest
    const upsertRequest = {
      id: 'row-1',
      data: { name: 'Upserted' }
    } satisfies RelationalDataDomain.UpsertRowRequest
    const post = testEnvironment.spies.fetchClient
      .spyFor('post')
      .mockResolvedValue(createFetchResponse(row))
    const put = testEnvironment.spies.fetchClient
      .spyFor('put')
      .mockResolvedValue(createFetchResponse(row))
    const remove = testEnvironment.spies.fetchClient
      .spyFor('delete')
      .mockResolvedValue(createFetchResponse(null))

    await service.createRow('organization', createRequest, context)
    await service.updateRow('organization', 'row-1', updateRequest, context)
    await service.upsertRow('organization', upsertRequest, context)
    await service.deleteRow('organization', 'row-1', context)

    expect(post).toHaveBeenNthCalledWith(
      1,
      'http://localhost:8000/relational-data/api/v1/tables/organization',
      createRequest,
      requestConfig
    )
    expect(put).toHaveBeenCalledWith(
      'http://localhost:8000/relational-data/api/v1/tables/organization/row-1',
      updateRequest,
      requestConfig
    )
    expect(post).toHaveBeenNthCalledWith(
      2,
      'http://localhost:8000/relational-data/api/v1/tables/organization/upsert',
      upsertRequest,
      requestConfig
    )
    expect(remove).toHaveBeenCalledWith(
      'http://localhost:8000/relational-data/api/v1/tables/organization/row-1',
      undefined,
      {
        headers: {
          'x-request-id': context.requestId,
          'x-user-id': context.userId
        },
        timeout: 10000
      }
    )
  })

  it('forwards all bulk operation endpoint contracts', async () => {
    const bulkResponse = createFixture(
      RelationalDataDomain.validators.BulkOperationResponseSchema
    )
    const createRequest = {
      rows: [{ name: 'One' }, { name: 'Two' }]
    } satisfies RelationalDataDomain.BulkCreateRequest
    const updateRequest = {
      rows: [{ id: 'one', data: { name: 'Updated' } }]
    } satisfies RelationalDataDomain.BulkUpdateRequest
    const deleteRequest = {
      ids: ['one', 'two']
    } satisfies RelationalDataDomain.BulkDeleteRequest
    const post = testEnvironment.spies.fetchClient
      .spyFor('post')
      .mockResolvedValue(createFetchResponse(bulkResponse))
    const put = testEnvironment.spies.fetchClient
      .spyFor('put')
      .mockResolvedValue(createFetchResponse(bulkResponse))
    const remove = testEnvironment.spies.fetchClient
      .spyFor('delete')
      .mockResolvedValue(createFetchResponse(bulkResponse))

    await service.bulkCreate('organization', createRequest, context)
    await service.bulkUpdate('organization', updateRequest, context)
    await service.bulkDelete('organization', deleteRequest, context)

    const url =
      'http://localhost:8000/relational-data/api/v1/tables/organization/bulk'
    expect(post).toHaveBeenCalledWith(url, createRequest, requestConfig)
    expect(put).toHaveBeenCalledWith(url, updateRequest, requestConfig)
    expect(remove).toHaveBeenCalledWith(url, deleteRequest, requestConfig)
  })

  it('executes recursive transaction operations', async () => {
    const response = createFixture(
      RelationalDataDomain.validators.TransactionResponseSchema
    )
    const request = {
      operations: [
        {
          operation: 'create',
          table: 'organization',
          data: { name: 'Example' },
          children: [
            {
              operation: 'create',
              table: 'connection',
              relationship: 'connections',
              data: { name: 'Connection' }
            }
          ]
        }
      ]
    } satisfies RelationalDataDomain.TransactionRequest
    const post = testEnvironment.spies.fetchClient
      .spyFor('post')
      .mockResolvedValue(createFetchResponse(response))

    await expect(service.executeTransaction(request, context)).resolves.toEqual(
      response
    )

    expect(post).toHaveBeenCalledWith(
      'http://localhost:8000/relational-data/api/v1/transactions',
      {
        operations: [
          {
            ...request.operations[0],
            children: [
              {
                ...request.operations[0].children[0],
                children: []
              }
            ]
          }
        ]
      },
      requestConfig
    )
  })

  it('rejects invalid gateway response envelopes', async () => {
    const validResponse = createFixture(
      RelationalDataDomain.validators.PaginatedTableResponseSchema
    )
    const invalidResponse = {
      ...validResponse,
      total: -1
    } satisfies RelationalDataDomain.PaginatedTableResponse
    testEnvironment.spies.fetchClient
      .spyFor('get')
      .mockResolvedValue(createFetchResponse(invalidResponse))

    await expect(service.listRows('organization', {}, context)).rejects.toThrow(
      BadGatewayError
    )
  })

  it('rejects invalid transaction operations before calling the gateway', async () => {
    const invalidRequest = {
      operations: [{ operation: 'update', table: 'organization' }]
    } satisfies RelationalDataDomain.TransactionRequest

    const error = await service
      .executeTransaction(invalidRequest)
      .catch(caught => caught)

    expect(error).toBeInstanceOf(ValidationError)
    expect(error.status).toBe(400)
    expect(JSON.stringify(error.getZodErrors())).toContain(
      "'id' is required for update operations"
    )

    expect(
      testEnvironment.spies.fetchClient.spyFor('post')
    ).not.toHaveBeenCalled()
  })

  it('applies gateway defaults and omits correlation headers without a context', async () => {
    const response = createFixture(
      RelationalDataDomain.validators.PaginatedTableResponseSchema
    )
    testEnvironment.spies.fetchClient
      .spyFor('get')
      .mockResolvedValue(createFetchResponse(response))

    await service.listRows('organization')

    expect(
      testEnvironment.spies.fetchClient.spyFor('get')
    ).toHaveBeenCalledWith(
      'http://localhost:8000/relational-data/api/v1/tables/organization?page=1&page_size=50',
      {
        headers: {},
        timeout: 10000
      }
    )
  })

  it('takes the request timeout from configuration', async () => {
    const configuredEnvironment = createTestEnvironment({
      baseEnvironment: {
        appConfig: {
          relationalDataRequestTimeoutMs: 2500
        }
      }
    })
    const status = createFixture(
      RelationalDataDomain.validators.RelationalDataStatusResponseSchema
    )
    configuredEnvironment.spies.fetchClient
      .spyFor('get')
      .mockResolvedValue(createFetchResponse(status))

    await configuredEnvironment.relationalDataService.getStatus(context)

    expect(
      configuredEnvironment.spies.fetchClient.spyFor('get')
    ).toHaveBeenCalledWith(expect.any(String), {
      headers: {
        'x-request-id': context.requestId,
        'x-user-id': context.userId
      },
      timeout: 2500
    })
  })

  it('rejects blank path segments before calling the gateway', async () => {
    const error = await service.listRows('   ', {}, context).catch(c => c)

    expect(error).toBeInstanceOf(ValidationError)
    expect(error.message).toBe('path segment must not be empty')

    expect(
      testEnvironment.spies.fetchClient.spyFor('get')
    ).not.toHaveBeenCalled()
  })

  it('rejects out-of-range pagination before calling the gateway', async () => {
    const error = await service
      .listRows('organization', { page: 0 }, context)
      .catch(c => c)

    expect(error).toBeInstanceOf(ValidationError)
    expect(error.status).toBe(400)

    expect(
      testEnvironment.spies.fetchClient.spyFor('get')
    ).not.toHaveBeenCalled()
  })

  it('reports upstream failures as a bad gateway error carrying the detail', async () => {
    const upstreamError = new FetchClientError(
      'Request failed with status code 409'
    )
    upstreamError.isFetchClientError = true
    upstreamError.response = {
      data: { detail: 'duplicate key value violates unique constraint' },
      status: 409,
      statusText: 'Conflict',
      headers: {},
      config: {}
    }
    testEnvironment.spies.fetchClient
      .spyFor('post')
      .mockRejectedValue(upstreamError)

    const request = {
      data: { name: 'Example' }
    } satisfies RelationalDataDomain.CreateRowRequest
    const error = await service
      .createRow('organization', request, context)
      .catch(c => c)

    expect(error).toBeInstanceOf(BadGatewayError)
    expect(error.status).toBe(502)
    expect(error.message).toBe(
      'Relational data gateway call failed during createRow (status 409): duplicate key value violates unique constraint'
    )

    expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalled()
  })
})
