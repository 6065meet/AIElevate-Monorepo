import type { MockedFunction } from 'vitest'
import { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import { ListParamsSearchResults } from '@/library-common-resources/validators/domains/Common/entities/listParams/ListParamsSearchResults'
import { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import type { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import * as routesHelperFunctions from '@/src/lib/routes-helper-functions'
import { TestUtils } from '@/src/lib/tests/TestUtils'

vi.mock('@/src/lib/routes-helper-functions')

const validateExistingConnectionId =
  routesHelperFunctions.validateExistingConnectionId as MockedFunction<
    typeof routesHelperFunctions.validateExistingConnectionId
  >
const validateTestConnectionData =
  routesHelperFunctions.validateTestConnectionData as MockedFunction<
    typeof routesHelperFunctions.validateTestConnectionData
  >

const { createFixture } = TestUtils

/**
 * Builds ES-style list results so controller list behavior can be exercised
 * through the same parsing path as production responses.
 */
function buildConnectionListParamsSearchResults(
  listParams: ConnectionDomain.ConnectionGetListParams,
  hits: ConnectionDomain.ConnectionGetResponse[]
): ListParamsSearchResults {
  const searchResults = createFixture(
    CommonDomain.validators.EsSearchResultsSchema
  )

  searchResults.hits.total = {
    value: hits.length,
    relation: 'eq'
  }

  searchResults.hits.hits = hits.map(hit => ({
    _id: hit.id,
    _index: 'connections',
    _score: null,
    _source: hit
  }))

  return new ListParamsSearchResults(searchResults, listParams)
}

describe('ConnectionController', () => {
  const testEnvironment = TestUtils.createTestEnvironment()
  const flushAsyncWork = async () => {
    await new Promise(resolve => setTimeout(resolve, 0))
  }

  beforeEach(() => {
    testEnvironment.mockClear()
  })

  describe('getConnections', () => {
    const requestId = 'req_list'
    const userId = 'admin@example.com'

    it('success: returns ListParams search results with masked sensitive fields', async () => {
      const params =
        ConnectionDomain.validators.ConnectionGetListParamsSchema.parse({
          page: 1,
          size: 25
        })
      const userContext = { requestId, userId }

      const apiConnection = createFixture(
        ConnectionDomain.validators.ConnectionGetResponseSchema
      )
      apiConnection.id = 'conn_api_1'
      apiConnection.type = 'api'
      apiConnection.config = {
        type: 'api',
        url: 'https://api.example.com',
        auth: {
          type: 'bearer',
          token: 'super-secret-token'
        }
      }

      const searchResults = buildConnectionListParamsSearchResults(params, [
        apiConnection
      ])

      testEnvironment.spies.dataService
        .spyFor('searchDocumentsByListParams')
        .mockResolvedValue(searchResults)

      const result = await testEnvironment.connectionController.getConnections(
        params,
        userContext
      )

      expect(
        testEnvironment.spies.dataService.spyFor('searchDocumentsByListParams')
      ).toHaveBeenCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('connections'),
        params,
        userContext
      )
      expect(result.data).toHaveLength(1)
      expect(result.data[0]).toMatchObject({
        id: 'conn_api_1',
        type: 'api',
        config: {
          type: 'api',
          auth: {
            type: 'bearer',
            token: '*******'
          }
        }
      })
    })
  })

  describe('testConnection', () => {
    const requestId = 'req_123'
    const userId = 'user@example.com'
    const mockConnectionData: ConnectionDomain.ConnectionData = {
      name: 'Test Connection',
      type: 'sql',
      frequency: 'daily',
      config: {
        type: 'sql',
        host: 'localhost',
        port: 5432,
        user: 'testuser',
        password: 'testpass',
        database: 'testdb'
      }
    }

    it('success: tests connection and returns validated response', async () => {
      const mockTestResponse: OrganizationDomain.OrganizationTestConnectionResponse =
        {
          success: true,
          message: 'Connection successful'
        }

      testEnvironment.spies.ehrConnectionService
        .spyFor('testConnection')
        .mockResolvedValue(mockTestResponse)

      const result = await testEnvironment.connectionController.testConnection(
        mockConnectionData,
        requestId,
        userId
      )

      expect(result).toEqual(mockTestResponse)
      expect(
        testEnvironment.spies.ehrConnectionService.spyFor('testConnection')
      ).toHaveBeenCalledWith(mockConnectionData, requestId, userId)
      expect(testEnvironment.spies.logger.spyFor('info')).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Testing connection using EHRConnectionService'
        })
      )
      expect(testEnvironment.spies.logger.spyFor('info')).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Connection test completed',
          metadata: expect.objectContaining({
            success: true
          })
        })
      )
    })

    it('success: handles failed connection test', async () => {
      const mockTestResponse: OrganizationDomain.OrganizationTestConnectionResponse =
        {
          success: false,
          message: 'Connection failed: Authentication error',
          error: 'UNAUTHORIZED'
        }

      testEnvironment.spies.ehrConnectionService
        .spyFor('testConnection')
        .mockResolvedValue(mockTestResponse)

      const result = await testEnvironment.connectionController.testConnection(
        mockConnectionData,
        requestId,
        userId
      )

      expect(result).toEqual(mockTestResponse)
      expect(result.success).toBe(false)
      expect(result.error).toBe('UNAUTHORIZED')
    })

    it('error: propagates error from ehrConnectionService', async () => {
      const mockError = new Error('Service unavailable')

      testEnvironment.spies.ehrConnectionService
        .spyFor('testConnection')
        .mockRejectedValue(mockError)

      await expect(
        testEnvironment.connectionController.testConnection(
          mockConnectionData,
          requestId,
          userId
        )
      ).rejects.toThrow('Service unavailable')
    })
  })

  describe('testConnectionById', () => {
    const connectionId = 'conn_123'
    const orgId = 'org_456'
    const requestId = 'req_abc'
    const userId = 'user@example.com'

    beforeEach(() => {
      validateExistingConnectionId.mockResolvedValue(undefined)
    })

    it('success: tests connection by ID and returns validated response', async () => {
      const mockTestResponse: ConnectionDomain.ConnectionTestResponse = {
        success: true,
        message: 'Connection test successful'
      }

      testEnvironment.spies.ehrConnectionService
        .spyFor('testConnectionbyId')
        .mockResolvedValue(mockTestResponse)

      const result =
        await testEnvironment.connectionController.testConnectionById(
          connectionId,
          orgId,
          requestId,
          userId
        )

      expect(result).toEqual(mockTestResponse)
      expect(validateExistingConnectionId).toHaveBeenCalledWith(
        expect.any(Object),
        connectionId,
        orgId
      )
      expect(
        testEnvironment.spies.ehrConnectionService.spyFor('testConnectionbyId')
      ).toHaveBeenCalledWith(connectionId, orgId, requestId, userId)
      expect(testEnvironment.spies.logger.spyFor('info')).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Testing connection by ID using EHRConnectionService',
          metadata: expect.objectContaining({
            connectionId
          })
        })
      )
      expect(testEnvironment.spies.logger.spyFor('info')).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Connection test by ID completed',
          metadata: expect.objectContaining({
            success: true
          })
        })
      )
    })

    it('success: handles failed connection test by ID', async () => {
      const mockTestResponse: ConnectionDomain.ConnectionTestResponse = {
        success: false,
        message: 'Connection failed: Timeout',
        error: 'TIMEOUT'
      }

      testEnvironment.spies.ehrConnectionService
        .spyFor('testConnectionbyId')
        .mockResolvedValue(mockTestResponse)

      const result =
        await testEnvironment.connectionController.testConnectionById(
          connectionId,
          orgId,
          requestId,
          userId
        )

      expect(result).toEqual(mockTestResponse)
      expect(result.success).toBe(false)
      expect(result.error).toBe('TIMEOUT')
    })

    it('error: throws when connection validation fails', async () => {
      const validationError = new Error('Connection not found')
      validateExistingConnectionId.mockRejectedValue(validationError)

      await expect(
        testEnvironment.connectionController.testConnectionById(
          connectionId,
          orgId,
          requestId,
          userId
        )
      ).rejects.toThrow('Connection not found')

      expect(
        testEnvironment.spies.ehrConnectionService.spyFor('testConnectionbyId')
      ).not.toHaveBeenCalled()
    })

    it('error: propagates error from ehrConnectionService', async () => {
      const mockError = new Error('Database error')

      testEnvironment.spies.ehrConnectionService
        .spyFor('testConnectionbyId')
        .mockRejectedValue(mockError)

      await expect(
        testEnvironment.connectionController.testConnectionById(
          connectionId,
          orgId,
          requestId,
          userId
        )
      ).rejects.toThrow('Database error')
    })

    it('error: marks the organization as error when testing by ID throws', async () => {
      const mockError = new Error('Database error')

      testEnvironment.spies.ehrConnectionService
        .spyFor('testConnectionbyId')
        .mockRejectedValue(mockError)

      testEnvironment.spies.organizationsController
        .spyFor('updateOrganizationConnectionTestStatus')
        .mockResolvedValue(undefined)

      await expect(
        testEnvironment.connectionController.testConnectionById(
          connectionId,
          orgId,
          requestId,
          userId
        )
      ).rejects.toThrow('Database error')

      expect(
        testEnvironment.spies.organizationsController.spyFor(
          'updateOrganizationConnectionTestStatus'
        )
      ).toHaveBeenCalledWith(orgId, false, requestId, userId, connectionId)
    })

    it('success: updates organization status after testing by ID', async () => {
      const mockTestResponse: ConnectionDomain.ConnectionTestResponse = {
        success: true,
        message: 'Connection test successful'
      }

      testEnvironment.spies.ehrConnectionService
        .spyFor('testConnectionbyId')
        .mockResolvedValue(mockTestResponse)

      testEnvironment.spies.organizationsController
        .spyFor('updateOrganizationConnectionTestStatus')
        .mockResolvedValue(undefined)

      await testEnvironment.connectionController.testConnectionById(
        connectionId,
        orgId,
        requestId,
        userId
      )

      expect(
        testEnvironment.spies.organizationsController.spyFor(
          'updateOrganizationConnectionTestStatus'
        )
      ).toHaveBeenCalledWith(orgId, true, requestId, userId, connectionId)
    })

    it('success: updates organization status with false when connection test fails by ID', async () => {
      const mockTestResponse: ConnectionDomain.ConnectionTestResponse = {
        success: false,
        message: 'Connection failed: Timeout',
        error: 'TIMEOUT'
      }

      testEnvironment.spies.ehrConnectionService
        .spyFor('testConnectionbyId')
        .mockResolvedValue(mockTestResponse)

      testEnvironment.spies.organizationsController
        .spyFor('updateOrganizationConnectionTestStatus')
        .mockResolvedValue(undefined)

      await testEnvironment.connectionController.testConnectionById(
        connectionId,
        orgId,
        requestId,
        userId
      )

      expect(
        testEnvironment.spies.organizationsController.spyFor(
          'updateOrganizationConnectionTestStatus'
        )
      ).toHaveBeenCalledWith(orgId, false, requestId, userId, connectionId)
    })
  })

  describe('getConnectionById', () => {
    const connectionId = 'conn_789'
    const requestId = 'req_def'
    const userId = 'user@example.com'

    it('success: retrieves and validates connection by ID', async () => {
      const mockConnection = createFixture(
        ConnectionDomain.validators.ConnectionGetResponseSchema
      )

      testEnvironment.spies.ehrConnectionService
        .spyFor('getConnectionById')
        .mockResolvedValue(mockConnection)

      const result =
        await testEnvironment.connectionController.getConnectionById(
          connectionId,
          requestId,
          userId
        )

      expect(result).toEqual(mockConnection)
      expect(
        testEnvironment.spies.ehrConnectionService.spyFor('getConnectionById')
      ).toHaveBeenCalledWith(connectionId, requestId, userId)
      expect(testEnvironment.spies.logger.spyFor('info')).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Retrieving connection by ID',
          metadata: expect.objectContaining({
            connectionId
          })
        })
      )
      expect(testEnvironment.spies.logger.spyFor('info')).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Connection retrieved successfully',
          metadata: expect.objectContaining({
            connectionId,
            connectionType: expect.any(String)
          })
        })
      )
    })

    it('success: masks sensitive data in connection config', async () => {
      const mockConnection = createFixture(
        ConnectionDomain.validators.ConnectionGetResponseSchema
      )
      mockConnection.id = connectionId
      mockConnection.type = 'sql'
      mockConnection.config = {
        type: 'sql',
        host: 'localhost',
        port: 5432,
        user: 'testuser',
        database: 'testdb'
      }

      testEnvironment.spies.ehrConnectionService
        .spyFor('getConnectionById')
        .mockResolvedValue(mockConnection)

      const result =
        await testEnvironment.connectionController.getConnectionById(
          connectionId,
          requestId,
          userId
        )

      // Password should already be omitted in the response schema
      expect(result.config).not.toHaveProperty('password')
      expect(result.config.type).toBe('sql')
      if (result.config.type === 'sql') {
        expect(result.config.host).toBe('localhost')
        expect(result.config.user).toBe('testuser')
      }
    })

    it('error: propagates error from ehrConnectionService', async () => {
      const mockError = new Error('Connection not found')

      testEnvironment.spies.ehrConnectionService
        .spyFor('getConnectionById')
        .mockRejectedValue(mockError)

      await expect(
        testEnvironment.connectionController.getConnectionById(
          connectionId,
          requestId,
          userId
        )
      ).rejects.toThrow('Connection not found')
    })
  })

  describe('testConnectionWithPartialUpdate', () => {
    const connectionId = 'conn_partial_test'
    const requestId = 'req_partial_test'
    const userId = 'user@example.com'
    const partialUpdate: ConnectionDomain.ConnectionPartialTestBody = {
      config: {
        type: 'smb',
        host: 'nextgenclaimpdf.file.core.windows.net',
        share: 'nextgen-claims',
        port: 445,
        user: 'azure-user'
      }
    }

    it('success: tests connection with partial SMB updates', async () => {
      const mockResponse: ConnectionDomain.ConnectionTestResponse = {
        success: true,
        message: 'Connection test successful'
      }

      testEnvironment.spies.ehrConnectionService
        .spyFor('testConnectionWithPartialUpdate')
        .mockResolvedValue(mockResponse)

      const result =
        await testEnvironment.connectionController.testConnectionWithPartialUpdate(
          connectionId,
          partialUpdate,
          requestId,
          userId
        )

      expect(result).toEqual(mockResponse)
      expect(
        testEnvironment.spies.ehrConnectionService.spyFor(
          'testConnectionWithPartialUpdate'
        )
      ).toHaveBeenCalledWith(connectionId, partialUpdate, requestId, userId)
    })

    it('error: propagates error from ehrConnectionService', async () => {
      testEnvironment.spies.ehrConnectionService
        .spyFor('testConnectionWithPartialUpdate')
        .mockRejectedValue(new Error('SMB auth failed'))

      await expect(
        testEnvironment.connectionController.testConnectionWithPartialUpdate(
          connectionId,
          partialUpdate,
          requestId,
          userId
        )
      ).rejects.toThrow('SMB auth failed')
    })

    it('error: does not update organization status when partial update test throws', async () => {
      const orgId = 'org_789'

      testEnvironment.spies.ehrConnectionService
        .spyFor('testConnectionWithPartialUpdate')
        .mockRejectedValue(new Error('SMB auth failed'))

      await expect(
        testEnvironment.connectionController.testConnectionWithPartialUpdate(
          connectionId,
          partialUpdate,
          requestId,
          userId,
          orgId
        )
      ).rejects.toThrow('SMB auth failed')

      expect(
        testEnvironment.spies.organizationsController.spyFor(
          'updateOrganizationConnectionTestStatus'
        )
      ).not.toHaveBeenCalled()
    })

    it('success: validates org ownership but does not update org status when orgId is provided', async () => {
      const orgId = 'org_789'
      const mockResponse: ConnectionDomain.ConnectionTestResponse = {
        success: true,
        message: 'Connection test successful'
      }

      testEnvironment.spies.ehrConnectionService
        .spyFor('testConnectionWithPartialUpdate')
        .mockResolvedValue(mockResponse)

      await testEnvironment.connectionController.testConnectionWithPartialUpdate(
        connectionId,
        partialUpdate,
        requestId,
        userId,
        orgId
      )

      expect(validateExistingConnectionId).toHaveBeenCalledWith(
        expect.any(Object),
        connectionId,
        orgId
      )
      expect(
        testEnvironment.spies.organizationsController.spyFor(
          'updateOrganizationConnectionTestStatus'
        )
      ).not.toHaveBeenCalled()
    })

    it('error: rejects partial update test when connection does not belong to org', async () => {
      validateExistingConnectionId.mockRejectedValueOnce(
        new Error('Connection not found for organization')
      )

      await expect(
        testEnvironment.connectionController.testConnectionWithPartialUpdate(
          connectionId,
          partialUpdate,
          requestId,
          userId,
          'org_mismatch'
        )
      ).rejects.toThrow('Connection not found for organization')

      expect(
        testEnvironment.spies.ehrConnectionService.spyFor(
          'testConnectionWithPartialUpdate'
        )
      ).not.toHaveBeenCalled()
    })
  })

  describe('updateConnection', () => {
    const connectionId = 'conn_update'
    const requestId = 'req_update'
    const userId = 'user@example.com'
    const mockConnectionData: ConnectionDomain.ConnectionData = {
      name: 'Updated Connection',
      type: 'sql',
      frequency: 'daily',
      config: {
        type: 'sql',
        host: 'updated-host',
        port: 5432,
        user: 'updateduser',
        password: 'updatedpass',
        database: 'updateddb'
      }
    }

    beforeEach(() => {
      validateTestConnectionData.mockReturnValue(mockConnectionData)
      testEnvironment.spies.connectionController
        .spyFor('recomputeOrganizationsLinkedToConnections')
        .mockResolvedValue([])
    })

    it('success: updates connection and returns validated response', async () => {
      const mockUpdatedConnection = createFixture(
        ConnectionDomain.validators.ConnectionResponseSchema
      )

      testEnvironment.spies.ehrConnectionService
        .spyFor('updateConnection')
        .mockResolvedValue(mockUpdatedConnection)

      const result =
        await testEnvironment.connectionController.updateConnection(
          connectionId,
          mockConnectionData,
          requestId,
          userId
        )

      expect(result).toEqual(mockUpdatedConnection)
      expect(validateTestConnectionData).toHaveBeenCalledWith(
        expect.any(Object),
        mockConnectionData
      )
      expect(
        testEnvironment.spies.ehrConnectionService.spyFor('updateConnection')
      ).toHaveBeenCalledWith(
        connectionId,
        mockConnectionData,
        requestId,
        userId
      )
      expect(testEnvironment.spies.logger.spyFor('info')).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Updating connection by ID',
          metadata: expect.objectContaining({
            connectionId,
            connectionName: mockConnectionData.name,
            connectionType: mockConnectionData.type
          })
        })
      )
      expect(testEnvironment.spies.logger.spyFor('info')).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Connection updated successfully',
          metadata: expect.objectContaining({
            connectionId: mockUpdatedConnection.id,
            connectionType: mockUpdatedConnection.type
          })
        })
      )
    })

    it('success: masks sensitive data in updated connection', async () => {
      const mockUpdatedConnection = createFixture(
        ConnectionDomain.validators.ConnectionResponseSchema
      )
      mockUpdatedConnection.id = connectionId
      mockUpdatedConnection.name = 'Updated Connection'
      mockUpdatedConnection.type = 'sql'
      mockUpdatedConnection.config = {
        type: 'sql',
        host: 'updated-host',
        port: 5432,
        user: 'updateduser',
        database: 'updateddb'
      }

      testEnvironment.spies.ehrConnectionService
        .spyFor('updateConnection')
        .mockResolvedValue(mockUpdatedConnection)

      const result =
        await testEnvironment.connectionController.updateConnection(
          connectionId,
          mockConnectionData,
          requestId,
          userId
        )

      expect(result.config).not.toHaveProperty('password')
      expect(result.config.type).toBe('sql')
      if (result.config.type === 'sql') {
        expect(result.config.host).toBe('updated-host')
        expect(result.config.user).toBe('updateduser')
      }
    })

    it('error: throws when validation fails', async () => {
      const validationError = new Error('Invalid connection data')
      validateTestConnectionData.mockImplementation(() => {
        throw validationError
      })

      await expect(
        testEnvironment.connectionController.updateConnection(
          connectionId,
          mockConnectionData,
          requestId,
          userId
        )
      ).rejects.toThrow('Invalid connection data')

      expect(
        testEnvironment.spies.ehrConnectionService.spyFor('updateConnection')
      ).not.toHaveBeenCalled()
    })

    it('error: propagates error from ehrConnectionService', async () => {
      const mockError = new Error('Update failed')

      testEnvironment.spies.ehrConnectionService
        .spyFor('updateConnection')
        .mockRejectedValue(mockError)

      await expect(
        testEnvironment.connectionController.updateConnection(
          connectionId,
          mockConnectionData,
          requestId,
          userId
        )
      ).rejects.toThrow('Update failed')
    })

    it('success: preserves error field in updated connection', async () => {
      const mockUpdatedConnection = createFixture(
        ConnectionDomain.validators.ConnectionResponseSchema
      )
      mockUpdatedConnection.error = 'Previous connection error'

      testEnvironment.spies.ehrConnectionService
        .spyFor('updateConnection')
        .mockResolvedValue(mockUpdatedConnection)

      const result =
        await testEnvironment.connectionController.updateConnection(
          connectionId,
          mockConnectionData,
          requestId,
          userId
        )

      expect(result.error).toBe('Previous connection error')
    })

    it('success: delegates linked organization recomputation after update', async () => {
      const mockUpdatedConnection = createFixture(
        ConnectionDomain.validators.ConnectionResponseSchema
      )

      testEnvironment.spies.ehrConnectionService
        .spyFor('updateConnection')
        .mockResolvedValue(mockUpdatedConnection)

      await testEnvironment.connectionController.updateConnection(
        connectionId,
        mockConnectionData,
        requestId,
        userId
      )

      expect(
        testEnvironment.spies.connectionController.spyFor(
          'recomputeOrganizationsLinkedToConnections'
        )
      ).toHaveBeenCalledWith([connectionId], requestId, userId)
    })

    it('success: waits for linked organization recomputation before returning', async () => {
      const mockUpdatedConnection = createFixture(
        ConnectionDomain.validators.ConnectionResponseSchema
      )
      let resolveRecompute: ((organizationIds: string[]) => void) | undefined

      const recomputePromise = new Promise<string[]>(resolve => {
        resolveRecompute = resolve
      })

      testEnvironment.spies.ehrConnectionService
        .spyFor('updateConnection')
        .mockResolvedValue(mockUpdatedConnection)
      testEnvironment.spies.connectionController
        .spyFor('recomputeOrganizationsLinkedToConnections')
        .mockReturnValue(recomputePromise)

      let settled = false
      const resultPromise = testEnvironment.connectionController
        .updateConnection(connectionId, mockConnectionData, requestId, userId)
        .then(result => {
          settled = true
          return result
        })

      await flushAsyncWork()
      expect(settled).toBe(false)

      resolveRecompute?.([])

      await expect(resultPromise).resolves.toEqual(mockUpdatedConnection)
      expect(settled).toBe(true)
    })
  })

  describe('updateConnectionPartial', () => {
    const connectionId = 'conn_partial_update'
    const requestId = 'req_partial_update'
    const userId = 'user@example.com'
    const mockConnectionData: ConnectionDomain.ConnectionUpdateRequest = {
      name: 'Updated File Share Connection',
      type: 'smb',
      frequency: 'daily',
      config: {
        type: 'smb',
        host: 'nextgenclaimpdf.file.core.windows.net',
        share: 'nextgen-claims',
        port: 445,
        user: 'azure-user'
      }
    }

    beforeEach(() => {
      validateExistingConnectionId.mockResolvedValue(undefined)
      validateTestConnectionData.mockReturnValue(mockConnectionData)
      testEnvironment.spies.connectionController
        .spyFor('recomputeOrganizationsLinkedToConnections')
        .mockResolvedValue([])
    })

    it('success: updates SMB connection with partial payload', async () => {
      const mockUpdatedConnection = createFixture(
        ConnectionDomain.validators.ConnectionUpdateResponseSchema
      )

      testEnvironment.spies.ehrConnectionService
        .spyFor('updateConnectionPartial')
        .mockResolvedValue(mockUpdatedConnection)

      const result =
        await testEnvironment.connectionController.updateConnectionPartial(
          connectionId,
          mockConnectionData,
          requestId,
          userId
        )

      expect(result).toEqual(mockUpdatedConnection)
      expect(validateTestConnectionData).toHaveBeenCalledWith(
        expect.any(Object),
        mockConnectionData
      )
      expect(
        testEnvironment.spies.ehrConnectionService.spyFor(
          'updateConnectionPartial'
        )
      ).toHaveBeenCalledWith(
        connectionId,
        mockConnectionData,
        requestId,
        userId
      )
    })

    it('error: throws when validation fails', async () => {
      validateTestConnectionData.mockImplementation(() => {
        throw new Error('Invalid partial connection data')
      })

      await expect(
        testEnvironment.connectionController.updateConnectionPartial(
          connectionId,
          mockConnectionData,
          requestId,
          userId
        )
      ).rejects.toThrow('Invalid partial connection data')

      expect(
        testEnvironment.spies.ehrConnectionService.spyFor(
          'updateConnectionPartial'
        )
      ).not.toHaveBeenCalled()
    })

    it('success: delegates linked organization recomputation after partial update', async () => {
      const mockUpdatedConnection = createFixture(
        ConnectionDomain.validators.ConnectionUpdateResponseSchema
      )

      testEnvironment.spies.ehrConnectionService
        .spyFor('updateConnectionPartial')
        .mockResolvedValue(mockUpdatedConnection)

      await testEnvironment.connectionController.updateConnectionPartial(
        connectionId,
        mockConnectionData,
        requestId,
        userId
      )

      expect(
        testEnvironment.spies.connectionController.spyFor(
          'recomputeOrganizationsLinkedToConnections'
        )
      ).toHaveBeenCalledWith([connectionId], requestId, userId)
    })

    it('success: validates organization ownership when orgId is supplied', async () => {
      const mockUpdatedConnection = createFixture(
        ConnectionDomain.validators.ConnectionUpdateResponseSchema
      )

      testEnvironment.spies.ehrConnectionService
        .spyFor('updateConnectionPartial')
        .mockResolvedValue(mockUpdatedConnection)

      await testEnvironment.connectionController.updateConnectionPartial(
        connectionId,
        mockConnectionData,
        requestId,
        userId,
        'org_123'
      )

      expect(validateExistingConnectionId).toHaveBeenCalledWith(
        expect.any(Object),
        connectionId,
        'org_123'
      )
    })

    it('error: rejects a missing organization before updating the connection', async () => {
      validateExistingConnectionId.mockRejectedValueOnce(
        new Error("Document 'invalid-org' not found")
      )

      await expect(
        testEnvironment.connectionController.updateConnectionPartial(
          connectionId,
          mockConnectionData,
          requestId,
          userId,
          'invalid-org'
        )
      ).rejects.toThrow("Document 'invalid-org' not found")

      expect(validateTestConnectionData).not.toHaveBeenCalled()
      expect(
        testEnvironment.spies.ehrConnectionService.spyFor(
          'updateConnectionPartial'
        )
      ).not.toHaveBeenCalled()
    })
  })

  describe('recomputeOrganizationsLinkedToConnections', () => {
    const connectionId = 'conn-linked'
    const requestId = 'req-linked'
    const userId = 'user@example.com'

    it('success: recomputes each affected organization once after a connection update', async () => {
      testEnvironment.spies.organizationsController
        .spyFor('connectionExists')
        .mockResolvedValue(true)
      testEnvironment.spies.organizationsController
        .spyFor('getOrganizationIdsLinkedToConnection')
        .mockResolvedValue(['org-linked'])
      testEnvironment.spies.organizationsController
        .spyFor('getOrganizationDetails')
        .mockImplementation(async orgId => ({
          id: orgId,
          name: `Organization ${orgId}`,
          description: 'Organization description',
          ehr_vendor_id: 'vendor-1',
          connection_id: connectionId,
          connection_ids:
            orgId === 'org-seeded'
              ? [connectionId, 'conn-secondary']
              : [connectionId],
          administrators: [],
          notes: false,
          status: 'healthy',
          created_at: '2026-01-01T00:00:00.000Z',
          updated_at: '2026-01-01T00:00:00.000Z'
        }))
      testEnvironment.spies.ehrConnectionService
        .spyFor('testConnectionbyId')
        .mockResolvedValue({ success: true, message: 'ok' })
      testEnvironment.spies.organizationsController
        .spyFor('persistOrganizationConnectionStatus')
        .mockResolvedValue(undefined)

      const result =
        await testEnvironment.connectionController.recomputeOrganizationsLinkedToConnections(
          [connectionId],
          requestId,
          userId,
          ['org-seeded']
        )

      expect(result).toEqual(['org-seeded', 'org-linked'])
      expect(
        testEnvironment.spies.organizationsController.spyFor('connectionExists')
      ).toHaveBeenCalledWith(connectionId, requestId, userId, 0, 5, 50)
      expect(
        testEnvironment.spies.organizationsController.spyFor(
          'getOrganizationIdsLinkedToConnection'
        )
      ).toHaveBeenCalledWith(connectionId, requestId, userId)
      expect(
        testEnvironment.spies.ehrConnectionService.spyFor('testConnectionbyId')
      ).toHaveBeenCalledWith(connectionId, 'org-linked', requestId, userId)
      expect(
        testEnvironment.spies.ehrConnectionService.spyFor('testConnectionbyId')
      ).toHaveBeenCalledWith('conn-secondary', 'org-seeded', requestId, userId)
      expect(
        testEnvironment.spies.organizationsController.spyFor(
          'persistOrganizationConnectionStatus'
        )
      ).toHaveBeenCalledWith('org-linked', true, requestId, userId)
      expect(
        testEnvironment.spies.organizationsController.spyFor(
          'persistOrganizationConnectionStatus'
        )
      ).toHaveBeenCalledWith('org-seeded', true, requestId, userId)
    })

    it('success: skips organizations the caller already recomputed while still refreshing the others', async () => {
      testEnvironment.spies.organizationsController
        .spyFor('connectionExists')
        .mockResolvedValue(true)
      testEnvironment.spies.organizationsController
        .spyFor('getOrganizationIdsLinkedToConnection')
        .mockResolvedValue(['org-just-updated', 'org-linked'])
      testEnvironment.spies.organizationsController
        .spyFor('getOrganizationDetails')
        .mockImplementation(async orgId => ({
          id: orgId,
          name: `Organization ${orgId}`,
          description: 'Organization description',
          ehr_vendor_id: 'vendor-1',
          connection_id: connectionId,
          connection_ids: [connectionId],
          administrators: [],
          notes: false,
          status: 'healthy',
          created_at: '2026-01-01T00:00:00.000Z',
          updated_at: '2026-01-01T00:00:00.000Z'
        }))
      testEnvironment.spies.ehrConnectionService
        .spyFor('testConnectionbyId')
        .mockResolvedValue({ success: true, message: 'ok' })
      testEnvironment.spies.organizationsController
        .spyFor('persistOrganizationConnectionStatus')
        .mockResolvedValue(undefined)

      const result =
        await testEnvironment.connectionController.recomputeOrganizationsLinkedToConnections(
          [connectionId],
          requestId,
          userId,
          [],
          ['org-just-updated']
        )

      expect(result).toEqual(['org-linked'])

      // The skipped organization's connections are not tested a second time.
      expect(
        testEnvironment.spies.ehrConnectionService.spyFor('testConnectionbyId')
      ).toHaveBeenCalledTimes(1)
      expect(
        testEnvironment.spies.ehrConnectionService.spyFor('testConnectionbyId')
      ).toHaveBeenCalledWith(connectionId, 'org-linked', requestId, userId)
      expect(
        testEnvironment.spies.organizationsController.spyFor(
          'persistOrganizationConnectionStatus'
        )
      ).toHaveBeenCalledTimes(1)
      expect(
        testEnvironment.spies.organizationsController.spyFor(
          'persistOrganizationConnectionStatus'
        )
      ).toHaveBeenCalledWith('org-linked', true, requestId, userId)
    })

    it('success: marks an affected organization as error when any linked connection test fails', async () => {
      testEnvironment.spies.organizationsController
        .spyFor('connectionExists')
        .mockResolvedValue(true)
      testEnvironment.spies.organizationsController
        .spyFor('getOrganizationIdsLinkedToConnection')
        .mockResolvedValue(['org-linked'])
      testEnvironment.spies.organizationsController
        .spyFor('getOrganizationDetails')
        .mockResolvedValue({
          id: 'org-linked',
          name: 'Linked organization',
          description: 'Organization description',
          ehr_vendor_id: 'vendor-1',
          connection_id: connectionId,
          connection_ids: [connectionId, 'conn-failing'],
          administrators: [],
          notes: false,
          status: 'healthy',
          created_at: '2026-01-01T00:00:00.000Z',
          updated_at: '2026-01-01T00:00:00.000Z'
        })
      testEnvironment.spies.ehrConnectionService
        .spyFor('testConnectionbyId')
        .mockImplementation(async testedConnectionId => ({
          success: testedConnectionId !== 'conn-failing',
          message: 'ok'
        }))
      testEnvironment.spies.organizationsController
        .spyFor('persistOrganizationConnectionStatus')
        .mockResolvedValue(undefined)

      await testEnvironment.connectionController.recomputeOrganizationsLinkedToConnections(
        [connectionId],
        requestId,
        userId
      )

      expect(
        testEnvironment.spies.organizationsController.spyFor(
          'persistOrganizationConnectionStatus'
        )
      ).toHaveBeenCalledWith('org-linked', false, requestId, userId)
    })

    it('error: throws when the updated connection never becomes searchable', async () => {
      testEnvironment.spies.organizationsController
        .spyFor('connectionExists')
        .mockResolvedValue(false)

      await expect(
        testEnvironment.connectionController.recomputeOrganizationsLinkedToConnections(
          [connectionId],
          requestId,
          userId
        )
      ).rejects.toThrow(
        `Updated connection ${connectionId} was not searchable after update`
      )

      expect(
        testEnvironment.spies.organizationsController.spyFor(
          'getOrganizationIdsLinkedToConnection'
        )
      ).not.toHaveBeenCalled()
    })
  })

  describe('checkOrganizationConnections', () => {
    const requestId = 'req-check-org-connections'
    const userId = 'system'

    it('success: aggregates results across single-slot and multi-connection organizations', async () => {
      const organizations = [
        {
          id: 'org-1',
          name: 'Organization 1',
          ehr_vendor_id: 'vendor-1',
          created_at: '2026-01-01T00:00:00.000Z',
          updated_at: '2026-01-01T00:00:00.000Z',
          connection_ids: ['conn-1']
        },
        {
          id: 'org-2',
          name: 'Organization 2',
          ehr_vendor_id: 'vendor-2',
          created_at: '2026-01-01T00:00:00.000Z',
          updated_at: '2026-01-01T00:00:00.000Z',
          connection_ids: ['conn-2', 'conn-3']
        },
        {
          id: 'org-3',
          name: 'Organization 3',
          ehr_vendor_id: 'vendor-3',
          created_at: '2026-01-01T00:00:00.000Z',
          updated_at: '2026-01-01T00:00:00.000Z'
        }
      ] satisfies OrganizationDomain.OrganizationSummaryGetResponse[]

      testEnvironment.spies.organizationsController
        .spyFor('getAllOrganizations')
        .mockResolvedValue(organizations)

      // The bulk health check calls the EHR service directly (not testConnectionById)
      // to avoid per-connection org status races; status is written once per org after aggregation.
      testEnvironment.spies.ehrConnectionService
        .spyFor('testConnectionbyId')
        .mockImplementation(async connectionId => {
          if (connectionId === 'conn-3') {
            throw new Error('Connection timeout')
          }
          return { success: true, message: 'Connection test successful' }
        })

      testEnvironment.spies.organizationsController
        .spyFor('updateOrganizationConnectionTestStatus')
        .mockResolvedValue(undefined)

      const result =
        await testEnvironment.connectionController.checkOrganizationConnections(
          requestId,
          userId
        )

      expect(result).toEqual({
        totalOrganizations: 3,
        skippedOrganizations: 1,
        checkedConnections: 3,
        successfulChecks: 2,
        failedChecks: 1
      })

      expect(
        testEnvironment.spies.organizationsController.spyFor(
          'getAllOrganizations'
        )
      ).toHaveBeenCalledWith(requestId, userId)
      expect(
        testEnvironment.spies.ehrConnectionService.spyFor('testConnectionbyId')
      ).toHaveBeenCalledTimes(3)

      // org-1: conn-1 succeeds → healthy
      expect(
        testEnvironment.spies.organizationsController.spyFor(
          'updateOrganizationConnectionTestStatus'
        )
      ).toHaveBeenCalledWith('org-1', true, requestId, userId, undefined)

      // org-2: conn-2 succeeds but conn-3 fails → not all succeeded → error
      expect(
        testEnvironment.spies.organizationsController.spyFor(
          'updateOrganizationConnectionTestStatus'
        )
      ).toHaveBeenCalledWith('org-2', false, requestId, userId, undefined)
    })

    it('success: returns empty summary when no organizations exist', async () => {
      testEnvironment.spies.organizationsController
        .spyFor('getAllOrganizations')
        .mockResolvedValue([])

      const testConnectionbyIdSpy =
        testEnvironment.spies.ehrConnectionService.spyFor('testConnectionbyId')

      const result =
        await testEnvironment.connectionController.checkOrganizationConnections(
          requestId,
          userId
        )

      expect(result).toEqual({
        totalOrganizations: 0,
        skippedOrganizations: 0,
        checkedConnections: 0,
        successfulChecks: 0,
        failedChecks: 0
      })
      expect(testConnectionbyIdSpy).not.toHaveBeenCalled()
    })

    it('error: propagates error when organization retrieval fails', async () => {
      const mockError = new Error('Failed to fetch organizations')

      testEnvironment.spies.organizationsController
        .spyFor('getAllOrganizations')
        .mockRejectedValue(mockError)

      await expect(
        testEnvironment.connectionController.checkOrganizationConnections(
          requestId,
          userId
        )
      ).rejects.toThrow('Failed to fetch organizations')
    })
  })
})
