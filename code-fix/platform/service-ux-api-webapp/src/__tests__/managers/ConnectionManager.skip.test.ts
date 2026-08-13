// import type { Schemas } from '@/library-common-resources/schemas'
// import type { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
// import { logger } from '../../lib/logger'
// import { ConnectionManager } from '../../managers/ConnectionManager'
// import { EHRConnectionService } from '../../services/EHRConnectionService'
// 
// // Mock dependencies
// jest.mock('../../lib/logger')
// jest.mock('../../services/EHRConnectionService')
// 
// const mockedLogger = logger as jest.Mocked<typeof logger>
// const MockedEHRConnectionService = EHRConnectionService as jest.MockedClass<
//   typeof EHRConnectionService
// >
// 
// describe('ConnectionManager', () => {
//   let connectionManager: ConnectionManager
//   let mockEHRConnectionService: jest.Mocked<EHRConnectionService>
// 
//   const mockRequestId = 'req-12345'
//   const mockUserId = 'user-67890'
//   const mockConnectionId = 'conn-12345'
// 
//   const mockConnectionData: ConnectionDomain.ConnectionData = {
//     name: 'Test Connection',
//     type: 'sql',
//     frequency: 'daily',
//     time: '02:00:00',
//     config: {
//       host: 'db.test.com',
//       port: 5432,
//       user: 'testuser',
//       password: '*******',
//       database: 'testdb'
//     }
//   }
// 
//   const mockConnectionResponseData: ConnectionDomain.ConnectionResponse = {
//     id: mockConnectionId,
//     name: 'Test Connection',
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
//     updated_at: '2025-07-03T10:00:00Z'
//   }
// 
//   const mockConnectionGetResponseData: ConnectionDomain.ConnectionGetResponse =
//     {
//       id: mockConnectionId,
//       name: 'Test Connection',
//       type: 'sql',
//       frequency: 'daily',
//       time: '02:00:00',
//       config: {
//         host: 'db.test.com',
//         port: 5432,
//         user: 'testuser',
//         database: 'testdb'
//       },
//       created_at: '2025-07-03T10:00:00Z',
//       updated_at: '2025-07-03T10:00:00Z'
//     }
// 
//   const mockConnectionCreateResponse: Schemas.Connection = {
//     ...mockConnectionData,
//     id: mockConnectionId,
//     created_at: '2025-07-03T10:00:00Z',
//     updated_at: '2025-07-03T10:00:00Z'
//   }
// 
//   const mockTestResponse: ConnectionDomain.ConnectionTestResponse = {
//     success: true,
//     message: 'Connection test successful'
//   }
// 
//   const mockDeleteResponse = {
//     success: true,
//     message: 'Connection deleted successfully'
//   }
// 
//   beforeEach(() => {
//     // Reset all mocks
//     jest.resetAllMocks()
// 
//     // Create mock instance
//     mockEHRConnectionService = {
//       testConnectionbyId: jest.fn(),
//       testConnection: jest.fn(),
//       getConnectionById: jest.fn(),
//       deleteConnection: jest.fn(),
//       getSupportedConnectionTypes: jest.fn(),
//       addTypeToConfig: jest.fn(),
//       updateConnection: jest.fn(),
//       getConnections: jest.fn(),
//       enhanceError: jest.fn()
//     } as unknown as jest.Mocked<EHRConnectionService>
// 
//     // Mock the constructor to return our mock instance
//     MockedEHRConnectionService.mockImplementation(
//       () => mockEHRConnectionService
//     )
// 
//     // Initialize ConnectionManager
//     connectionManager = new ConnectionManager()
//   })
// 
//   describe('constructor', () => {
//     it('should create instance and initialize EHRConnectionService', () => {
//       expect(MockedEHRConnectionService).toHaveBeenCalledTimes(1)
//       expect(connectionManager).toBeInstanceOf(ConnectionManager)
//     })
//   })
// 
//   describe('testConnectionById', () => {
//     it('should successfully test connection by ID with all parameters', async () => {
//       mockEHRConnectionService.testConnectionbyId.mockResolvedValue(
//         mockTestResponse
//       )
// 
//       const result = await connectionManager.testConnectionById(
//         mockConnectionId,
//         'mock-org-id',
//         mockRequestId,
//         mockUserId
//       )
// 
//       expect(mockEHRConnectionService.testConnectionbyId).toHaveBeenCalledWith(
//         mockConnectionId,
//         'mock-org-id',
//         mockRequestId,
//         mockUserId
//       )
//       expect(result).toEqual(mockTestResponse)
//       expect(mockedLogger.info).toHaveBeenCalledTimes(2)
//       expect(mockedLogger.info).toHaveBeenCalledWith({
//         message: 'Testing connection by ID using EHRConnectionService',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           connectionId: mockConnectionId
//         }
//       })
//       expect(mockedLogger.info).toHaveBeenCalledWith({
//         message: 'Connection test by ID completed',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           success: mockTestResponse.success
//         }
//       })
//     })
// 
//     it('should successfully test connection by ID without userId', async () => {
//       mockEHRConnectionService.testConnectionbyId.mockResolvedValue(
//         mockTestResponse
//       )
// 
//       const result = await connectionManager.testConnectionById(
//         mockConnectionId,
//         'mock-org-id',
//         mockRequestId
//       )
// 
//       expect(mockEHRConnectionService.testConnectionbyId).toHaveBeenCalledWith(
//         mockConnectionId,
//         'mock-org-id',
//         mockRequestId,
//         undefined
//       )
//       expect(result).toEqual(mockTestResponse)
//       expect(mockedLogger.info).toHaveBeenCalledWith({
//         message: 'Testing connection by ID using EHRConnectionService',
//         requestId: mockRequestId,
//         userId: undefined,
//         metadata: {
//           connectionId: mockConnectionId
//         }
//       })
//     })
// 
//     it('should handle Error instance when EHRConnectionService fails', async () => {
//       const errorMessage = 'Connection test failed'
//       const testError = new Error(errorMessage)
//       mockEHRConnectionService.testConnectionbyId.mockRejectedValue(testError)
// 
//       await expect(
//         connectionManager.testConnectionById(
//           mockConnectionId,
//           'mock-org-id',
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toThrow(errorMessage)
// 
//       expect(mockedLogger.error).toHaveBeenCalledWith({
//         message: 'Error while testing connection by ID',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           connectionId: mockConnectionId,
//           error: errorMessage
//         }
//       })
//     })
// 
//     it('should handle non-Error instance when EHRConnectionService fails', async () => {
//       const nonErrorValue = 'String error'
//       mockEHRConnectionService.testConnectionbyId.mockRejectedValue(
//         nonErrorValue
//       )
// 
//       await expect(
//         connectionManager.testConnectionById(
//           mockConnectionId,
//           'mock-org-id',
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toBe(nonErrorValue)
// 
//       expect(mockedLogger.error).toHaveBeenCalledWith({
//         message: 'Error while testing connection by ID',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           connectionId: mockConnectionId,
//           error: 'Unknown error'
//         }
//       })
//     })
// 
//     it('should log initial info but not success when error occurs', async () => {
//       const testError = new Error('Test error')
//       mockEHRConnectionService.testConnectionbyId.mockRejectedValue(testError)
// 
//       await expect(
//         connectionManager.testConnectionById(
//           mockConnectionId,
//           'mock-org-id',
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toThrow('Test error')
// 
//       // Should log initial info but not success
//       expect(mockedLogger.info).toHaveBeenCalledTimes(1)
//       expect(mockedLogger.info).toHaveBeenCalledWith({
//         message: 'Testing connection by ID using EHRConnectionService',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           connectionId: mockConnectionId
//         }
//       })
//       expect(mockedLogger.error).toHaveBeenCalledTimes(1)
//     })
//   })
// 
//   describe('testConnection', () => {
//     it('should successfully test connection with all parameters', async () => {
//       mockEHRConnectionService.testConnection.mockResolvedValue(
//         mockTestResponse
//       )
// 
//       const result = await connectionManager.testConnection(
//         mockConnectionData,
//         mockRequestId,
//         mockUserId
//       )
// 
//       expect(mockEHRConnectionService.testConnection).toHaveBeenCalledWith(
//         mockConnectionData,
//         mockRequestId,
//         mockUserId
//       )
//       expect(result).toEqual(mockTestResponse)
//       expect(mockedLogger.info).toHaveBeenCalledTimes(2)
//       expect(mockedLogger.info).toHaveBeenCalledWith({
//         message: 'Testing connection using EHRConnectionService',
//         requestId: mockRequestId,
//         userId: mockUserId
//       })
//       expect(mockedLogger.info).toHaveBeenCalledWith({
//         message: 'Connection test completed',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           success: mockTestResponse.success
//         }
//       })
//     })
// 
//     it('should successfully test connection without userId', async () => {
//       mockEHRConnectionService.testConnection.mockResolvedValue(
//         mockTestResponse
//       )
// 
//       const result = await connectionManager.testConnection(
//         mockConnectionData,
//         mockRequestId
//       )
// 
//       expect(mockEHRConnectionService.testConnection).toHaveBeenCalledWith(
//         mockConnectionData,
//         mockRequestId,
//         undefined
//       )
//       expect(result).toEqual(mockTestResponse)
//       expect(mockedLogger.info).toHaveBeenCalledWith({
//         message: 'Testing connection using EHRConnectionService',
//         requestId: mockRequestId,
//         userId: undefined
//       })
//     })
// 
//     it('should handle Error instance when EHRConnectionService fails', async () => {
//       const errorMessage = 'Connection validation failed'
//       const testError = new Error(errorMessage)
//       mockEHRConnectionService.testConnection.mockRejectedValue(testError)
// 
//       await expect(
//         connectionManager.testConnection(
//           mockConnectionData,
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toThrow(errorMessage)
// 
//       expect(mockedLogger.error).toHaveBeenCalledWith({
//         message: 'Error while testing connection',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           error: errorMessage
//         }
//       })
//     })
// 
//     it('should handle non-Error instance when EHRConnectionService fails', async () => {
//       const nonErrorValue = { code: 'VALIDATION_ERROR' }
//       mockEHRConnectionService.testConnection.mockRejectedValue(nonErrorValue)
// 
//       await expect(
//         connectionManager.testConnection(
//           mockConnectionData,
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toBe(nonErrorValue)
// 
//       expect(mockedLogger.error).toHaveBeenCalledWith({
//         message: 'Error while testing connection',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           error: 'Unknown error'
//         }
//       })
//     })
// 
//     it('should log initial info but not success when error occurs', async () => {
//       const testError = new Error('Test error')
//       mockEHRConnectionService.testConnection.mockRejectedValue(testError)
// 
//       await expect(
//         connectionManager.testConnection(
//           mockConnectionData,
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toThrow('Test error')
// 
//       // Should log initial info but not success
//       expect(mockedLogger.info).toHaveBeenCalledTimes(1)
//       expect(mockedLogger.info).toHaveBeenCalledWith({
//         message: 'Testing connection using EHRConnectionService',
//         requestId: mockRequestId,
//         userId: mockUserId
//       })
//       expect(mockedLogger.error).toHaveBeenCalledTimes(1)
//     })
//   })
// 
//   describe('getConnectionById', () => {
//     it('should successfully get connection by ID with all parameters', async () => {
//       mockEHRConnectionService.getConnectionById.mockResolvedValue(
//         mockConnectionCreateResponse
//       )
// 
//       const result = await connectionManager.getConnectionById(
//         mockConnectionId,
//         mockRequestId,
//         mockUserId
//       )
// 
//       expect(mockEHRConnectionService.getConnectionById).toHaveBeenCalledWith(
//         mockConnectionId,
//         mockRequestId,
//         mockUserId
//       )
//       expect(result).toEqual(mockConnectionGetResponseData)
//       expect(mockedLogger.info).toHaveBeenCalledTimes(2)
//       expect(mockedLogger.info).toHaveBeenCalledWith({
//         message: 'Retrieving connection by ID',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           connectionId: mockConnectionId
//         }
//       })
//       expect(mockedLogger.info).toHaveBeenCalledWith({
//         message: 'Connection retrieved successfully',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           connectionId: mockConnectionId,
//           connectionType: mockConnectionCreateResponse.type
//         }
//       })
//     })
// 
//     it('should successfully get connection by ID without userId', async () => {
//       mockEHRConnectionService.getConnectionById.mockResolvedValue(
//         mockConnectionCreateResponse
//       )
// 
//       const result = await connectionManager.getConnectionById(
//         mockConnectionId,
//         mockRequestId
//       )
// 
//       expect(mockEHRConnectionService.getConnectionById).toHaveBeenCalledWith(
//         mockConnectionId,
//         mockRequestId,
//         undefined
//       )
//       expect(result).toEqual(mockConnectionGetResponseData)
//       expect(mockedLogger.info).toHaveBeenCalledWith({
//         message: 'Retrieving connection by ID',
//         requestId: mockRequestId,
//         userId: undefined,
//         metadata: {
//           connectionId: mockConnectionId
//         }
//       })
//     })
// 
//     it('should handle connection data without type field', async () => {
//       const connectionDataWithoutType = { ...mockConnectionCreateResponse }
//       ;(connectionDataWithoutType as any).type = undefined
//       mockEHRConnectionService.getConnectionById.mockResolvedValue(
//         connectionDataWithoutType
//       )
// 
//       await expect(
//         connectionManager.getConnectionById(
//           mockConnectionId,
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toThrow(
//         'Invalid connection document structure for connection conn-12345'
//       )
// 
//       expect(mockedLogger.info).toHaveBeenCalledWith({
//         message: 'Retrieving connection by ID',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           connectionId: mockConnectionId
//         }
//       })
//     })
// 
//     it('should handle Error instance when EHRConnectionService fails', async () => {
//       const errorMessage = 'Connection not found'
//       const testError = new Error(errorMessage)
//       mockEHRConnectionService.getConnectionById.mockRejectedValue(testError)
// 
//       await expect(
//         connectionManager.getConnectionById(
//           mockConnectionId,
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toThrow(errorMessage)
// 
//       expect(mockedLogger.error).toHaveBeenCalledWith({
//         message: 'Error while retrieving connection by ID',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           connectionId: mockConnectionId,
//           error: errorMessage
//         }
//       })
//     })
// 
//     it('should handle non-Error instance when EHRConnectionService fails', async () => {
//       const nonErrorValue = { status: 404 }
//       mockEHRConnectionService.getConnectionById.mockRejectedValue(
//         nonErrorValue
//       )
// 
//       await expect(
//         connectionManager.getConnectionById(
//           mockConnectionId,
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toBe(nonErrorValue)
// 
//       expect(mockedLogger.error).toHaveBeenCalledWith({
//         message: 'Error while retrieving connection by ID',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           connectionId: mockConnectionId,
//           error: 'Unknown error'
//         }
//       })
//     })
// 
//     it('should log initial info but not success when error occurs', async () => {
//       const testError = new Error('Test error')
//       mockEHRConnectionService.getConnectionById.mockRejectedValue(testError)
// 
//       await expect(
//         connectionManager.getConnectionById(
//           mockConnectionId,
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toThrow('Test error')
// 
//       // Should log initial info but not success
//       expect(mockedLogger.info).toHaveBeenCalledTimes(1)
//       expect(mockedLogger.info).toHaveBeenCalledWith({
//         message: 'Retrieving connection by ID',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           connectionId: mockConnectionId
//         }
//       })
//       expect(mockedLogger.error).toHaveBeenCalledTimes(1)
//     })
//   })
// 
//   describe('updateConnection', () => {
//     it('should successfully update connection with all parameters', async () => {
//       mockEHRConnectionService.updateConnection.mockResolvedValue(
//         mockConnectionCreateResponse
//       )
// 
//       const result = await connectionManager.updateConnection(
//         mockConnectionId,
//         mockConnectionData,
//         mockRequestId,
//         mockUserId
//       )
// 
//       expect(mockEHRConnectionService.updateConnection).toHaveBeenCalledWith(
//         mockConnectionId,
//         mockConnectionData,
//         mockRequestId,
//         mockUserId
//       )
//       expect(result).toEqual(mockConnectionResponseData)
//       expect(mockedLogger.info).toHaveBeenCalledTimes(2)
//       expect(mockedLogger.info).toHaveBeenCalledWith({
//         message: 'Updating connection by ID',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           connectionId: mockConnectionId,
//           connectionName: mockConnectionData.name,
//           connectionType: mockConnectionData.type
//         }
//       })
//       expect(mockedLogger.info).toHaveBeenCalledWith({
//         message: 'Connection updated successfully',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           connectionId: mockConnectionCreateResponse.id,
//           connectionType: mockConnectionCreateResponse.type
//         }
//       })
//     })
// 
//     it('should successfully update connection without userId', async () => {
//       mockEHRConnectionService.updateConnection.mockResolvedValue(
//         mockConnectionCreateResponse
//       )
// 
//       const result = await connectionManager.updateConnection(
//         mockConnectionId,
//         mockConnectionData,
//         mockRequestId
//       )
// 
//       expect(mockEHRConnectionService.updateConnection).toHaveBeenCalledWith(
//         mockConnectionId,
//         mockConnectionData,
//         mockRequestId,
//         undefined
//       )
//       expect(result).toEqual(mockConnectionResponseData)
//       expect(mockedLogger.info).toHaveBeenCalledWith({
//         message: 'Updating connection by ID',
//         requestId: mockRequestId,
//         userId: undefined,
//         metadata: {
//           connectionId: mockConnectionId,
//           connectionName: mockConnectionData.name,
//           connectionType: mockConnectionData.type
//         }
//       })
//     })
// 
//     it('should handle Error instance when EHRConnectionService fails', async () => {
//       const errorMessage = 'Connection update failed'
//       const testError = new Error(errorMessage)
//       mockEHRConnectionService.updateConnection.mockRejectedValue(testError)
// 
//       await expect(
//         connectionManager.updateConnection(
//           mockConnectionId,
//           mockConnectionData,
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toThrow(errorMessage)
// 
//       expect(mockedLogger.error).toHaveBeenCalledWith({
//         message: 'Error while updating connection by ID',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           connectionId: mockConnectionId,
//           connectionName: mockConnectionData.name,
//           connectionType: mockConnectionData.type,
//           error: errorMessage
//         }
//       })
//     })
// 
//     it('should handle non-Error instance when EHRConnectionService fails', async () => {
//       const nonErrorValue = 'Update validation failed'
//       mockEHRConnectionService.updateConnection.mockRejectedValue(nonErrorValue)
// 
//       await expect(
//         connectionManager.updateConnection(
//           mockConnectionId,
//           mockConnectionData,
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toBe(nonErrorValue)
// 
//       expect(mockedLogger.error).toHaveBeenCalledWith({
//         message: 'Error while updating connection by ID',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           connectionId: mockConnectionId,
//           connectionName: mockConnectionData.name,
//           connectionType: mockConnectionData.type,
//           error: 'Unknown error'
//         }
//       })
//     })
// 
//     it('should log initial info but not success when error occurs', async () => {
//       const testError = new Error('Test error')
//       mockEHRConnectionService.updateConnection.mockRejectedValue(testError)
// 
//       await expect(
//         connectionManager.updateConnection(
//           mockConnectionId,
//           mockConnectionData,
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toThrow('Test error')
// 
//       // Should log initial info but not success
//       expect(mockedLogger.info).toHaveBeenCalledTimes(1)
//       expect(mockedLogger.info).toHaveBeenCalledWith({
//         message: 'Updating connection by ID',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           connectionId: mockConnectionId,
//           connectionName: mockConnectionData.name,
//           connectionType: mockConnectionData.type
//         }
//       })
//       expect(mockedLogger.error).toHaveBeenCalledTimes(1)
//     })
// 
//     it('should handle connection data with missing name field', async () => {
//       const connectionDataWithoutName = {
//         ...mockConnectionData,
//         name: undefined
//       }
//       mockEHRConnectionService.updateConnection.mockResolvedValue(
//         mockConnectionCreateResponse
//       )
// 
//       const result = await connectionManager.updateConnection(
//         mockConnectionId,
//         connectionDataWithoutName as any,
//         mockRequestId,
//         mockUserId
//       )
// 
//       expect(result).toEqual(mockConnectionResponseData)
//       expect(mockedLogger.info).toHaveBeenCalledWith({
//         message: 'Updating connection by ID',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           connectionId: mockConnectionId,
//           connectionName: undefined,
//           connectionType: connectionDataWithoutName.type
//         }
//       })
//     })
// 
//     it('should handle connection data with missing type field', async () => {
//       const connectionDataWithoutType = {
//         ...mockConnectionData,
//         type: undefined
//       }
//       mockEHRConnectionService.updateConnection.mockResolvedValue(
//         mockConnectionCreateResponse
//       )
// 
//       const result = await connectionManager.updateConnection(
//         mockConnectionId,
//         connectionDataWithoutType as any,
//         mockRequestId,
//         mockUserId
//       )
// 
//       expect(result).toEqual(mockConnectionResponseData)
//       expect(mockedLogger.info).toHaveBeenCalledWith({
//         message: 'Updating connection by ID',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           connectionId: mockConnectionId,
//           connectionName: connectionDataWithoutType.name,
//           connectionType: undefined
//         }
//       })
//     })
// 
//     it('should handle complex error objects', async () => {
//       const complexError = {
//         status: 400,
//         code: 'VALIDATION_ERROR',
//         details: ['Invalid config']
//       }
//       mockEHRConnectionService.updateConnection.mockRejectedValue(complexError)
// 
//       await expect(
//         connectionManager.updateConnection(
//           mockConnectionId,
//           mockConnectionData,
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toBe(complexError)
// 
//       expect(mockedLogger.error).toHaveBeenCalledWith({
//         message: 'Error while updating connection by ID',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           connectionId: mockConnectionId,
//           connectionName: mockConnectionData.name,
//           connectionType: mockConnectionData.type,
//           error: 'Unknown error'
//         }
//       })
//     })
// 
//     it('should handle updated connection response with different ID', async () => {
//       const differentIdResponse = {
//         ...mockConnectionCreateResponse,
//         id: 'different-conn-id'
//       }
//       const differentIdResponseNoPassword = {
//         ...mockConnectionResponseData,
//         id: 'different-conn-id'
//       }
//       mockEHRConnectionService.updateConnection.mockResolvedValue(
//         differentIdResponse
//       )
// 
//       const result = await connectionManager.updateConnection(
//         mockConnectionId,
//         mockConnectionData,
//         mockRequestId,
//         mockUserId
//       )
// 
//       expect(result).toEqual(differentIdResponseNoPassword)
//       expect(mockedLogger.info).toHaveBeenCalledWith({
//         message: 'Connection updated successfully',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           connectionId: differentIdResponse.id,
//           connectionType: differentIdResponse.type
//         }
//       })
//     })
// 
//     it('should handle minimal connection data', async () => {
//       const minimalConnectionData = {
//         name: 'Minimal Connection',
//         type: 'sql',
//         frequency: 'daily',
//         time: '08:00:00',
//         config: {
//           host: 'minimal.db.com',
//           port: 5432,
//           user: 'minimal_user',
//           password: 'minimal_pass',
//           database: 'minimal_db'
//         }
//       } as ConnectionDomain.ConnectionData
// 
//       const minimalResponse = {
//         ...minimalConnectionData,
//         id: 'minimal-conn-id',
//         created_at: '2025-07-07T10:00:00Z',
//         updated_at: '2025-07-07T10:00:00Z',
//         config: {
//           ...minimalConnectionData.config,
//           password: '*******'
//         }
//       } as Schemas.Connection
// 
//       const minimalConnectionResponseData = {
//         name: 'Minimal Connection',
//         type: 'sql',
//         frequency: 'daily',
//         time: '08:00:00',
//         config: {
//           host: 'minimal.db.com',
//           port: 5432,
//           user: 'minimal_user',
//           database: 'minimal_db'
//         }
//       } as ConnectionDomain.ConnectionDataResponse
// 
//       const minimalResponseNoPassword = {
//         ...minimalConnectionResponseData,
//         id: 'minimal-conn-id',
//         created_at: '2025-07-07T10:00:00Z',
//         updated_at: '2025-07-07T10:00:00Z'
//       } as ConnectionDomain.ConnectionResponse
// 
//       mockEHRConnectionService.updateConnection.mockResolvedValue(
//         minimalResponse
//       )
// 
//       const result = await connectionManager.updateConnection(
//         mockConnectionId,
//         minimalConnectionData,
//         mockRequestId,
//         mockUserId
//       )
// 
//       expect(result).toEqual(minimalResponseNoPassword)
//       expect(mockedLogger.info).toHaveBeenCalledWith({
//         message: 'Updating connection by ID',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           connectionId: mockConnectionId,
//           connectionName: minimalConnectionData.name,
//           connectionType: minimalConnectionData.type
//         }
//       })
//     })
//     it('should remove error if it is null', async () => {
//       const responseWithNullError = {
//         ...mockConnectionCreateResponse,
//         error: null
//       }
// 
//       mockEHRConnectionService.updateConnection.mockResolvedValue(
//         responseWithNullError
//       )
// 
//       const result = await connectionManager.updateConnection(
//         mockConnectionId,
//         mockConnectionData,
//         mockRequestId,
//         mockUserId
//       )
// 
//       expect(result.error).toBeUndefined()
//     })
//   })
// 
//   describe('deleteConnection', () => {
//     it('should successfully delete connection with all parameters', async () => {
//       mockEHRConnectionService.deleteConnection.mockResolvedValue(
//         mockDeleteResponse
//       )
// 
//       const result = await connectionManager.deleteConnection(
//         mockConnectionId,
//         mockRequestId,
//         mockUserId
//       )
// 
//       expect(mockEHRConnectionService.deleteConnection).toHaveBeenCalledWith(
//         mockConnectionId,
//         mockRequestId,
//         mockUserId
//       )
//       expect(result).toEqual(mockDeleteResponse)
//       expect(mockedLogger.info).toHaveBeenCalledTimes(2)
//       expect(mockedLogger.info).toHaveBeenCalledWith({
//         message: 'Deleting connection by ID',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           connectionId: mockConnectionId
//         }
//       })
//       expect(mockedLogger.info).toHaveBeenCalledWith({
//         message: 'Connection deleted successfully',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           connectionId: mockConnectionId
//         }
//       })
//     })
// 
//     it('should successfully delete connection without userId', async () => {
//       mockEHRConnectionService.deleteConnection.mockResolvedValue(
//         mockDeleteResponse
//       )
// 
//       const result = await connectionManager.deleteConnection(
//         mockConnectionId,
//         mockRequestId
//       )
// 
//       expect(mockEHRConnectionService.deleteConnection).toHaveBeenCalledWith(
//         mockConnectionId,
//         mockRequestId,
//         undefined
//       )
//       expect(result).toEqual(mockDeleteResponse)
//       expect(mockedLogger.info).toHaveBeenCalledWith({
//         message: 'Deleting connection by ID',
//         requestId: mockRequestId,
//         userId: undefined,
//         metadata: {
//           connectionId: mockConnectionId
//         }
//       })
//     })
// 
//     it('should handle Error instance when EHRConnectionService fails', async () => {
//       const errorMessage = 'Connection deletion failed'
//       const testError = new Error(errorMessage)
//       mockEHRConnectionService.deleteConnection.mockRejectedValue(testError)
// 
//       await expect(
//         connectionManager.deleteConnection(
//           mockConnectionId,
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toThrow(errorMessage)
// 
//       expect(mockedLogger.error).toHaveBeenCalledWith({
//         message: 'Error while deleting connection by ID',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           connectionId: mockConnectionId,
//           error: errorMessage
//         }
//       })
//     })
// 
//     it('should handle non-Error instance when EHRConnectionService fails', async () => {
//       const nonErrorValue = 'Deletion failed'
//       mockEHRConnectionService.deleteConnection.mockRejectedValue(nonErrorValue)
// 
//       await expect(
//         connectionManager.deleteConnection(
//           mockConnectionId,
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toBe(nonErrorValue)
// 
//       expect(mockedLogger.error).toHaveBeenCalledWith({
//         message: 'Error while deleting connection by ID',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           connectionId: mockConnectionId,
//           error: 'Unknown error'
//         }
//       })
//     })
// 
//     it('should log initial info but not success when error occurs', async () => {
//       const testError = new Error('Test error')
//       mockEHRConnectionService.deleteConnection.mockRejectedValue(testError)
// 
//       await expect(
//         connectionManager.deleteConnection(
//           mockConnectionId,
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toThrow('Test error')
// 
//       // Should log initial info but not success
//       expect(mockedLogger.info).toHaveBeenCalledTimes(1)
//       expect(mockedLogger.info).toHaveBeenCalledWith({
//         message: 'Deleting connection by ID',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           connectionId: mockConnectionId
//         }
//       })
//       expect(mockedLogger.error).toHaveBeenCalledTimes(1)
//     })
//   })
// 
//   describe('error handling consistency', () => {
//     it('should consistently handle Error instances across all methods', async () => {
//       const testError = new Error('Consistent error handling')
// 
//       // Configure all service methods to reject with the same error
//       mockEHRConnectionService.testConnectionbyId.mockRejectedValue(testError)
//       mockEHRConnectionService.testConnection.mockRejectedValue(testError)
//       mockEHRConnectionService.getConnectionById.mockRejectedValue(testError)
//       mockEHRConnectionService.updateConnection.mockRejectedValue(testError)
//       mockEHRConnectionService.deleteConnection.mockRejectedValue(testError)
// 
//       // Test all methods handle Error instances consistently
//       await expect(
//         connectionManager.testConnectionById('test', 'mock-org-id', 'req')
//       ).rejects.toThrow('Consistent error handling')
//       await expect(
//         connectionManager.testConnection(mockConnectionData, 'req')
//       ).rejects.toThrow('Consistent error handling')
//       await expect(
//         connectionManager.getConnectionById('test', 'req')
//       ).rejects.toThrow('Consistent error handling')
//       await expect(
//         connectionManager.updateConnection('test', mockConnectionData, 'req')
//       ).rejects.toThrow('Consistent error handling')
//       await expect(
//         connectionManager.deleteConnection('test', 'req')
//       ).rejects.toThrow('Consistent error handling')
// 
//       // Verify all calls logged error message correctly
//       expect(mockedLogger.error).toHaveBeenCalledTimes(5)
//       // Each should log 'Consistent error handling' as the error message
//       const errorCalls = mockedLogger.error.mock.calls
//       errorCalls.forEach(call => {
//         const logObject = call[0] as any
//         expect(logObject.metadata.error).toBe('Consistent error handling')
//       })
//     })
// 
//     it('should consistently handle non-Error instances across all methods', async () => {
//       const testNonError = { code: 'GENERIC_ERROR' }
// 
//       // Configure all service methods to reject with the same non-error
//       mockEHRConnectionService.testConnectionbyId.mockRejectedValue(
//         testNonError
//       )
//       mockEHRConnectionService.testConnection.mockRejectedValue(testNonError)
//       mockEHRConnectionService.getConnectionById.mockRejectedValue(testNonError)
//       mockEHRConnectionService.updateConnection.mockRejectedValue(testNonError)
//       mockEHRConnectionService.deleteConnection.mockRejectedValue(testNonError)
// 
//       // Test all methods handle non-Error instances consistently
//       await expect(
//         connectionManager.testConnectionById('test', 'mock-org-id', 'req')
//       ).rejects.toBe(testNonError)
//       await expect(
//         connectionManager.testConnection(mockConnectionData, 'req')
//       ).rejects.toBe(testNonError)
//       await expect(
//         connectionManager.getConnectionById('test', 'req')
//       ).rejects.toBe(testNonError)
//       await expect(
//         connectionManager.updateConnection('test', mockConnectionData, 'req')
//       ).rejects.toBe(testNonError)
//       await expect(
//         connectionManager.deleteConnection('test', 'req')
//       ).rejects.toBe(testNonError)
// 
//       // Verify all calls logged 'Unknown error' for non-Error instances
//       expect(mockedLogger.error).toHaveBeenCalledTimes(5)
//       const errorCalls = mockedLogger.error.mock.calls
//       errorCalls.forEach(call => {
//         const logObject = call[0] as any
//         expect(logObject.metadata.error).toBe('Unknown error')
//       })
//     })
//   })
// 
//   describe('logging patterns', () => {
//     it('should log consistent patterns for success flows', async () => {
//       // Set up successful responses
//       mockEHRConnectionService.testConnectionbyId.mockResolvedValue(
//         mockTestResponse
//       )
//       mockEHRConnectionService.testConnection.mockResolvedValue(
//         mockTestResponse
//       )
//       mockEHRConnectionService.getConnectionById.mockResolvedValue(
//         mockConnectionCreateResponse
//       )
//       mockEHRConnectionService.updateConnection.mockResolvedValue(
//         mockConnectionCreateResponse
//       )
//       mockEHRConnectionService.deleteConnection.mockResolvedValue(
//         mockDeleteResponse
//       )
// 
//       // Execute all methods
//       await connectionManager.testConnectionById(
//         mockConnectionId,
//         'mock-org-id',
//         mockRequestId,
//         mockUserId
//       )
//       await connectionManager.testConnection(
//         mockConnectionData,
//         mockRequestId,
//         mockUserId
//       )
//       await connectionManager.getConnectionById(
//         mockConnectionId,
//         mockRequestId,
//         mockUserId
//       )
//       await connectionManager.updateConnection(
//         mockConnectionId,
//         mockConnectionData,
//         mockRequestId,
//         mockUserId
//       )
//       await connectionManager.deleteConnection(
//         mockConnectionId,
//         mockRequestId,
//         mockUserId
//       )
// 
//       // Each method should log info twice (start and success) - 5 methods x 2 = 10
//       expect(mockedLogger.info).toHaveBeenCalledTimes(10)
//       expect(mockedLogger.error).not.toHaveBeenCalled()
//     })
// 
//     it('should log consistent patterns for error flows', async () => {
//       const testError = new Error('Test error')
// 
//       // Set up error responses
//       mockEHRConnectionService.testConnectionbyId.mockRejectedValue(testError)
//       mockEHRConnectionService.testConnection.mockRejectedValue(testError)
//       mockEHRConnectionService.getConnectionById.mockRejectedValue(testError)
//       mockEHRConnectionService.updateConnection.mockRejectedValue(testError)
//       mockEHRConnectionService.deleteConnection.mockRejectedValue(testError)
// 
//       // Execute all methods and expect them to throw
//       await expect(
//         connectionManager.testConnectionById(
//           mockConnectionId,
//           'mock-org-id',
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toThrow()
//       await expect(
//         connectionManager.testConnection(
//           mockConnectionData,
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toThrow()
//       await expect(
//         connectionManager.getConnectionById(
//           mockConnectionId,
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toThrow()
//       await expect(
//         connectionManager.updateConnection(
//           mockConnectionId,
//           mockConnectionData,
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toThrow()
//       await expect(
//         connectionManager.deleteConnection(
//           mockConnectionId,
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toThrow()
// 
//       // Each method should log info once (start only) and error once - 5 methods
//       expect(mockedLogger.info).toHaveBeenCalledTimes(5)
//       expect(mockedLogger.error).toHaveBeenCalledTimes(5)
//     })
//   })
// })
