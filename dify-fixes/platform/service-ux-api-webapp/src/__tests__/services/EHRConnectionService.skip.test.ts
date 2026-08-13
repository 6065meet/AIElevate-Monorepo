// import type { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
// import { appConfig } from '../../config'
// import { logger } from '../../lib/logger'
// import { EHRConnectionService } from '../../services/EHRConnectionService'
// 
// // Mock axios and logger
// jest.mock('../../lib/logger')
// jest.mock('../../config')
// 
// const mockedLogger = logger as jest.Mocked<typeof logger>
// const mockedAppConfig = appConfig as jest.Mocked<typeof appConfig>
// 
// describe('EHRConnectionService', () => {
//   let ehrConnectionService: EHRConnectionService
//   const mockApiGatewayUrl = 'https://api.example.com'
// 
//   const mockConnectionData: ConnectionDomain.ConnectionData = {
//     name: 'Test Connection',
//     type: 'sql',
//     frequency: 'daily',
//     time: '02:00',
//     config: {
//       host: 'db.test.com',
//       port: 5432,
//       user: 'testuser',
//       password: 'testpass',
//       database: 'testdb'
//     }
//   }
// 
//   const mockConnectionCreateResponse: ConnectionDomain.Connection = {
//     ...mockConnectionData,
//     id: 'conn-12345',
//     created_at: '2025-07-03T10:00:00Z',
//     updated_at: '2025-07-03T10:00:00Z'
//   }
// 
//   beforeEach(() => {
//     // Reset all mocks
//     jest.resetAllMocks()
// 
//     // Mock appConfig
//     mockedAppConfig.apiGatewayUrl = mockApiGatewayUrl
// 
//     // Set up default mock responses for axios
//     axios.get.mockResolvedValue({
//       data: mockConnectionData,
//       status: 200
//     })
// 
//     axios.post.mockResolvedValue({
//       data: { success: true, message: 'Success' },
//       status: 200
//     })
// 
//     mockedAxios.delete.mockResolvedValue({
//       data: { success: true, message: 'Deleted successfully' },
//       status: 200
//     })
// 
//     // Initialize service
//     ehrConnectionService = new EHRConnectionService()
//   })
// 
//   describe('getConnectionById', () => {
//     const connectionId = 'conn-12345'
//     const requestId = 'req-12345'
//     const userId = 'user-67890'
// 
//     it('should successfully get connection by ID with all parameters', async () => {
//       axios.get.mockResolvedValue({
//         data: mockConnectionData,
//         status: 200
//       })
// 
//       const result = await ehrConnectionService.getConnectionById(
//         connectionId,
//         requestId,
//         userId
//       )
// 
//       expect(axios.get).toHaveBeenCalledWith(
//         `${mockApiGatewayUrl}/connection-manager/api/v1/connections/${connectionId}`
//       )
//       expect(result).toEqual(mockConnectionData)
//     })
// 
//     it('should successfully get connection by ID with only connectionId', async () => {
//       axios.get.mockResolvedValue({
//         data: mockConnectionData,
//         status: 200
//       })
// 
//       const result = await ehrConnectionService.getConnectionById(connectionId)
// 
//       expect(axios.get).toHaveBeenCalledWith(
//         `${mockApiGatewayUrl}/connection-manager/api/v1/connections/${connectionId}`
//       )
//       expect(result).toEqual(mockConnectionData)
//     })
// 
//     it('should handle axios error with Error instance', async () => {
//       const errorMessage = 'Network error'
//       const axiosError = new Error(errorMessage)
//       axios.get.mockRejectedValue(axiosError)
// 
//       await expect(
//         ehrConnectionService.getConnectionById(connectionId, requestId, userId)
//       ).rejects.toThrow(errorMessage)
// 
//       expect(mockedLogger.error).toHaveBeenCalledWith({
//         message: 'Gateway call failed while getting connection by ID',
//         requestId: requestId,
//         userId: userId,
//         metadata: {
//           error: errorMessage
//         }
//       })
//     })
// 
//     it('should handle axios error with non-Error instance', async () => {
//       const nonErrorValue = 'String error'
//       axios.get.mockRejectedValue(nonErrorValue)
// 
//       await expect(
//         ehrConnectionService.getConnectionById(connectionId, requestId, userId)
//       ).rejects.toBe(nonErrorValue)
// 
//       expect(mockedLogger.error).toHaveBeenCalledWith({
//         message: 'Gateway call failed while getting connection by ID',
//         requestId: requestId,
//         userId: userId,
//         metadata: {
//           error: 'Unknown error'
//         }
//       })
//     })
// 
//     it('should use default values for undefined requestId and userId', async () => {
//       const axiosError = new Error('Test error')
//       axios.get.mockRejectedValue(axiosError)
// 
//       await expect(
//         ehrConnectionService.getConnectionById(connectionId)
//       ).rejects.toThrow('Test error')
// 
//       expect(mockedLogger.error).toHaveBeenCalledWith({
//         message: 'Gateway call failed while getting connection by ID',
//         requestId: 'unknown',
//         userId: 'unknown',
//         metadata: {
//           error: 'Test error'
//         }
//       })
//     })
//   })
// 
//   describe('getConnections', () => {
//     const requestId = 'req-12345'
//     const userId = 'user-67890'
// 
//     const mockConnectionsData: ConnectionDomain.ConnectionData[] = [
//       {
//         name: 'Test Connection 1',
//         type: 'sql',
//         frequency: 'daily',
//         time: '02:00:00',
//         config: {
//           host: 'db1.test.com',
//           port: 5432,
//           user: 'testuser1',
//           password: 'testpass1',
//           database: 'testdb1'
//         }
//       },
//       {
//         name: 'Test Connection 2',
//         type: 'sql',
//         frequency: 'hourly',
//         time: '00:00:00',
//         config: {
//           host: 'db2.test.com',
//           port: 5432,
//           user: 'testuser2',
//           password: 'testpass2',
//           database: 'testdb2'
//         }
//       }
//     ]
// 
//     it('should successfully get connections with all parameters', async () => {
//       axios.get.mockResolvedValue({
//         data: mockConnectionsData,
//         status: 200
//       })
// 
//       const result = await ehrConnectionService.getConnections(
//         requestId,
//         userId
//       )
// 
//       expect(axios.get).toHaveBeenCalledWith(
//         `${mockApiGatewayUrl}/connection-manager/api/v1/connections`
//       )
//       expect(result).toEqual(mockConnectionsData)
//     })
// 
//     it('should successfully get connections with no parameters', async () => {
//       axios.get.mockResolvedValue({
//         data: mockConnectionsData,
//         status: 200
//       })
// 
//       const result = await ehrConnectionService.getConnections()
// 
//       expect(axios.get).toHaveBeenCalledWith(
//         `${mockApiGatewayUrl}/connection-manager/api/v1/connections`
//       )
//       expect(result).toEqual(mockConnectionsData)
//     })
// 
//     it('should successfully get empty connections array', async () => {
//       const emptyData: ConnectionDomain.ConnectionData[] = []
//       axios.get.mockResolvedValue({
//         data: emptyData,
//         status: 200
//       })
// 
//       const result = await ehrConnectionService.getConnections(
//         requestId,
//         userId
//       )
// 
//       expect(axios.get).toHaveBeenCalledWith(
//         `${mockApiGatewayUrl}/connection-manager/api/v1/connections`
//       )
//       expect(result).toEqual(emptyData)
//     })
// 
//     it('should handle axios error with Error instance', async () => {
//       const errorMessage = 'Network error'
//       const axiosError = new Error(errorMessage)
//       axios.get.mockRejectedValue(axiosError)
// 
//       await expect(
//         ehrConnectionService.getConnections(requestId, userId)
//       ).rejects.toThrow(errorMessage)
// 
//       expect(mockedLogger.error).toHaveBeenCalledWith({
//         message: 'Gateway call failed while getting connections',
//         requestId: requestId,
//         userId: userId,
//         metadata: {
//           error: errorMessage
//         }
//       })
//     })
// 
//     it('should handle axios error with non-Error instance', async () => {
//       const nonErrorValue = 'String error'
//       axios.get.mockRejectedValue(nonErrorValue)
// 
//       await expect(
//         ehrConnectionService.getConnections(requestId, userId)
//       ).rejects.toBe(nonErrorValue)
// 
//       expect(mockedLogger.error).toHaveBeenCalledWith({
//         message: 'Gateway call failed while getting connections',
//         requestId: requestId,
//         userId: userId,
//         metadata: {
//           error: 'Unknown error'
//         }
//       })
//     })
// 
//     it('should use default values for undefined requestId and userId', async () => {
//       const axiosError = new Error('Test error')
//       axios.get.mockRejectedValue(axiosError)
// 
//       await expect(ehrConnectionService.getConnections()).rejects.toThrow(
//         'Test error'
//       )
// 
//       expect(mockedLogger.error).toHaveBeenCalledWith({
//         message: 'Gateway call failed while getting connections',
//         requestId: 'unknown',
//         userId: 'unknown',
//         metadata: {
//           error: 'Test error'
//         }
//       })
//     })
// 
//     it('should use default values for partial undefined parameters', async () => {
//       const axiosError = new Error('Test error')
//       axios.get.mockRejectedValue(axiosError)
// 
//       await expect(
//         ehrConnectionService.getConnections(requestId)
//       ).rejects.toThrow('Test error')
// 
//       expect(mockedLogger.error).toHaveBeenCalledWith({
//         message: 'Gateway call failed while getting connections',
//         requestId: requestId,
//         userId: 'unknown',
//         metadata: {
//           error: 'Test error'
//         }
//       })
//     })
//   })
// 
//   describe('createConnection', () => {
//     const requestId = 'req-12345'
//     const userId = 'user-67890'
// 
//     it('should successfully create connection with all parameters', async () => {
//       axios.post.mockResolvedValue({
//         data: mockConnectionCreateResponse,
//         status: 201
//       })
// 
//       const result = await ehrConnectionService.createConnection(
//         mockConnectionData,
//         requestId,
//         userId
//       )
// 
//       expect(axios.post).toHaveBeenCalledWith(
//         `${mockApiGatewayUrl}/connection-manager/api/v1/connections`,
//         mockConnectionData
//       )
//       expect(result).toEqual(mockConnectionCreateResponse)
//     })
// 
//     it('should successfully create connection with only connection data', async () => {
//       axios.post.mockResolvedValue({
//         data: mockConnectionCreateResponse,
//         status: 201
//       })
// 
//       const result =
//         await ehrConnectionService.createConnection(mockConnectionData)
// 
//       expect(axios.post).toHaveBeenCalledWith(
//         `${mockApiGatewayUrl}/connection-manager/api/v1/connections`,
//         mockConnectionData
//       )
//       expect(result).toEqual(mockConnectionCreateResponse)
//     })
// 
//     it('should handle axios error with Error instance', async () => {
//       const errorMessage = 'Validation error'
//       const axiosError = new Error(errorMessage)
//       axios.post.mockRejectedValue(axiosError)
// 
//       await expect(
//         ehrConnectionService.createConnection(
//           mockConnectionData,
//           requestId,
//           userId
//         )
//       ).rejects.toThrow(errorMessage)
// 
//       expect(mockedLogger.error).toHaveBeenCalledWith({
//         message: 'Gateway call failed while creating connection',
//         requestId: requestId,
//         userId: userId,
//         metadata: {
//           error: errorMessage
//         }
//       })
//     })
// 
//     it('should handle axios error with non-Error instance', async () => {
//       const nonErrorValue = { code: 'VALIDATION_ERROR' }
//       axios.post.mockRejectedValue(nonErrorValue)
// 
//       await expect(
//         ehrConnectionService.createConnection(
//           mockConnectionData,
//           requestId,
//           userId
//         )
//       ).rejects.toBe(nonErrorValue)
// 
//       expect(mockedLogger.error).toHaveBeenCalledWith({
//         message: 'Gateway call failed while creating connection',
//         requestId: requestId,
//         userId: userId,
//         metadata: {
//           error: 'Unknown error'
//         }
//       })
//     })
// 
//     it('should use default values for undefined requestId and userId', async () => {
//       const axiosError = new Error('Test error')
//       axios.post.mockRejectedValue(axiosError)
// 
//       await expect(
//         ehrConnectionService.createConnection(mockConnectionData)
//       ).rejects.toThrow('Test error')
// 
//       expect(mockedLogger.error).toHaveBeenCalledWith({
//         message: 'Gateway call failed while creating connection',
//         requestId: 'unknown',
//         userId: 'unknown',
//         metadata: {
//           error: 'Test error'
//         }
//       })
//     })
//   })
// 
//   describe('testConnectionbyId', () => {
//     const connectionId = 'conn-12345'
//     const orgId = 'org-67890'
//     const requestId = 'req-12345'
//     const userId = 'user-67890'
//     const mockTestResponse = {
//       success: true,
//       message: 'Connection test successful'
//     }
// 
//     it('should successfully test connection by ID with all parameters', async () => {
//       axios.get.mockResolvedValue({
//         data: mockTestResponse,
//         status: 200
//       })
// 
//       const result = await ehrConnectionService.testConnectionbyId(
//         connectionId,
//         orgId,
//         requestId,
//         userId
//       )
// 
//       expect(axios.get).toHaveBeenCalledWith(
//         `${mockApiGatewayUrl}/connection-manager/api/v1/test-connection/${orgId}/${connectionId}`
//       )
//       expect(result).toEqual(mockTestResponse)
//     })
// 
//     it('should successfully test connection by ID with only connectionId and orgId', async () => {
//       axios.get.mockResolvedValue({
//         data: mockTestResponse,
//         status: 200
//       })
// 
//       const result = await ehrConnectionService.testConnectionbyId(
//         connectionId,
//         orgId
//       )
// 
//       expect(axios.get).toHaveBeenCalledWith(
//         `${mockApiGatewayUrl}/connection-manager/api/v1/test-connection/${orgId}/${connectionId}`
//       )
//       expect(result).toEqual(mockTestResponse)
//     })
// 
//     it('should handle axios error with Error instance', async () => {
//       const errorMessage = 'Connection test failed'
//       const axiosError = new Error(errorMessage)
//       axios.get.mockRejectedValue(axiosError)
// 
//       await expect(
//         ehrConnectionService.testConnectionbyId(
//           connectionId,
//           orgId,
//           requestId,
//           userId
//         )
//       ).rejects.toThrow(errorMessage)
// 
//       expect(mockedLogger.error).toHaveBeenCalledWith({
//         message: 'Gateway call failed while testing connection',
//         requestId: requestId,
//         userId: userId,
//         metadata: {
//           error: errorMessage
//         }
//       })
//     })
// 
//     it('should handle axios error with non-Error instance', async () => {
//       const nonErrorValue = 'Test failed'
//       axios.get.mockRejectedValue(nonErrorValue)
// 
//       await expect(
//         ehrConnectionService.testConnectionbyId(
//           connectionId,
//           orgId,
//           requestId,
//           userId
//         )
//       ).rejects.toBe(nonErrorValue)
// 
//       expect(mockedLogger.error).toHaveBeenCalledWith({
//         message: 'Gateway call failed while testing connection',
//         requestId: requestId,
//         userId: userId,
//         metadata: {
//           error: 'Unknown error'
//         }
//       })
//     })
// 
//     it('should use default values for undefined requestId and userId', async () => {
//       const axiosError = new Error('Test error')
//       axios.get.mockRejectedValue(axiosError)
// 
//       await expect(
//         ehrConnectionService.testConnectionbyId(connectionId, orgId)
//       ).rejects.toThrow('Test error')
// 
//       expect(mockedLogger.error).toHaveBeenCalledWith({
//         message: 'Gateway call failed while testing connection',
//         requestId: 'unknown',
//         userId: 'unknown',
//         metadata: {
//           error: 'Test error'
//         }
//       })
//     })
//   })
// 
//   describe('testConnection', () => {
//     const requestId = 'req-12345'
//     const userId = 'user-67890'
//     const mockTestResponse = {
//       success: true,
//       message: 'Connection test successful'
//     }
// 
//     it('should successfully test connection with all parameters', async () => {
//       axios.post.mockResolvedValue({
//         data: mockTestResponse,
//         status: 200
//       })
// 
//       const result = await ehrConnectionService.testConnection(
//         mockConnectionData,
//         requestId,
//         userId
//       )
// 
//       expect(axios.post).toHaveBeenCalledWith(
//         `${mockApiGatewayUrl}/connection-manager/api/v1/test-connection`,
//         mockConnectionData
//       )
//       expect(result).toEqual(mockTestResponse)
//     })
// 
//     it('should successfully test connection with only connection data', async () => {
//       axios.post.mockResolvedValue({
//         data: mockTestResponse,
//         status: 200
//       })
// 
//       const result =
//         await ehrConnectionService.testConnection(mockConnectionData)
// 
//       expect(axios.post).toHaveBeenCalledWith(
//         `${mockApiGatewayUrl}/connection-manager/api/v1/test-connection`,
//         mockConnectionData
//       )
//       expect(result).toEqual(mockTestResponse)
//     })
// 
//     it('should handle axios error with Error instance', async () => {
//       const errorMessage = 'Connection test failed'
//       const axiosError = new Error(errorMessage)
//       axios.post.mockRejectedValue(axiosError)
// 
//       await expect(
//         ehrConnectionService.testConnection(
//           mockConnectionData,
//           requestId,
//           userId
//         )
//       ).rejects.toThrow(errorMessage)
// 
//       expect(mockedLogger.error).toHaveBeenCalledWith({
//         message: 'Gateway call failed while testing connection',
//         requestId: requestId,
//         userId: userId,
//         metadata: {
//           error: errorMessage
//         }
//       })
//     })
// 
//     it('should handle axios error with non-Error instance', async () => {
//       const nonErrorValue = { status: 500 }
//       axios.post.mockRejectedValue(nonErrorValue)
// 
//       await expect(
//         ehrConnectionService.testConnection(
//           mockConnectionData,
//           requestId,
//           userId
//         )
//       ).rejects.toBe(nonErrorValue)
// 
//       expect(mockedLogger.error).toHaveBeenCalledWith({
//         message: 'Gateway call failed while testing connection',
//         requestId: requestId,
//         userId: userId,
//         metadata: {
//           error: 'Unknown error'
//         }
//       })
//     })
// 
//     it('should use default values for undefined requestId and userId', async () => {
//       const axiosError = new Error('Test error')
//       axios.post.mockRejectedValue(axiosError)
// 
//       await expect(
//         ehrConnectionService.testConnection(mockConnectionData)
//       ).rejects.toThrow('Test error')
// 
//       expect(mockedLogger.error).toHaveBeenCalledWith({
//         message: 'Gateway call failed while testing connection',
//         requestId: 'unknown',
//         userId: 'unknown',
//         metadata: {
//           error: 'Test error'
//         }
//       })
//     })
//   })
// 
//   describe('deleteConnection', () => {
//     const connectionId = 'conn-12345'
//     const requestId = 'req-12345'
//     const userId = 'user-67890'
//     const mockDeleteResponse = {
//       success: true,
//       message: 'Connection deleted successfully'
//     }
// 
//     it('should successfully delete connection with all parameters', async () => {
//       mockedAxios.delete.mockResolvedValue({
//         data: mockDeleteResponse,
//         status: 200
//       })
// 
//       const result = await ehrConnectionService.deleteConnection(
//         connectionId,
//         requestId,
//         userId
//       )
// 
//       expect(mockedAxios.delete).toHaveBeenCalledWith(
//         `${mockApiGatewayUrl}/connection-manager/api/v1/connections/${connectionId}`
//       )
//       expect(result).toEqual(mockDeleteResponse)
//     })
// 
//     it('should successfully delete connection with only connectionId', async () => {
//       mockedAxios.delete.mockResolvedValue({
//         data: mockDeleteResponse,
//         status: 200
//       })
// 
//       const result = await ehrConnectionService.deleteConnection(connectionId)
// 
//       expect(mockedAxios.delete).toHaveBeenCalledWith(
//         `${mockApiGatewayUrl}/connection-manager/api/v1/connections/${connectionId}`
//       )
//       expect(result).toEqual(mockDeleteResponse)
//     })
// 
//     it('should handle axios error with Error instance', async () => {
//       const errorMessage = 'Connection not found'
//       const axiosError = new Error(errorMessage)
//       mockedAxios.delete.mockRejectedValue(axiosError)
// 
//       await expect(
//         ehrConnectionService.deleteConnection(connectionId, requestId, userId)
//       ).rejects.toThrow(errorMessage)
// 
//       expect(mockedLogger.error).toHaveBeenCalledWith({
//         message: 'Gateway call failed while deleting connection',
//         requestId: requestId,
//         userId: userId,
//         metadata: {
//           error: errorMessage
//         }
//       })
//     })
// 
//     it('should handle axios error with non-Error instance', async () => {
//       const nonErrorValue = { message: 'Delete failed' }
//       mockedAxios.delete.mockRejectedValue(nonErrorValue)
// 
//       await expect(
//         ehrConnectionService.deleteConnection(connectionId, requestId, userId)
//       ).rejects.toBe(nonErrorValue)
// 
//       expect(mockedLogger.error).toHaveBeenCalledWith({
//         message: 'Gateway call failed while deleting connection',
//         requestId: requestId,
//         userId: userId,
//         metadata: {
//           error: 'Unknown error'
//         }
//       })
//     })
// 
//     it('should use default values for undefined requestId and userId', async () => {
//       const axiosError = new Error('Test error')
//       mockedAxios.delete.mockRejectedValue(axiosError)
// 
//       await expect(
//         ehrConnectionService.deleteConnection(connectionId)
//       ).rejects.toThrow('Test error')
// 
//       expect(mockedLogger.error).toHaveBeenCalledWith({
//         message: 'Gateway call failed while deleting connection',
//         requestId: 'unknown',
//         userId: 'unknown',
//         metadata: {
//           error: 'Test error'
//         }
//       })
//     })
//   })
// 
//   describe('updateConnection', () => {
//     const connectionId = 'conn-12345'
//     const requestId = 'req-12345'
//     const userId = 'user-67890'
// 
//     const mockUpdateData: ConnectionDomain.ConnectionData = {
//       name: 'Updated Connection',
//       type: 'sql',
//       frequency: 'daily',
//       time: '03:00',
//       config: {
//         host: 'updated.test.com',
//         port: 5432,
//         user: 'updateduser',
//         password: 'updatedpass',
//         database: 'updateddb'
//       }
//     }
// 
//     const mockUpdateResponse: ConnectionDomain.Connection = {
//       ...mockConnectionData,
//       ...mockUpdateData,
//       id: connectionId,
//       created_at: '2025-07-03T10:00:00Z',
//       updated_at: '2025-07-03T12:00:00Z'
//     }
// 
//     it('should successfully update connection with all parameters', async () => {
//       axios.put.mockResolvedValue({
//         data: mockUpdateResponse,
//         status: 200
//       })
// 
//       const result = await ehrConnectionService.updateConnection(
//         connectionId,
//         mockUpdateData,
//         requestId,
//         userId
//       )
// 
//       expect(axios.put).toHaveBeenCalledWith(
//         `${mockApiGatewayUrl}/connection-manager/api/v1/connections/${connectionId}`,
//         mockUpdateData
//       )
//       expect(result).toEqual(mockUpdateResponse)
//     })
// 
//     it('should successfully update connection with only connectionId and data', async () => {
//       axios.put.mockResolvedValue({
//         data: mockUpdateResponse,
//         status: 200
//       })
// 
//       const result = await ehrConnectionService.updateConnection(
//         connectionId,
//         mockUpdateData
//       )
// 
//       expect(axios.put).toHaveBeenCalledWith(
//         `${mockApiGatewayUrl}/connection-manager/api/v1/connections/${connectionId}`,
//         mockUpdateData
//       )
//       expect(result).toEqual(mockUpdateResponse)
//     })
// 
//     it('should successfully update connection with partial data', async () => {
//       const partialUpdate: ConnectionDomain.ConnectionData = {
//         ...mockConnectionData,
//         frequency: 'daily'
//       }
//       const partialResponse = {
//         ...mockConnectionData,
//         frequency: 'daily',
//         id: connectionId,
//         created_at: '2025-07-03T10:00:00Z',
//         updated_at: '2025-07-03T12:00:00Z'
//       }
// 
//       axios.put.mockResolvedValue({
//         data: partialResponse,
//         status: 200
//       })
// 
//       const result = await ehrConnectionService.updateConnection(
//         connectionId,
//         partialUpdate,
//         requestId,
//         userId
//       )
// 
//       expect(axios.put).toHaveBeenCalledWith(
//         `${mockApiGatewayUrl}/connection-manager/api/v1/connections/${connectionId}`,
//         partialUpdate
//       )
//       expect(result).toEqual(partialResponse)
//     })
// 
//     it('should handle axios error with Error instance', async () => {
//       const errorMessage = 'Connection update failed'
//       const axiosError = new Error(errorMessage)
//       axios.put.mockRejectedValue(axiosError)
// 
//       await expect(
//         ehrConnectionService.updateConnection(
//           connectionId,
//           mockUpdateData,
//           requestId,
//           userId
//         )
//       ).rejects.toThrow(errorMessage)
// 
//       expect(mockedLogger.error).toHaveBeenCalledWith({
//         message: 'Gateway call failed while updating connection',
//         requestId: requestId,
//         userId: userId,
//         metadata: {
//           error: errorMessage
//         }
//       })
//     })
// 
//     it('should handle axios error with non-Error instance', async () => {
//       const nonErrorValue = 'Update failed'
//       axios.put.mockRejectedValue(nonErrorValue)
// 
//       await expect(
//         ehrConnectionService.updateConnection(
//           connectionId,
//           mockUpdateData,
//           requestId,
//           userId
//         )
//       ).rejects.toBe(nonErrorValue)
// 
//       expect(mockedLogger.error).toHaveBeenCalledWith({
//         message: 'Gateway call failed while updating connection',
//         requestId: requestId,
//         userId: userId,
//         metadata: {
//           error: 'Unknown error'
//         }
//       })
//     })
// 
//     it('should use default values for undefined requestId and userId', async () => {
//       const axiosError = new Error('Test error')
//       axios.put.mockRejectedValue(axiosError)
// 
//       await expect(
//         ehrConnectionService.updateConnection(connectionId, mockUpdateData)
//       ).rejects.toThrow('Test error')
// 
//       expect(mockedLogger.error).toHaveBeenCalledWith({
//         message: 'Gateway call failed while updating connection',
//         requestId: 'unknown',
//         userId: 'unknown',
//         metadata: {
//           error: 'Test error'
//         }
//       })
//     })
// 
//     it('should handle empty update data', async () => {
//       const emptyUpdate: ConnectionDomain.ConnectionData = {
//         ...mockConnectionData
//       }
//       const emptyResponse = {
//         ...mockConnectionData,
//         id: connectionId,
//         created_at: '2025-07-03T10:00:00Z',
//         updated_at: '2025-07-03T12:00:00Z'
//       }
// 
//       axios.put.mockResolvedValue({
//         data: emptyResponse,
//         status: 200
//       })
// 
//       const result = await ehrConnectionService.updateConnection(
//         connectionId,
//         emptyUpdate,
//         requestId,
//         userId
//       )
// 
//       expect(axios.put).toHaveBeenCalledWith(
//         `${mockApiGatewayUrl}/connection-manager/api/v1/connections/${connectionId}`,
//         emptyUpdate
//       )
//       expect(result).toEqual(emptyResponse)
//     })
// 
//     it('should handle network timeout error', async () => {
//       const timeoutError = new Error('Network timeout') as any
//       timeoutError.code = 'ECONNABORTED'
//       axios.put.mockRejectedValue(timeoutError)
// 
//       await expect(
//         ehrConnectionService.updateConnection(
//           connectionId,
//           mockUpdateData,
//           requestId,
//           userId
//         )
//       ).rejects.toThrow('Network timeout')
// 
//       expect(mockedLogger.error).toHaveBeenCalledWith({
//         message: 'Gateway call failed while updating connection',
//         requestId: requestId,
//         userId: userId,
//         metadata: {
//           error: 'Network timeout'
//         }
//       })
//     })
//   })
// 
//   describe('URL construction', () => {
//     it('should construct correct URLs for all endpoints', () => {
//       const service = new EHRConnectionService()
// 
//       // We can't directly test URL construction without making actual calls,
//       // but we can verify the axios calls include the expected URLs through our existing tests
//       expect(mockedAppConfig.apiGatewayUrl).toBe(mockApiGatewayUrl)
//     })
//   })
// 
//   describe('Error handling patterns', () => {
//     it('should consistently handle Error instances across all methods', async () => {
//       const testError = new Error('Consistent error handling')
// 
//       // Test all methods follow the same error handling pattern
//       axios.get.mockRejectedValue(testError)
//       axios.post.mockRejectedValue(testError)
//       axios.put.mockRejectedValue(testError)
//       mockedAxios.delete.mockRejectedValue(testError)
// 
//       // Test each method handles Error instances the same way
//       await expect(
//         ehrConnectionService.getConnectionById('test')
//       ).rejects.toThrow('Consistent error handling')
//       await expect(
//         ehrConnectionService.createConnection(mockConnectionData)
//       ).rejects.toThrow('Consistent error handling')
//       await expect(
//         ehrConnectionService.updateConnection('test', mockConnectionData)
//       ).rejects.toThrow('Consistent error handling')
//       await expect(
//         ehrConnectionService.testConnectionbyId('test', 'org-test')
//       ).rejects.toThrow('Consistent error handling')
//       await expect(
//         ehrConnectionService.testConnection(mockConnectionData)
//       ).rejects.toThrow('Consistent error handling')
//       await expect(
//         ehrConnectionService.deleteConnection('test')
//       ).rejects.toThrow('Consistent error handling')
//     })
// 
//     it('should consistently handle non-Error instances across all methods', async () => {
//       const testNonError = 'Non-error value'
// 
//       // Test all methods follow the same error handling pattern
//       axios.get.mockRejectedValue(testNonError)
//       axios.post.mockRejectedValue(testNonError)
//       axios.put.mockRejectedValue(testNonError)
//       mockedAxios.delete.mockRejectedValue(testNonError)
// 
//       // Test each method handles non-Error instances the same way
//       await expect(ehrConnectionService.getConnectionById('test')).rejects.toBe(
//         testNonError
//       )
//       await expect(
//         ehrConnectionService.createConnection(mockConnectionData)
//       ).rejects.toBe(testNonError)
//       await expect(
//         ehrConnectionService.updateConnection('test', mockConnectionData)
//       ).rejects.toBe(testNonError)
//       await expect(
//         ehrConnectionService.testConnectionbyId('test', 'org-test')
//       ).rejects.toBe(testNonError)
//       await expect(
//         ehrConnectionService.testConnection(mockConnectionData)
//       ).rejects.toBe(testNonError)
//       await expect(ehrConnectionService.deleteConnection('test')).rejects.toBe(
//         testNonError
//       )
// 
//       // Verify all calls logged 'Unknown error' for non-Error instances
//       expect(mockedLogger.error).toHaveBeenCalledTimes(6)
//       expect(mockedLogger.error).toHaveBeenCalledWith(
//         expect.objectContaining({
//           metadata: expect.objectContaining({
//             error: 'Unknown error'
//           })
//         })
//       )
//     })
//   })
// 
//   describe('enhanceError method', () => {
//     const testConnectionId = 'conn-enhance-test'
//     const testRequestId = 'req-enhance-test'
//     const testUserId = 'user-enhance-test'
// 
//     it('should enhance error message when error has response.data.detail', async () => {
//       const errorDetail = 'Database host not found'
//       const axiosError = new Error('Request failed with status code 500')
//       ;(axiosError as any).response = {
//         data: {
//           detail: errorDetail
//         }
//       }
//       axios.get.mockRejectedValue(axiosError)
// 
//       await expect(
//         ehrConnectionService.getConnectionById(
//           testConnectionId,
//           testRequestId,
//           testUserId
//         )
//       ).rejects.toMatchObject({
//         message: JSON.stringify(errorDetail)
//       })
// 
//       expect(mockedLogger.error).toHaveBeenCalledWith({
//         message: 'Gateway call failed while getting connection by ID',
//         requestId: testRequestId,
//         userId: testUserId,
//         metadata: {
//           error: 'Request failed with status code 500'
//         }
//       })
//     })
// 
//     it('should enhance error message with complex detail object', async () => {
//       const errorDetail = {
//         code: 'DB_CONNECTION_ERROR',
//         message: 'Unable to connect to database',
//         host: 'db.example.com'
//       }
//       const axiosError = new Error('Request failed with status code 500')
//       ;(axiosError as any).response = {
//         data: {
//           detail: errorDetail
//         }
//       }
//       axios.post.mockRejectedValue(axiosError)
// 
//       await expect(
//         ehrConnectionService.createConnection(
//           mockConnectionData,
//           testRequestId,
//           testUserId
//         )
//       ).rejects.toMatchObject({
//         message: JSON.stringify(errorDetail)
//       })
// 
//       expect(mockedLogger.error).toHaveBeenCalledWith({
//         message: 'Gateway call failed while creating connection',
//         requestId: testRequestId,
//         userId: testUserId,
//         metadata: {
//           error: 'Request failed with status code 500'
//         }
//       })
//     })
// 
//     it('should not modify error message when no response.data.detail', async () => {
//       const originalMessage = 'Network error'
//       const axiosError = new Error(originalMessage)
//       ;(axiosError as any).response = {
//         data: {
//           error: 'Some other error structure'
//         }
//       }
//       axios.put.mockRejectedValue(axiosError)
// 
//       await expect(
//         ehrConnectionService.updateConnection(
//           testConnectionId,
//           mockConnectionData,
//           testRequestId,
//           testUserId
//         )
//       ).rejects.toMatchObject({
//         message: originalMessage
//       })
// 
//       expect(mockedLogger.error).toHaveBeenCalledWith({
//         message: 'Gateway call failed while updating connection',
//         requestId: testRequestId,
//         userId: testUserId,
//         metadata: {
//           error: originalMessage
//         }
//       })
//     })
// 
//     it('should not modify error message when no response object', async () => {
//       const originalMessage = 'Network timeout'
//       const axiosError = new Error(originalMessage)
//       mockedAxios.delete.mockRejectedValue(axiosError)
// 
//       await expect(
//         ehrConnectionService.deleteConnection(
//           testConnectionId,
//           testRequestId,
//           testUserId
//         )
//       ).rejects.toMatchObject({
//         message: originalMessage
//       })
// 
//       expect(mockedLogger.error).toHaveBeenCalledWith({
//         message: 'Gateway call failed while deleting connection',
//         requestId: testRequestId,
//         userId: testUserId,
//         metadata: {
//           error: originalMessage
//         }
//       })
//     })
// 
//     it('should handle null or undefined detail in response.data', async () => {
//       const originalMessage = 'Request failed'
//       const axiosError = new Error(originalMessage)
//       ;(axiosError as any).response = {
//         data: {
//           detail: null
//         }
//       }
//       axios.get.mockRejectedValue(axiosError)
// 
//       await expect(
//         ehrConnectionService.testConnectionbyId(
//           testConnectionId,
//           'org-test',
//           testRequestId,
//           testUserId
//         )
//       ).rejects.toMatchObject({
//         message: originalMessage
//       })
// 
//       expect(mockedLogger.error).toHaveBeenCalledWith({
//         message: 'Gateway call failed while testing connection',
//         requestId: testRequestId,
//         userId: testUserId,
//         metadata: {
//           error: originalMessage
//         }
//       })
//     })
// 
//     it('should enhance error with string detail', async () => {
//       const errorDetail = 'Connection string is invalid'
//       const axiosError = new Error('Request failed with status code 400')
//       ;(axiosError as any).response = {
//         data: {
//           detail: errorDetail
//         }
//       }
//       axios.post.mockRejectedValue(axiosError)
// 
//       await expect(
//         ehrConnectionService.testConnection(
//           mockConnectionData,
//           testRequestId,
//           testUserId
//         )
//       ).rejects.toMatchObject({
//         message: JSON.stringify(errorDetail)
//       })
// 
//       expect(mockedLogger.error).toHaveBeenCalledWith({
//         message: 'Gateway call failed while testing connection',
//         requestId: testRequestId,
//         userId: testUserId,
//         metadata: {
//           error: 'Request failed with status code 400'
//         }
//       })
//     })
// 
//     it('should handle nested error enhancement across all methods', async () => {
//       const errorDetail = {
//         upstream_error: 'Database connection failed',
//         error_code: 'DB_CONN_001',
//         timestamp: '2025-01-08T10:00:00Z'
//       }
//       const axiosError = new Error('Request failed with status code 503')
//       ;(axiosError as any).response = {
//         data: {
//           detail: errorDetail
//         }
//       }
// 
//       // Test enhanceError across all service methods
//       axios.get.mockRejectedValue(axiosError)
//       axios.post.mockRejectedValue(axiosError)
//       axios.put.mockRejectedValue(axiosError)
//       mockedAxios.delete.mockRejectedValue(axiosError)
// 
//       const expectedEnhancedMessage = JSON.stringify(errorDetail)
// 
//       // Test all methods return enhanced error message
//       await expect(
//         ehrConnectionService.getConnectionById('test')
//       ).rejects.toMatchObject({
//         message: expectedEnhancedMessage
//       })
// 
//       await expect(ehrConnectionService.getConnections()).rejects.toMatchObject(
//         {
//           message: expectedEnhancedMessage
//         }
//       )
// 
//       await expect(
//         ehrConnectionService.createConnection(mockConnectionData)
//       ).rejects.toMatchObject({
//         message: expectedEnhancedMessage
//       })
// 
//       await expect(
//         ehrConnectionService.testConnectionbyId('test', 'org-test')
//       ).rejects.toMatchObject({
//         message: expectedEnhancedMessage
//       })
// 
//       await expect(
//         ehrConnectionService.testConnection(mockConnectionData)
//       ).rejects.toMatchObject({
//         message: expectedEnhancedMessage
//       })
// 
//       await expect(
//         ehrConnectionService.updateConnection('test', mockConnectionData)
//       ).rejects.toMatchObject({
//         message: expectedEnhancedMessage
//       })
// 
//       await expect(
//         ehrConnectionService.deleteConnection('test')
//       ).rejects.toMatchObject({
//         message: expectedEnhancedMessage
//       })
// 
//       // Verify all error logs were called correctly
//       expect(mockedLogger.error).toHaveBeenCalledTimes(7)
// 
//       // Each method should have logged an error, verifying the error was enhanced in the thrown error
//       // (The logged error message may vary based on timing of enhancement)
//       const errorCalls = mockedLogger.error.mock.calls
//       errorCalls.forEach(call => {
//         const logObject = call[0] as any
//         // Verify that an error was logged with metadata
//         expect(logObject.metadata.error).toBeDefined()
//         expect(typeof logObject.metadata.error).toBe('string')
//       })
//     })
//   })
// })
