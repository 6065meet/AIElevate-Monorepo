// import type { Schemas } from '@/library-common-resources/schemas'
// import type { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
// import { ConnectionController } from '../../controllers/ConnectionController'
// import { logger } from '../../lib/logger'
// import * as routeHelpers from '../../lib/routes-helper-functions'
// import { ConnectionManager } from '../../managers/ConnectionManager'
// 
// jest.mock('../../lib/logger', () => ({
//   logger: {
//     error: jest.fn(),
//     info: jest.fn()
//   }
// }))
// 
// jest.mock('../../lib/routes-helper-functions')
// 
// jest.mock('../../managers/ConnectionManager')
// 
// const mockValidateTestConnectionData =
//   routeHelpers.validateTestConnectionData as jest.MockedFunction<
//     typeof routeHelpers.validateTestConnectionData
//   >
// 
// const MockedConnectionManager = ConnectionManager as jest.MockedClass<
//   typeof ConnectionManager
// >
// 
// describe('ConnectionController', () => {
//   let connectionController: ConnectionController
//   let mockConnectionManager: jest.Mocked<ConnectionManager>
// 
//   const mockRequestId = 'req-12345'
//   const mockUserId = 'user-67890'
//   const mockConnectionId = 'conn-12345'
//   const mockOrgId = 'org-12345'
// 
//   const mockSQLConnectionData: ConnectionDomain.ConnectionData = {
//     name: 'Test SQL Connection',
//     type: 'sql',
//     frequency: 'daily',
//     time: '02:00:00',
//     config: {
//       host: 'db.test.com',
//       port: 5432,
//       user: 'testuser',
//       password: 'dGVzdHBhc3M=', // Base64 encoded "testpass"
//       database: 'testdb'
//     }
//   }
// 
//   // Expected data after validation (password decoded)
//   const mockSQLConnectionDataDecoded: ConnectionDomain.ConnectionData = {
//     name: 'Test SQL Connection',
//     type: 'sql',
//     frequency: 'daily',
//     time: '02:00:00',
//     config: {
//       host: 'db.test.com',
//       port: 5432,
//       user: 'testuser',
//       password: 'testpass', // Decoded password
//       database: 'testdb'
//     }
//   }
// 
//   const mockSQLConnectionDocument: ConnectionDomain.ConnectionGetResponse = {
//     id: mockConnectionId,
//     name: 'Test SQL Connection',
//     type: 'sql',
//     frequency: 'daily',
//     time: '02:00:00',
//     config: {
//       host: 'db.test.com',
//       port: 5432,
//       user: 'testuser',
//       database: 'testdb'
//     },
//     created_at: '2025-07-03T10:00:00Z',
//     updated_at: '2025-07-03T12:00:00Z'
//   }
// 
//   const mockTestResponse: ConnectionDomain.ConnectionTestResponse = {
//     success: true,
//     message: 'Connection test successful'
//   }
// 
//   const mockTestFailureResponse: ConnectionDomain.ConnectionTestResponse = {
//     success: false,
//     message: 'Connection test failed',
//     error: 'UNAUTHORIZED'
//   }
// 
//   beforeEach(() => {
//     jest.resetAllMocks()
// 
//     // Create mock instance
//     mockConnectionManager = {
//       testConnection: jest.fn(),
//       testConnectionById: jest.fn(),
//       getConnectionById: jest.fn(),
//       updateConnection: jest.fn(),
//       createConnection: jest.fn(),
//       deleteConnection: jest.fn(),
//       getSupportedConnections: jest.fn()
//     } as unknown as jest.Mocked<ConnectionManager>
// 
//     // Mock the constructor to return our mock instance
//     MockedConnectionManager.mockImplementation(() => mockConnectionManager)
// 
//     // Setup validateTestConnectionData mock to decode Base64 passwords like the real function
//     mockValidateTestConnectionData.mockImplementation(data => {
//       if (
//         data.type === 'sql' &&
//         typeof data.config === 'object' &&
//         data.config !== null &&
//         'password' in data.config
//       ) {
//         try {
//           const decodedPassword = Buffer.from(
//             data.config.password,
//             'base64'
//           ).toString('utf-8')
//           return {
//             ...data,
//             config: {
//               ...data.config,
//               password: decodedPassword
//             }
//           }
//         } catch {
//           // If Base64 decoding fails, return original data
//           return data
//         }
//       }
//       return data
//     })
// 
//     // Initialize ConnectionController
//     connectionController = new ConnectionController()
//   })
// 
//   describe('constructor', () => {
//     it('should create instance and initialize ConnectionManager', () => {
//       expect(MockedConnectionManager).toHaveBeenCalledTimes(1)
//       expect(connectionController).toBeInstanceOf(ConnectionController)
//     })
//   })
// 
//   describe('testConnection', () => {
//     it('should successfully test SQL connection with all parameters', async () => {
//       mockConnectionManager.testConnection.mockResolvedValue(mockTestResponse)
// 
//       const result = await connectionController.testConnection(
//         mockSQLConnectionData,
//         mockRequestId,
//         mockUserId
//       )
// 
//       expect(mockConnectionManager.testConnection).toHaveBeenCalledWith(
//         mockSQLConnectionDataDecoded,
//         mockRequestId,
//         mockUserId
//       )
//       expect(result).toEqual(mockTestResponse)
//     })
// 
//     it('should successfully test connection without userId', async () => {
//       mockConnectionManager.testConnection.mockResolvedValue(mockTestResponse)
// 
//       const result = await connectionController.testConnection(
//         mockSQLConnectionData,
//         mockRequestId
//       )
// 
//       expect(mockConnectionManager.testConnection).toHaveBeenCalledWith(
//         mockSQLConnectionDataDecoded,
//         mockRequestId,
//         undefined
//       )
//       expect(result).toEqual(mockTestResponse)
//     })
// 
//     it('should return failure response when connection test fails', async () => {
//       mockConnectionManager.testConnection.mockResolvedValue(
//         mockTestFailureResponse
//       )
// 
//       const result = await connectionController.testConnection(
//         mockSQLConnectionData,
//         mockRequestId,
//         mockUserId
//       )
// 
//       expect(result).toEqual(mockTestFailureResponse)
//       expect(mockConnectionManager.testConnection).toHaveBeenCalledWith(
//         mockSQLConnectionDataDecoded,
//         mockRequestId,
//         mockUserId
//       )
//     })
// 
//     it('should handle Error instance when ConnectionManager fails', async () => {
//       const error = new Error('Connection timeout')
//       mockConnectionManager.testConnection.mockRejectedValue(error)
// 
//       await expect(
//         connectionController.testConnection(
//           mockSQLConnectionData,
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toThrow('Connection timeout')
// 
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error testing organization connection',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         error: 'Connection timeout'
//       })
//     })
// 
//     it('should handle non-Error instance when ConnectionManager fails', async () => {
//       const nonError = 'Network error'
//       mockConnectionManager.testConnection.mockRejectedValue(nonError)
// 
//       await expect(
//         connectionController.testConnection(
//           mockSQLConnectionData,
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toBe(nonError)
// 
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error testing organization connection',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         error: 'Network error'
//       })
//     })
// 
//     it('should handle connection test without userId and with error', async () => {
//       const error = new Error('Database connection failed')
//       mockConnectionManager.testConnection.mockRejectedValue(error)
// 
//       await expect(
//         connectionController.testConnection(
//           mockSQLConnectionData,
//           mockRequestId
//         )
//       ).rejects.toThrow('Database connection failed')
// 
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error testing organization connection',
//         requestId: mockRequestId,
//         userId: undefined,
//         error: 'Database connection failed'
//       })
//     })
// 
//     it('should handle complex object errors properly', async () => {
//       const complexError = {
//         code: 500,
//         message: 'Server error',
//         details: { nested: 'info' }
//       }
//       mockConnectionManager.testConnection.mockRejectedValue(complexError)
// 
//       await expect(
//         connectionController.testConnection(
//           mockSQLConnectionData,
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toBe(complexError)
// 
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error testing organization connection',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         error: '[object Object]'
//       })
//     })
//   })
// 
//   describe('testConnectionById', () => {
//     it('should successfully test connection by ID with all parameters', async () => {
//       mockConnectionManager.testConnectionById.mockResolvedValue(
//         mockTestResponse
//       )
// 
//       const result = await connectionController.testConnectionById(
//         mockConnectionId,
//         mockOrgId,
//         mockRequestId,
//         mockUserId
//       )
// 
//       expect(mockConnectionManager.testConnectionById).toHaveBeenCalledWith(
//         mockConnectionId,
//         mockOrgId,
//         mockRequestId,
//         mockUserId
//       )
//       expect(result).toEqual(mockTestResponse)
//     })
// 
//     it('should successfully test connection by ID without userId', async () => {
//       mockConnectionManager.testConnectionById.mockResolvedValue(
//         mockTestResponse
//       )
// 
//       const result = await connectionController.testConnectionById(
//         mockConnectionId,
//         mockOrgId,
//         mockRequestId
//       )
// 
//       expect(mockConnectionManager.testConnectionById).toHaveBeenCalledWith(
//         mockConnectionId,
//         mockOrgId,
//         mockRequestId,
//         undefined
//       )
//       expect(result).toEqual(mockTestResponse)
//     })
// 
//     it('should return failure response when connection test by ID fails', async () => {
//       mockConnectionManager.testConnectionById.mockResolvedValue(
//         mockTestFailureResponse
//       )
// 
//       const result = await connectionController.testConnectionById(
//         mockConnectionId,
//         mockOrgId,
//         mockRequestId,
//         mockUserId
//       )
// 
//       expect(result).toEqual(mockTestFailureResponse)
//       expect(mockConnectionManager.testConnectionById).toHaveBeenCalledWith(
//         mockConnectionId,
//         mockOrgId,
//         mockRequestId,
//         mockUserId
//       )
//     })
// 
//     it('should handle Error instance when ConnectionManager fails', async () => {
//       const error = new Error('Connection not found')
//       mockConnectionManager.testConnectionById.mockRejectedValue(error)
// 
//       await expect(
//         connectionController.testConnectionById(
//           mockConnectionId,
//           mockOrgId,
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toThrow('Connection not found')
// 
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error testing connection by ID',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           connectionId: mockConnectionId,
//           error: 'Connection not found'
//         }
//       })
//     })
// 
//     it('should handle non-Error instance when ConnectionManager fails', async () => {
//       const nonError = 'Service unavailable'
//       mockConnectionManager.testConnectionById.mockRejectedValue(nonError)
// 
//       await expect(
//         connectionController.testConnectionById(
//           mockConnectionId,
//           mockOrgId,
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toBe(nonError)
// 
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error testing connection by ID',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           connectionId: mockConnectionId,
//           error: 'Service unavailable'
//         }
//       })
//     })
// 
//     it('should handle 404 error when connection not found', async () => {
//       const notFoundError = new Error('Connection with ID conn-404 not found')
//       ;(notFoundError as any).status = 404
//       mockConnectionManager.testConnectionById.mockRejectedValue(notFoundError)
// 
//       await expect(
//         connectionController.testConnectionById(
//           'conn-404',
//           mockOrgId,
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toThrow(notFoundError)
// 
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error testing connection by ID',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           connectionId: 'conn-404',
//           error: 'Connection with ID conn-404 not found'
//         }
//       })
//     })
// 
//     it('should handle connection test by ID without userId and with error', async () => {
//       const error = new Error('Authentication failed')
//       mockConnectionManager.testConnectionById.mockRejectedValue(error)
// 
//       await expect(
//         connectionController.testConnectionById(
//           mockConnectionId,
//           mockOrgId,
//           mockRequestId
//         )
//       ).rejects.toThrow('Authentication failed')
// 
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error testing connection by ID',
//         requestId: mockRequestId,
//         userId: undefined,
//         metadata: {
//           connectionId: mockConnectionId,
//           error: 'Authentication failed'
//         }
//       })
//     })
// 
//     it('should handle complex object errors properly', async () => {
//       const complexError = {
//         status: 500,
//         data: { message: 'Internal server error' }
//       }
//       mockConnectionManager.testConnectionById.mockRejectedValue(complexError)
// 
//       await expect(
//         connectionController.testConnectionById(
//           mockConnectionId,
//           mockOrgId,
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toBe(complexError)
// 
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error testing connection by ID',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           connectionId: mockConnectionId,
//           error: '[object Object]'
//         }
//       })
//     })
//   })
// 
//   describe('getConnectionById', () => {
//     it('should successfully retrieve SQL connection by ID with all parameters', async () => {
//       mockConnectionManager.getConnectionById.mockResolvedValue(
//         mockSQLConnectionDocument
//       )
// 
//       const result = await connectionController.getConnectionById(
//         mockConnectionId,
//         mockRequestId,
//         mockUserId
//       )
// 
//       expect(mockConnectionManager.getConnectionById).toHaveBeenCalledWith(
//         mockConnectionId,
//         mockRequestId,
//         mockUserId
//       )
//       expect(result).toEqual(mockSQLConnectionDocument)
//       expect(logger.info).toHaveBeenCalledWith({
//         message: 'Connection retrieved successfully',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           connectionId: mockConnectionId
//         }
//       })
//     })
// 
//     it('should successfully retrieve connection by ID without userId', async () => {
//       mockConnectionManager.getConnectionById.mockResolvedValue(
//         mockSQLConnectionDocument
//       )
// 
//       const result = await connectionController.getConnectionById(
//         mockConnectionId,
//         mockRequestId
//       )
// 
//       expect(mockConnectionManager.getConnectionById).toHaveBeenCalledWith(
//         mockConnectionId,
//         mockRequestId,
//         undefined
//       )
//       expect(result).toEqual(mockSQLConnectionDocument)
//       expect(logger.info).toHaveBeenCalledWith({
//         message: 'Connection retrieved successfully',
//         requestId: mockRequestId,
//         userId: undefined,
//         metadata: {
//           connectionId: mockConnectionId
//         }
//       })
//     })
// 
//     it('should handle Error instance when ConnectionManager fails', async () => {
//       const error = new Error('Connection not found')
//       mockConnectionManager.getConnectionById.mockRejectedValue(error)
// 
//       await expect(
//         connectionController.getConnectionById(
//           mockConnectionId,
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toThrow('Connection not found')
// 
//       expect(mockConnectionManager.getConnectionById).toHaveBeenCalledWith(
//         mockConnectionId,
//         mockRequestId,
//         mockUserId
//       )
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error retrieving connection by ID',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           connectionId: mockConnectionId,
//           error: 'Connection not found'
//         }
//       })
//       expect(logger.info).not.toHaveBeenCalled()
//     })
// 
//     it('should handle non-Error instance when ConnectionManager fails', async () => {
//       const nonError = 'Database timeout'
//       mockConnectionManager.getConnectionById.mockRejectedValue(nonError)
// 
//       await expect(
//         connectionController.getConnectionById(
//           mockConnectionId,
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toBe(nonError)
// 
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error retrieving connection by ID',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           connectionId: mockConnectionId,
//           error: 'Database timeout'
//         }
//       })
//       expect(logger.info).not.toHaveBeenCalled()
//     })
// 
//     it('should handle 404 error when connection not found', async () => {
//       const notFoundError = new Error('Connection with ID not-found not found')
//       ;(notFoundError as any).status = 404
//       mockConnectionManager.getConnectionById.mockRejectedValue(notFoundError)
// 
//       await expect(
//         connectionController.getConnectionById(
//           'not-found',
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toThrow(notFoundError)
// 
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error retrieving connection by ID',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           connectionId: 'not-found',
//           error: 'Connection with ID not-found not found'
//         }
//       })
//     })
// 
//     it('should handle retrieval without userId and with error', async () => {
//       const error = new Error('Access denied')
//       mockConnectionManager.getConnectionById.mockRejectedValue(error)
// 
//       await expect(
//         connectionController.getConnectionById(mockConnectionId, mockRequestId)
//       ).rejects.toThrow('Access denied')
// 
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error retrieving connection by ID',
//         requestId: mockRequestId,
//         userId: undefined,
//         metadata: {
//           connectionId: mockConnectionId,
//           error: 'Access denied'
//         }
//       })
//     })
// 
//     it('should handle complex object errors properly', async () => {
//       const complexError = {
//         error: { code: 500, message: 'Server error' },
//         trace: 'stack-trace'
//       }
//       mockConnectionManager.getConnectionById.mockRejectedValue(complexError)
// 
//       await expect(
//         connectionController.getConnectionById(
//           mockConnectionId,
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toBe(complexError)
// 
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error retrieving connection by ID',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           connectionId: mockConnectionId,
//           error: '[object Object]'
//         }
//       })
//     })
//   })
// 
//   describe('updateConnection', () => {
//     const mockUpdatedConnection: Schemas.Connection = {
//       id: mockConnectionId,
//       name: 'Updated Test Connection',
//       type: 'sql' as const,
//       frequency: 'daily' as const,
//       time: '03:00:00',
//       config: {
//         host: 'updated-db.test.com',
//         port: 5432,
//         user: 'updateduser',
//         password: 'updatedpass',
//         database: 'updateddb'
//       },
//       created_at: '2025-07-03T10:00:00Z',
//       updated_at: '2025-07-03T12:00:00Z'
//     }
// 
//     it('should successfully update connection with all parameters', async () => {
//       mockConnectionManager.updateConnection.mockResolvedValue(
//         mockUpdatedConnection
//       )
// 
//       const result = await connectionController.updateConnection(
//         mockConnectionId,
//         mockSQLConnectionData,
//         mockRequestId,
//         mockUserId
//       )
// 
//       expect(mockConnectionManager.updateConnection).toHaveBeenCalledWith(
//         mockConnectionId,
//         mockSQLConnectionDataDecoded,
//         mockRequestId,
//         mockUserId
//       )
//       expect(result).toEqual(mockUpdatedConnection)
//       expect(logger.info).toHaveBeenCalledWith({
//         message: 'Connection updated successfully',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           connectionId: mockConnectionId
//         }
//       })
//     })
// 
//     it('should successfully update connection without userId', async () => {
//       mockConnectionManager.updateConnection.mockResolvedValue(
//         mockUpdatedConnection
//       )
// 
//       const result = await connectionController.updateConnection(
//         mockConnectionId,
//         mockSQLConnectionData,
//         mockRequestId
//       )
// 
//       expect(mockConnectionManager.updateConnection).toHaveBeenCalledWith(
//         mockConnectionId,
//         mockSQLConnectionDataDecoded,
//         mockRequestId,
//         undefined
//       )
//       expect(result).toEqual(mockUpdatedConnection)
//       expect(logger.info).toHaveBeenCalledWith({
//         message: 'Connection updated successfully',
//         requestId: mockRequestId,
//         userId: undefined,
//         metadata: {
//           connectionId: mockConnectionId
//         }
//       })
//     })
// 
//     it('should handle Error instance when ConnectionManager fails', async () => {
//       const error = new Error('Update failed')
//       mockConnectionManager.updateConnection.mockRejectedValue(error)
// 
//       await expect(
//         connectionController.updateConnection(
//           mockConnectionId,
//           mockSQLConnectionData,
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toThrow('Update failed')
// 
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error updating connection',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           connectionId: mockConnectionId,
//           error: 'Update failed'
//         }
//       })
//     })
// 
//     it('should handle non-Error instance when ConnectionManager fails', async () => {
//       const nonError = 'Update service unavailable'
//       mockConnectionManager.updateConnection.mockRejectedValue(nonError)
// 
//       await expect(
//         connectionController.updateConnection(
//           mockConnectionId,
//           mockSQLConnectionData,
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toBe(nonError)
// 
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error updating connection',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           connectionId: mockConnectionId,
//           error: 'Update service unavailable'
//         }
//       })
//     })
// 
//     it('should handle complex object error when ConnectionManager fails', async () => {
//       const complexError = {
//         status: 500,
//         data: { message: 'Connection update failed' },
//         error: 'INTERNAL_SERVER_ERROR'
//       }
//       mockConnectionManager.updateConnection.mockRejectedValue(complexError)
// 
//       await expect(
//         connectionController.updateConnection(
//           mockConnectionId,
//           mockSQLConnectionData,
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toBe(complexError)
// 
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error updating connection',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           connectionId: mockConnectionId,
//           error: '[object Object]'
//         }
//       })
//     })
// 
//     it('should handle updating connection with minimal connection data', async () => {
//       const minimalConnectionData = {
//         name: 'Minimal Connection',
//         type: 'sql' as const,
//         frequency: 'daily' as const,
//         time: '02:00',
//         config: {
//           host: 'minimal.test.com',
//           port: 5432,
//           user: 'testuser',
//           password: 'dGVzdHBhc3M=', // Base64 encoded "testpass"
//           database: 'dummyDatabase'
//         }
//       } satisfies ConnectionDomain.ConnectionData
// 
//       const minimalConnectionDataResponse = {
//         name: 'Minimal Connection',
//         type: 'sql' as const,
//         frequency: 'daily' as const,
//         time: '02:00',
//         config: {
//           host: 'minimal.test.com',
//           port: 5432,
//           user: 'testuser',
//           password: 'testpass', // Decoded password
//           database: 'dummyDatabase'
//         }
//       } satisfies ConnectionDomain.ConnectionData
// 
//       const mockMinimalUpdatedConnection: Schemas.Connection = {
//         id: mockConnectionId,
//         ...minimalConnectionData,
//         created_at: '2025-07-03T10:00:00Z',
//         updated_at: '2025-07-03T12:00:00Z'
//       }
// 
//       mockConnectionManager.updateConnection.mockResolvedValue(
//         mockMinimalUpdatedConnection
//       )
// 
//       const result = await connectionController.updateConnection(
//         mockConnectionId,
//         minimalConnectionData,
//         mockRequestId,
//         mockUserId
//       )
// 
//       expect(result).toEqual(mockMinimalUpdatedConnection)
//       expect(mockConnectionManager.updateConnection).toHaveBeenCalledWith(
//         mockConnectionId,
//         minimalConnectionDataResponse,
//         mockRequestId,
//         mockUserId
//       )
//     })
// 
//     it('should handle updating connection with empty connectionId gracefully', async () => {
//       const error = new Error('Invalid connection ID')
//       mockConnectionManager.updateConnection.mockRejectedValue(error)
// 
//       await expect(
//         connectionController.updateConnection(
//           '',
//           mockSQLConnectionData,
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toThrow('Invalid connection ID')
// 
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error updating connection',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           connectionId: '',
//           error: 'Invalid connection ID'
//         }
//       })
//     })
// 
//     it('should handle updating with different request ID formats', async () => {
//       const specialRequestId = 'req-update-12345-special'
//       mockConnectionManager.updateConnection.mockResolvedValue(
//         mockUpdatedConnection
//       )
// 
//       const result = await connectionController.updateConnection(
//         mockConnectionId,
//         mockSQLConnectionData,
//         specialRequestId,
//         mockUserId
//       )
// 
//       expect(result).toEqual(mockUpdatedConnection)
//       expect(logger.info).toHaveBeenCalledWith({
//         message: 'Connection updated successfully',
//         requestId: specialRequestId,
//         userId: mockUserId,
//         metadata: {
//           connectionId: mockConnectionId
//         }
//       })
//     })
// 
//     it('should not log success info when updateConnection fails', async () => {
//       const error = new Error('Update connection error')
//       mockConnectionManager.updateConnection.mockRejectedValue(error)
// 
//       await expect(
//         connectionController.updateConnection(
//           mockConnectionId,
//           mockSQLConnectionData,
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toThrow('Update connection error')
// 
//       expect(logger.info).not.toHaveBeenCalled()
//       expect(logger.error).toHaveBeenCalledTimes(1)
//     })
// 
//     it('should not log success info when getConnectionById fails', async () => {
//       const error = new Error('Connection error')
//       mockConnectionManager.getConnectionById.mockRejectedValue(error)
// 
//       await expect(
//         connectionController.getConnectionById(
//           mockConnectionId,
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toThrow('Connection error')
// 
//       expect(logger.info).not.toHaveBeenCalled()
//       expect(logger.error).toHaveBeenCalledTimes(1)
//     })
// 
//     it('should handle consistent error logging patterns', async () => {
//       const error = new Error('Test error')
//       mockConnectionManager.testConnection.mockRejectedValue(error)
//       mockConnectionManager.testConnectionById.mockRejectedValue(error)
//       mockConnectionManager.getConnectionById.mockRejectedValue(error)
//       mockConnectionManager.updateConnection.mockRejectedValue(error)
// 
//       // Test all methods handle errors consistently
//       await expect(
//         connectionController.testConnection(
//           mockSQLConnectionData,
//           mockRequestId
//         )
//       ).rejects.toThrow('Test error')
// 
//       await expect(
//         connectionController.testConnectionById(
//           mockConnectionId,
//           mockOrgId,
//           mockRequestId
//         )
//       ).rejects.toThrow('Test error')
// 
//       await expect(
//         connectionController.getConnectionById(mockConnectionId, mockRequestId)
//       ).rejects.toThrow('Test error')
// 
//       await expect(
//         connectionController.updateConnection(
//           mockConnectionId,
//           mockSQLConnectionData,
//           mockRequestId
//         )
//       ).rejects.toThrow('Test error')
// 
//       // Verify all error logs include proper error messages
//       expect(logger.error).toHaveBeenCalledTimes(4)
//       const errorCalls = (logger.error as jest.Mock).mock.calls
//       errorCalls.forEach((call, index) => {
//         const logObject = call[0] as any
//         if (index === 0) {
//           // testConnection logs error directly
//           expect(logObject.error).toBe('Test error')
//         } else {
//           // testConnectionById, getConnectionById, and updateConnection log error in metadata
//           expect(logObject.metadata.error).toBe('Test error')
//         }
//       })
//     })
// 
//     it('should handle non-Error instances consistently', async () => {
//       const testNonError = { code: 'VALIDATION_ERROR' }
//       mockConnectionManager.testConnection.mockRejectedValue(testNonError)
//       mockConnectionManager.testConnectionById.mockRejectedValue(testNonError)
//       mockConnectionManager.getConnectionById.mockRejectedValue(testNonError)
//       mockConnectionManager.updateConnection.mockRejectedValue(testNonError)
// 
//       // Test all methods handle non-Error instances the same way
//       await expect(
//         connectionController.testConnection(mockSQLConnectionData, 'req')
//       ).rejects.toBe(testNonError)
//       await expect(
//         connectionController.testConnectionById('conn', 'org', 'req')
//       ).rejects.toBe(testNonError)
//       await expect(
//         connectionController.getConnectionById('conn', 'req')
//       ).rejects.toBe(testNonError)
//       await expect(
//         connectionController.updateConnection(
//           'conn',
//           mockSQLConnectionData,
//           'req'
//         )
//       ).rejects.toBe(testNonError)
// 
//       // Verify all calls logged '[object Object]' for non-Error instances
//       expect(logger.error).toHaveBeenCalledTimes(4)
//       const errorCalls = (logger.error as jest.Mock).mock.calls
//       errorCalls.forEach(call => {
//         const logObject = call[0] as any
//         expect(logObject.error || logObject.metadata?.error).toBe(
//           '[object Object]'
//         )
//       })
//     })
//   })
// 
//   describe('logging patterns', () => {
//     it('should log success info for getConnectionById and updateConnection only', async () => {
//       mockConnectionManager.testConnection.mockResolvedValue(mockTestResponse)
//       mockConnectionManager.testConnectionById.mockResolvedValue(
//         mockTestResponse
//       )
//       mockConnectionManager.getConnectionById.mockResolvedValue(
//         mockSQLConnectionDocument
//       )
//       const mockUpdatedConnection: Schemas.Connection = {
//         id: mockConnectionId,
//         name: 'Updated Test Connection',
//         type: 'sql' as const,
//         frequency: 'daily' as const,
//         time: '03:00:00',
//         config: {
//           host: 'updated-db.test.com',
//           port: 5432,
//           user: 'updateduser',
//           password: 'updatedpass',
//           database: 'updateddb'
//         },
//         created_at: '2025-07-03T10:00:00Z',
//         updated_at: '2025-07-03T12:00:00Z'
//       }
//       mockConnectionManager.updateConnection.mockResolvedValue(
//         mockUpdatedConnection
//       )
// 
//       // Execute all methods
//       await connectionController.testConnection(
//         mockSQLConnectionData,
//         mockRequestId,
//         mockUserId
//       )
//       await connectionController.testConnectionById(
//         mockConnectionId,
//         mockRequestId,
//         mockUserId
//       )
//       await connectionController.getConnectionById(
//         mockConnectionId,
//         mockRequestId,
//         mockUserId
//       )
//       await connectionController.updateConnection(
//         mockConnectionId,
//         mockSQLConnectionData,
//         mockRequestId,
//         mockUserId
//       )
// 
//       // Both getConnectionById and updateConnection should log success info
//       expect(logger.info).toHaveBeenCalledTimes(2)
//       expect(logger.info).toHaveBeenCalledWith({
//         message: 'Connection retrieved successfully',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           connectionId: mockConnectionId
//         }
//       })
//       expect(logger.info).toHaveBeenCalledWith({
//         message: 'Connection updated successfully',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           connectionId: mockConnectionId
//         }
//       })
//     })
// 
//     it('should not log success info when updateConnection fails', async () => {
//       const error = new Error('Update connection error')
//       mockConnectionManager.updateConnection.mockRejectedValue(error)
// 
//       await expect(
//         connectionController.updateConnection(
//           mockConnectionId,
//           mockSQLConnectionData,
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toThrow('Update connection error')
// 
//       expect(logger.info).not.toHaveBeenCalled()
//       expect(logger.error).toHaveBeenCalledTimes(1)
//     })
// 
//     it('should not log success info when getConnectionById fails', async () => {
//       const error = new Error('Connection error')
//       mockConnectionManager.getConnectionById.mockRejectedValue(error)
// 
//       await expect(
//         connectionController.getConnectionById(
//           mockConnectionId,
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toThrow('Connection error')
// 
//       expect(logger.info).not.toHaveBeenCalled()
//       expect(logger.error).toHaveBeenCalledTimes(1)
//     })
// 
//     it('should handle different connection types in logging', async () => {
//       mockConnectionManager.getConnectionById
//         .mockResolvedValueOnce(mockSQLConnectionDocument)
//         .mockResolvedValueOnce(mockSQLConnectionDocument)
// 
//       await connectionController.getConnectionById(
//         'sql-conn',
//         mockRequestId,
//         mockUserId
//       )
//       await connectionController.getConnectionById(
//         'api-conn',
//         mockRequestId,
//         mockUserId
//       )
// 
//       expect(logger.info).toHaveBeenCalledTimes(2)
//       expect(logger.info).toHaveBeenNthCalledWith(1, {
//         message: 'Connection retrieved successfully',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           connectionId: 'sql-conn'
//         }
//       })
//       expect(logger.info).toHaveBeenNthCalledWith(2, {
//         message: 'Connection retrieved successfully',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           connectionId: 'api-conn'
//         }
//       })
//     })
//   })
// 
//   describe('data type handling', () => {
//     it('should handle SQL connection type correctly', async () => {
//       mockConnectionManager.testConnection.mockResolvedValue(mockTestResponse)
//       mockConnectionManager.getConnectionById.mockResolvedValue(
//         mockSQLConnectionDocument
//       )
// 
//       const testResult = await connectionController.testConnection(
//         mockSQLConnectionData,
//         mockRequestId,
//         mockUserId
//       )
//       const getResult = await connectionController.getConnectionById(
//         mockConnectionId,
//         mockRequestId,
//         mockUserId
//       )
// 
//       expect(testResult).toEqual(mockTestResponse)
//       expect(getResult).toEqual(mockSQLConnectionDocument)
//       expect(getResult.type).toBe('sql')
//       expect((getResult.config as any).host).toBe('db.test.com')
//     })
// 
//     it('should handle connection data with minimal config', async () => {
//       const minimalSQLConnection: ConnectionDomain.ConnectionData = {
//         name: 'Minimal SQL Connection',
//         type: 'sql',
//         frequency: 'hourly',
//         time: '00:00:00',
//         config: {
//           host: 'minimal.db.com',
//           port: 3306,
//           user: 'user',
//           password: 'pass',
//           database: 'testdb'
//           // database field is required in new schema
//         }
//       }
// 
//       const minimalSQLConnectionDocument: Schemas.Connection = {
//         id: mockConnectionId,
//         name: 'Minimal SQL Connection',
//         type: 'sql',
//         frequency: 'hourly',
//         time: '00:00:00',
//         config: {
//           host: 'minimal.db.com',
//           port: 3306,
//           user: 'user',
//           password: 'pass',
//           database: 'testdb'
//         },
//         created_at: '2023-01-01T00:00:00.000Z'
//       }
// 
//       mockConnectionManager.testConnection.mockResolvedValue(mockTestResponse)
//       mockConnectionManager.getConnectionById.mockResolvedValue(
//         minimalSQLConnectionDocument
//       )
// 
//       const testResult = await connectionController.testConnection(
//         minimalSQLConnection,
//         mockRequestId,
//         mockUserId
//       )
//       const getResult = await connectionController.getConnectionById(
//         mockConnectionId,
//         mockRequestId,
//         mockUserId
//       )
// 
//       expect(testResult).toEqual(mockTestResponse)
//       expect(getResult).toEqual(minimalSQLConnectionDocument)
//       expect((getResult.config as any).database).toBe('testdb')
//     })
//   })
// })
