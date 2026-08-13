import { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import type { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { ConnectionController } from '@/src/controllers/ConnectionController'
import * as routesHelperFunctions from '@/src/lib/routes-helper-functions'
import { TestUtils } from '@/src/lib/tests/TestUtils'

// Mock the validation functions
jest.mock('@/src/lib/routes-helper-functions')

const validateExistingConnectionId =
  routesHelperFunctions.validateExistingConnectionId as jest.MockedFunction<
    typeof routesHelperFunctions.validateExistingConnectionId
  >
const validateTestConnectionData =
  routesHelperFunctions.validateTestConnectionData as jest.MockedFunction<
    typeof routesHelperFunctions.validateTestConnectionData
  >

const { createFixture } = TestUtils

describe('ConnectionController', () => {
  const testEnvironment = TestUtils.createTestEnvironment()
  let controller: ConnectionController

  beforeEach(() => {
    testEnvironment.logger.level = 'silent'
    testEnvironment.mockClear()
    controller = new ConnectionController(testEnvironment)
    jest.clearAllMocks()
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

      const result = await controller.testConnection(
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

      const result = await controller.testConnection(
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
        controller.testConnection(mockConnectionData, requestId, userId)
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

      const result = await controller.testConnectionById(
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

      const result = await controller.testConnectionById(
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
        controller.testConnectionById(connectionId, orgId, requestId, userId)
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
        controller.testConnectionById(connectionId, orgId, requestId, userId)
      ).rejects.toThrow('Database error')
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

      const result = await controller.getConnectionById(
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
      mockConnection.config.host = 'localhost'
      mockConnection.config.port = 5432
      mockConnection.config.user = 'testuser'
      if ('database' in mockConnection.config) {
        mockConnection.config.database = 'testdb'
      }

      testEnvironment.spies.ehrConnectionService
        .spyFor('getConnectionById')
        .mockResolvedValue(mockConnection)

      const result = await controller.getConnectionById(
        connectionId,
        requestId,
        userId
      )

      // Password should already be omitted in the response schema
      expect(result.config).not.toHaveProperty('password')
      expect(result.config.host).toBe('localhost')
      expect(result.config.user).toBe('testuser')
    })

    it('error: propagates error from ehrConnectionService', async () => {
      const mockError = new Error('Connection not found')

      testEnvironment.spies.ehrConnectionService
        .spyFor('getConnectionById')
        .mockRejectedValue(mockError)

      await expect(
        controller.getConnectionById(connectionId, requestId, userId)
      ).rejects.toThrow('Connection not found')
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
    })

    it('success: updates connection and returns validated response', async () => {
      const mockUpdatedConnection = createFixture(
        ConnectionDomain.validators.ConnectionResponseSchema
      )

      testEnvironment.spies.ehrConnectionService
        .spyFor('updateConnection')
        .mockResolvedValue(mockUpdatedConnection)

      const result = await controller.updateConnection(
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
      mockUpdatedConnection.config.host = 'updated-host'
      mockUpdatedConnection.config.port = 5432
      mockUpdatedConnection.config.user = 'updateduser'
      if ('database' in mockUpdatedConnection.config) {
        mockUpdatedConnection.config.database = 'updateddb'
      }

      testEnvironment.spies.ehrConnectionService
        .spyFor('updateConnection')
        .mockResolvedValue(mockUpdatedConnection)

      const result = await controller.updateConnection(
        connectionId,
        mockConnectionData,
        requestId,
        userId
      )

      // Password should already be omitted in the response schema
      expect(result.config).not.toHaveProperty('password')
      expect(result.config.host).toBe('updated-host')
      expect(result.config.user).toBe('updateduser')
    })

    it('error: throws when validation fails', async () => {
      const validationError = new Error('Invalid connection data')
      validateTestConnectionData.mockImplementation(() => {
        throw validationError
      })

      await expect(
        controller.updateConnection(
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
        controller.updateConnection(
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

      const result = await controller.updateConnection(
        connectionId,
        mockConnectionData,
        requestId,
        userId
      )

      expect(result.error).toBe('Previous connection error')
    })
  })
})
