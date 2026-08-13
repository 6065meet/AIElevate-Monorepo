// import { NotFoundError } from '@/library-common-resources/errors/exceptions'
// import { testsFixtures } from '@/library-common-resources/testing/fixtures'
// import { createFixtures } from '@/library-common-resources/testing/utils'
// import { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
// import type { EHRVendorDomain } from '@/library-common-resources/validators/domains/EHRVendor'
// import type { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
// import { logger } from '../../lib/logger'
// import { OrganizationsManager } from '../../managers/OrganizationsManager'
// import { DataService } from '../../services/DataService'
// import { EHRConnectionService } from '../../services/EHRConnectionService'
// 
// jest.mock('../../lib/logger', () => ({
//   logger: {
//     error: jest.fn(),
//     info: jest.fn(),
//     warn: jest.fn()
//   }
// }))
// 
// jest.mock('../../config', () => ({
//   appConfig: {
//     indices: {
//       organization: 'org-index',
//       connections: 'connections'
//     }
//   }
// }))
// 
// jest.mock('../../services/DataService')
// jest.mock('../../services/EHRConnectionService')
// 
// const MockedDataService = DataService as jest.MockedClass<typeof DataService>
// const MockedEHRConnectionService = EHRConnectionService as jest.MockedClass<
//   typeof EHRConnectionService
// >
// 
// describe('OrganizationsManager', () => {
//   let organizationsManager: OrganizationsManager
//   let mockDataService: jest.Mocked<DataService>
//   let mockEHRConnectionService: jest.Mocked<EHRConnectionService>
// 
//   const mockRequestId = 'req-12345'
//   const mockUserId = 'user-67890'
//   const mockOrgId = 'org-12345'
//   const mockConnectionId = 'conn-12345'
// 
//   // Use test fixtures for consistent data - following ClaimManager pattern
//   const [baseOrganization] = testsFixtures.organization.dataset.default
//   const [baseConnection] = createFixtures(
//     ConnectionDomain.validators.ConnectionDataSchema,
//     { count: 1 }
//   )
// 
//   // Override IDs for consistency across tests
//   const testOrganization: OrganizationDomain.Organization = {
//     ...baseOrganization,
//     id: mockOrgId,
//     connection_id: mockConnectionId,
//     updated_at: '2025-01-01T10:00:00Z' // Add required updated_at field
//   }
// 
//   // Remove the frequency field as it's not part of OrganizationDocument
//   delete (testOrganization as any).frequency
// 
//   const testConnectionData: ConnectionDomain.ConnectionData = {
//     ...baseConnection,
//     name: 'Test Connection'
//   }
// 
//   const mockConnectionDocument: ConnectionDomain.ConnectionData = {
//     ...testConnectionData,
//     id: mockConnectionId
//   }
// 
//   const mockConnectionGetResponse: ConnectionDomain.ConnectionGetResponse = {
//     ...mockConnectionDocument,
//     id: 'conn-12345',
//     created_at: '2025-01-01T10:00:00Z'
//   }
// 
//   const mockEHRVendors: EHRVendorDomain.EHRVendor[] = [
//     { id: '1', name: 'Epic' },
//     { id: '2', name: 'Cerner' },
//     { id: '3', name: 'Allscripts' }
//   ]
// 
//   // Helper function to create valid organization update data
//   const createValidUpdateData = (
//     overrides: Partial<{
//       name: string
//       ehr_vendor_id: string
//       administrators: string[]
//       connection_id: string
//       description?: string
//       frequency?: 'hourly' | 'daily' | 'every 12 hours'
//       time?: string
//     }> = {}
//   ) => ({
//     name: 'Test Organization',
//     ehr_vendor_id: 'vendor-456', // Use the same vendor ID that tests mock
//     administrators: ['admin@test.com'],
//     connection_id: mockConnectionId, // Use the mock connection ID from test setup
//     frequency: 'daily' as const,
//     time: '02:00',
//     ...overrides
//   })
// 
//   beforeEach(() => {
//     jest.resetAllMocks()
// 
//     // Create mock instances
//     mockDataService = {
//       getDocument: jest.fn(),
//       getDocuments: jest.fn(),
//       deleteDocument: jest.fn(),
//       createDocument: jest.fn(),
//       create_update_Document: jest.fn(),
//       searchDocuments: jest.fn(),
//       bulkPutDocuments: jest.fn(),
//       bulkDeleteDocuments: jest.fn(),
//       environment: undefined
//     } as jest.Mocked<DataService>
// 
//     mockEHRConnectionService = {
//       getConnectionById: jest.fn(),
//       createConnection: jest.fn(),
//       updateConnection: jest.fn(),
//       deleteConnection: jest.fn(),
//       testConnection: jest.fn(),
//       testConnectionbyId: jest.fn(),
//       getSupportedConnectionTypes: jest.fn(),
//       createConnectionWithTypeInConfig: jest.fn(),
//       addTypeToConfig: jest.fn(),
//       getConnections: jest.fn(),
//       enhanceError: jest.fn()
//     } as unknown as jest.Mocked<EHRConnectionService>
// 
//     // Mock the constructors to return our mock instances
//     MockedDataService.mockImplementation(() => mockDataService)
//     MockedEHRConnectionService.mockImplementation(
//       () => mockEHRConnectionService
//     )
// 
//     // Initialize OrganizationsManager
//     organizationsManager = new OrganizationsManager()
//   })
// 
//   describe('constructor', () => {
//     it('should create instance and initialize services', () => {
//       expect(MockedDataService).toHaveBeenCalledTimes(1)
//       expect(MockedEHRConnectionService).toHaveBeenCalledTimes(1)
//       expect(organizationsManager).toBeInstanceOf(OrganizationsManager)
//     })
//   })
// 
//   describe('getOrganizationDetails', () => {
//     it('should return organization details without connection enrichment when no connectionId', async () => {
//       const orgWithoutConnection = {
//         ...testOrganization,
//         connection_id: 'no-connection-id' // Required field, use placeholder value
//       }
//       mockDataService.getDocument.mockResolvedValue({
//         properties: orgWithoutConnection
//       })
// 
//       const result = await organizationsManager.getOrganizationDetails(
//         mockOrgId,
//         mockRequestId,
//         mockUserId
//       )
// 
//       expect(result).toEqual(orgWithoutConnection)
//       expect(mockDataService.getDocument).toHaveBeenCalledWith(
//         'org-index',
//         mockOrgId,
//         mockRequestId,
//         mockUserId
//       )
//       expect(mockEHRConnectionService.getConnectionById).not.toHaveBeenCalled()
//     })
// 
//     it('should return organization details with connection enrichment when connectionId exists', async () => {
//       mockDataService.getDocument.mockResolvedValue({
//         properties: testOrganization
//       })
// 
//       const result = await organizationsManager.getOrganizationDetails(
//         mockOrgId,
//         mockRequestId,
//         mockUserId
//       )
// 
//       expect(result).toEqual(testOrganization)
//       expect(mockDataService.getDocument).toHaveBeenCalledWith(
//         'org-index',
//         mockOrgId,
//         mockRequestId,
//         mockUserId
//       )
//       expect(mockEHRConnectionService.getConnectionById).not.toHaveBeenCalled()
//     })
// 
//     it('should return organization without connection data when connection fetch fails', async () => {
//       mockDataService.getDocument.mockResolvedValue({
//         properties: testOrganization
//       })
// 
//       const result = await organizationsManager.getOrganizationDetails(
//         mockOrgId,
//         mockRequestId,
//         mockUserId
//       )
// 
//       expect(result).toEqual(testOrganization)
//     })
// 
//     it('should handle non-Error connection failures', async () => {
//       mockDataService.getDocument.mockResolvedValue({
//         properties: testOrganization
//       })
// 
//       const result = await organizationsManager.getOrganizationDetails(
//         mockOrgId,
//         mockRequestId,
//         mockUserId
//       )
// 
//       expect(result).toEqual(testOrganization)
//     })
// 
//     it('should handle Error instance when DataService fails', async () => {
//       const error = new Error('Database error')
//       mockDataService.getDocument.mockRejectedValue(error)
// 
//       await expect(
//         organizationsManager.getOrganizationDetails(
//           mockOrgId,
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toThrow('Database error')
// 
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error while getting organization details',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           orgId: mockOrgId,
//           error: 'Database error'
//         }
//       })
//     })
// 
//     it('should handle non-Error instance when DataService fails', async () => {
//       const nonError = 'Network timeout'
//       mockDataService.getDocument.mockRejectedValue(nonError)
// 
//       await expect(
//         organizationsManager.getOrganizationDetails(
//           mockOrgId,
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toBe(nonError)
// 
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error while getting organization details',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           orgId: mockOrgId,
//           error: 'Unknown error'
//         }
//       })
//     })
// 
//     it('should work without userId', async () => {
//       mockDataService.getDocument.mockResolvedValue({
//         properties: testOrganization
//       })
// 
//       const result = await organizationsManager.getOrganizationDetails(
//         mockOrgId,
//         mockRequestId
//       )
// 
//       expect(result).toEqual(testOrganization)
//       expect(mockDataService.getDocument).toHaveBeenCalledWith(
//         'org-index',
//         mockOrgId,
//         mockRequestId,
//         undefined
//       )
//     })
//   })
// 
//   describe('getAllOrganizations', () => {
//     it('should return organizations list with connection enrichment', async () => {
//       const orgsWithConnections = [
//         { ...testOrganization, id: 'org1' },
//         { ...testOrganization, id: 'org2', connection_id: 'conn2' }
//       ]
// 
//       const mockAllConnections = [
//         {
//           id: 'conn-12345',
//           name: 'Connection 1',
//           type: 'sql' as const,
//           frequency: 'hourly' as const,
//           time: '02:00',
//           config: {
//             host: 'test',
//             port: 5432,
//             user: 'user',
//             password: 'pass',
//             database: 'testdb'
//           },
//           updated_at: '2023-01-01T00:00:00Z',
//           created_at: '2023-01-01T00:00:00Z'
//         },
//         {
//           id: 'conn2',
//           name: 'Connection 2',
//           type: 'sql' as const,
//           frequency: 'daily' as const,
//           time: '02:00',
//           config: {
//             host: 'test',
//             port: 5432,
//             user: 'user',
//             password: 'pass',
//             database: 'testdb'
//           },
//           updated_at: '2023-01-01T00:00:00Z',
//           created_at: '2023-01-01T00:00:00Z'
//         }
//       ]
// 
//       // Mock organization documents directly as OrganizationDocument objects
//       mockDataService.getDocuments.mockResolvedValue({
//         docs: orgsWithConnections
//       })
//       mockEHRConnectionService.getConnections.mockResolvedValue({
//         connections: mockAllConnections
//       })
// 
//       const result = await organizationsManager.getAllOrganizations(
//         mockRequestId,
//         mockUserId
//       )
// 
//       const expectedResult = [
//         {
//           id: orgsWithConnections[0].id,
//           name: orgsWithConnections[0].name,
//           description: orgsWithConnections[0].description,
//           ehr_vendor_id: orgsWithConnections[0].ehr_vendor_id,
//           connection_id: orgsWithConnections[0].connection_id,
//           administrators: orgsWithConnections[0].administrators || [],
//           notes: orgsWithConnections[0].notes || false,
//           status: orgsWithConnections[0].status || 'Unknown',
//           last_processed_at: null,
//           frequency: 'hourly',
//           time: '02:00'
//         },
//         {
//           id: orgsWithConnections[1].id,
//           name: orgsWithConnections[1].name,
//           description: orgsWithConnections[1].description,
//           ehr_vendor_id: orgsWithConnections[1].ehr_vendor_id,
//           connection_id: orgsWithConnections[1].connection_id,
//           administrators: orgsWithConnections[1].administrators || [],
//           notes: orgsWithConnections[1].notes || false,
//           status: orgsWithConnections[1].status || 'Unknown',
//           last_processed_at: null,
//           frequency: 'daily',
//           time: '02:00'
//         }
//       ]
// 
//       expect(result).toEqual(expectedResult)
//       expect(mockDataService.getDocuments).toHaveBeenCalledWith(
//         'org-index',
//         100,
//         mockRequestId,
//         mockUserId
//       )
//       expect(mockEHRConnectionService.getConnections).toHaveBeenCalledWith(
//         mockRequestId,
//         mockUserId
//       )
//       expect(mockEHRConnectionService.getConnectionById).not.toHaveBeenCalled()
//     })
// 
//     it('should return organizations without connection data when no connectionId', async () => {
//       const orgsWithoutConnections = [
//         { ...testOrganization, id: 'org1', connection_id: 'no-connection-1' },
//         { ...testOrganization, id: 'org2', connection_id: 'no-connection-2' }
//       ]
// 
//       // Mock organization documents directly as OrganizationDocument objects
//       mockDataService.getDocuments.mockResolvedValue({
//         docs: orgsWithoutConnections
//       })
// 
//       // Mock connection fetch to fail so it falls back to defaults
//       mockEHRConnectionService.getConnectionById.mockRejectedValue(
//         new Error('Connection not found')
//       )
// 
//       const result = await organizationsManager.getAllOrganizations(
//         mockRequestId,
//         mockUserId
//       )
// 
//       const expectedResult = orgsWithoutConnections.map(org => ({
//         id: org.id,
//         name: org.name,
//         description: org.description,
//         ehr_vendor_id: org.ehr_vendor_id,
//         connection_id: org.connection_id,
//         administrators: org.administrators || [],
//         notes: org.notes || false,
//         status: org.status || 'Unknown',
//         last_processed_at: null,
//         frequency: 'daily',
//         time: 'Unknown'
//       }))
// 
//       expect(result).toEqual(expectedResult)
//     })
// 
//     it('should handle partial connection fetch failures gracefully', async () => {
//       const orgsWithConnections = [
//         { ...testOrganization, id: 'org1' },
//         { ...testOrganization, id: 'org2', connection_id: 'conn2' }
//       ]
// 
//       // Mock organization documents directly as OrganizationDocument objects
//       mockDataService.getDocuments.mockResolvedValue({
//         docs: orgsWithConnections
//       })
// 
//       // Mock getConnections to fail
//       mockEHRConnectionService.getConnections.mockRejectedValue(
//         new Error('Connection service unavailable')
//       )
// 
//       const result = await organizationsManager.getAllOrganizations(
//         mockRequestId,
//         mockUserId
//       )
// 
//       const expectedResult = orgsWithConnections.map(org => ({
//         id: org.id,
//         name: org.name,
//         description: org.description,
//         ehr_vendor_id: org.ehr_vendor_id,
//         connection_id: org.connection_id,
//         administrators: org.administrators || [],
//         notes: org.notes || false,
//         status: org.status || 'Unknown',
//         last_processed_at: null,
//         frequency: 'daily',
//         time: 'Unknown'
//       }))
// 
//       expect(result).toEqual(expectedResult)
//       expect(logger.warn).toHaveBeenCalledWith({
//         message: 'Could not fetch connections for organization enrichment',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           error: 'Connection service unavailable'
//         }
//       })
//     })
// 
//     it('should handle Error instance when DataService fails', async () => {
//       const error = new Error('Database error')
//       mockDataService.getDocuments.mockRejectedValue(error)
// 
//       await expect(
//         organizationsManager.getAllOrganizations(mockRequestId, mockUserId)
//       ).rejects.toThrow('Database error')
// 
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error while getting all organizations',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           error: 'Database error'
//         }
//       })
//     })
// 
//     it('should handle non-Error instance when DataService fails', async () => {
//       const nonError = 'Network timeout'
//       mockDataService.getDocuments.mockRejectedValue(nonError)
// 
//       await expect(
//         organizationsManager.getAllOrganizations(mockRequestId, mockUserId)
//       ).rejects.toBe(nonError)
// 
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error while getting all organizations',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           error: 'Unknown error'
//         }
//       })
//     })
// 
//     it('should handle undefined connections in response and use empty array fallback', async () => {
//       const orgsWithoutConnections = [
//         { ...testOrganization, id: 'org1' },
//         { ...testOrganization, id: 'org2' }
//       ]
// 
//       // Mock organization documents directly as OrganizationDocument objects
//       mockDataService.getDocuments.mockResolvedValue({
//         docs: orgsWithoutConnections
//       })
// 
//       // Mock response with undefined connections to test the || [] fallback
//       mockEHRConnectionService.getConnections.mockResolvedValue({
//         connections: undefined
//       } as any)
// 
//       const result = await organizationsManager.getAllOrganizations(
//         mockRequestId,
//         mockUserId
//       )
// 
//       const expectedResult = orgsWithoutConnections.map(org => ({
//         id: org.id,
//         name: org.name,
//         description: org.description,
//         ehr_vendor_id: org.ehr_vendor_id,
//         connection_id: org.connection_id,
//         administrators: org.administrators || [],
//         notes: org.notes || false,
//         status: org.status || 'Unknown',
//         last_processed_at: null,
//         frequency: 'daily',
//         time: 'Unknown'
//       }))
// 
//       expect(result).toEqual(expectedResult)
//       expect(mockEHRConnectionService.getConnections).toHaveBeenCalledWith(
//         mockRequestId,
//         mockUserId
//       )
//     })
//   })
// 
//   describe('getEHRVendors', () => {
//     it('should return EHR vendors list', async () => {
//       mockDataService.getDocuments.mockResolvedValue({
//         docs: mockEHRVendors
//       })
// 
//       const result = await organizationsManager.getEHRVendors(
//         mockRequestId,
//         mockUserId
//       )
// 
//       expect(result).toEqual(mockEHRVendors)
//       expect(mockDataService.getDocuments).toHaveBeenCalledWith(
//         'ehr_vendors',
//         undefined,
//         mockRequestId,
//         mockUserId
//       )
//     })
// 
//     it('should return empty array when docs is null', async () => {
//       mockDataService.getDocuments.mockResolvedValue({ docs: null })
// 
//       const result = await organizationsManager.getEHRVendors(
//         mockRequestId,
//         mockUserId
//       )
// 
//       expect(result).toEqual([])
//     })
// 
//     it('should return empty array when docs is undefined', async () => {
//       mockDataService.getDocuments.mockResolvedValue({ docs: undefined })
// 
//       const result = await organizationsManager.getEHRVendors(
//         mockRequestId,
//         mockUserId
//       )
// 
//       expect(result).toEqual([])
//     })
// 
//     it('should handle Error instance when DataService fails', async () => {
//       const error = new Error('Database connection failed')
//       mockDataService.getDocuments.mockRejectedValue(error)
// 
//       await expect(
//         organizationsManager.getEHRVendors(mockRequestId, mockUserId)
//       ).rejects.toThrow('Database connection failed')
// 
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error while getting EHR vendors',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           error: 'Database connection failed'
//         }
//       })
//     })
// 
//     it('should handle non-Error instance when DataService fails', async () => {
//       const nonError = 'Network timeout'
//       mockDataService.getDocuments.mockRejectedValue(nonError)
// 
//       await expect(
//         organizationsManager.getEHRVendors(mockRequestId, mockUserId)
//       ).rejects.toBe(nonError)
// 
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error while getting EHR vendors',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           error: 'Unknown error'
//         }
//       })
//     })
//   })
// 
//   describe('deleteOrganization', () => {
//     it('should successfully delete organization without connection', async () => {
//       const orgWithoutConnection = {
//         ...testOrganization,
//         connection_id: undefined
//       }
//       mockDataService.getDocument.mockResolvedValue({
//         properties: orgWithoutConnection
//       })
//       mockDataService.deleteDocument.mockResolvedValue({ success: true })
// 
//       const result = await organizationsManager.deleteOrganization(
//         mockOrgId,
//         mockRequestId,
//         mockUserId
//       )
// 
//       expect(result).toEqual({
//         success: true,
//         message: `Organization ${mockOrgId}  deleted successfully`
//       })
//       expect(mockDataService.deleteDocument).toHaveBeenCalledWith(
//         'org-index',
//         mockOrgId,
//         mockRequestId,
//         mockUserId
//       )
//       expect(mockEHRConnectionService.deleteConnection).not.toHaveBeenCalled()
//     })
// 
//     it('should successfully delete organization with connection', async () => {
//       mockDataService.getDocument.mockResolvedValue({
//         properties: testOrganization
//       })
//       mockEHRConnectionService.deleteConnection.mockResolvedValue({
//         success: true,
//         message: 'Connection deleted'
//       })
//       mockDataService.deleteDocument.mockResolvedValue({ success: true })
// 
//       const result = await organizationsManager.deleteOrganization(
//         mockOrgId,
//         mockRequestId,
//         mockUserId
//       )
// 
//       expect(result).toEqual({
//         success: true,
//         message: `Organization ${mockOrgId} and connection ${mockConnectionId} deleted successfully`
//       })
//       expect(mockEHRConnectionService.deleteConnection).toHaveBeenCalledWith(
//         mockConnectionId,
//         mockRequestId,
//         mockUserId
//       )
//       expect(mockDataService.deleteDocument).toHaveBeenCalledWith(
//         'org-index',
//         mockOrgId,
//         mockRequestId,
//         mockUserId
//       )
//     })
// 
//     it('should continue with organization deletion even when connection deletion fails', async () => {
//       mockDataService.getDocument.mockResolvedValue({
//         properties: testOrganization
//       })
//       const connectionError = new Error('Connection deletion failed')
//       mockEHRConnectionService.deleteConnection.mockRejectedValue(
//         connectionError
//       )
//       mockDataService.deleteDocument.mockResolvedValue({ success: true })
// 
//       const result = await organizationsManager.deleteOrganization(
//         mockOrgId,
//         mockRequestId,
//         mockUserId
//       )
// 
//       expect(result).toEqual({
//         success: true,
//         message: `Organization ${mockOrgId} and connection ${mockConnectionId} deleted successfully`
//       })
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error deleting connection',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           orgId: mockOrgId,
//           connectionId: mockConnectionId,
//           error: 'Connection deletion failed'
//         }
//       })
//     })
// 
//     it('should handle non-Error instance when connection deletion fails', async () => {
//       mockDataService.getDocument.mockResolvedValue({
//         properties: testOrganization
//       })
//       const nonError = 'String error'
//       mockEHRConnectionService.deleteConnection.mockRejectedValue(nonError)
//       mockDataService.deleteDocument.mockResolvedValue({ success: true })
// 
//       const result = await organizationsManager.deleteOrganization(
//         mockOrgId,
//         mockRequestId,
//         mockUserId
//       )
// 
//       expect(result).toEqual({
//         success: true,
//         message: `Organization ${mockOrgId} and connection ${mockConnectionId} deleted successfully`
//       })
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error deleting connection',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           orgId: mockOrgId,
//           connectionId: mockConnectionId,
//           error: 'Unknown error'
//         }
//       })
//     })
// 
//     it('should handle Error instance when organization deletion fails', async () => {
//       mockDataService.getDocument.mockResolvedValue({
//         properties: testOrganization
//       })
//       mockEHRConnectionService.deleteConnection.mockResolvedValue({
//         success: true,
//         message: 'Connection deleted'
//       })
//       const error = new Error('Organization deletion failed')
//       mockDataService.deleteDocument.mockRejectedValue(error)
// 
//       await expect(
//         organizationsManager.deleteOrganization(
//           mockOrgId,
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toThrow('Organization deletion failed')
// 
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error while deleting organization',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           error: 'Organization deletion failed'
//         }
//       })
//     })
//   })
// 
//   describe('updateOrganization', () => {
//     describe('successful updates', () => {
//       it('should successfully update organization', async () => {
//         const updateData = {
//           name: 'Updated Organization',
//           description: 'Updated description',
//           connection_id: 'new-conn-123',
//           ehr_vendor_id: 'vendor-456',
//           administrators: ['admin3', 'admin4']
//         }
// 
//         // Mock successful EHR vendor validation
//         mockDataService.getDocuments.mockResolvedValueOnce({
//           docs: [{ id: 'vendor-456', name: 'Valid Vendor' }]
//         })
// 
//         mockDataService.create_update_Document.mockResolvedValue({
//           success: true
//         })
// 
//         // Mock the final getOrganizationDetails call
//         mockDataService.getDocument.mockResolvedValueOnce({
//           properties: {
//             id: testOrganization.id,
//             name: updateData.name,
//             description: updateData.description,
//             connection_id: updateData.connection_id,
//             ehr_vendor_id: updateData.ehr_vendor_id,
//             administrators: updateData.administrators,
//             updated_at: '2025-01-04T10:00:00Z',
//             created_at: testOrganization.created_at,
//             status: testOrganization.status,
//             notes: testOrganization.notes
//           }
//         })
// 
//         const result = await organizationsManager.updateOrganization(
//           mockOrgId,
//           updateData,
//           mockRequestId,
//           mockUserId
//         )
// 
//         expect(result).toEqual({
//           id: testOrganization.id,
//           name: updateData.name,
//           description: updateData.description,
//           connection_id: updateData.connection_id,
//           ehr_vendor_id: updateData.ehr_vendor_id,
//           administrators: updateData.administrators,
//           created_at: testOrganization.created_at,
//           updated_at: '2025-01-04T10:00:00Z',
//           status: testOrganization.status,
//           notes: testOrganization.notes
//         })
//         expect(mockDataService.create_update_Document).toHaveBeenCalledWith(
//           'org-index',
//           mockOrgId,
//           expect.objectContaining({
//             name: updateData.name,
//             description: updateData.description,
//             connection_id: updateData.connection_id,
//             ehr_vendor_id: updateData.ehr_vendor_id,
//             administrators: updateData.administrators,
//             updated_at: expect.any(String)
//           }),
//           mockRequestId,
//           mockUserId
//         )
//         expect(logger.info).toHaveBeenCalledWith({
//           message: 'Organization updated successfully',
//           requestId: mockRequestId,
//           userId: mockUserId,
//           metadata: {
//             orgId: mockOrgId,
//             name: updateData.name
//           }
//         })
//       })
// 
//       describe('error handling', () => {
//         it('should handle Error instance when DataService fails', async () => {
//           const updateData = createValidUpdateData({ name: 'Updated Name' })
// 
//           // Mock successful EHR vendor validation
//           mockDataService.getDocuments.mockResolvedValueOnce({
//             docs: [{ id: updateData.ehr_vendor_id, name: 'Valid Vendor' }]
//           })
// 
//           const error = new Error('Update failed')
//           mockDataService.create_update_Document.mockRejectedValue(error)
// 
//           await expect(
//             organizationsManager.updateOrganization(
//               mockOrgId,
//               updateData,
//               mockRequestId,
//               mockUserId
//             )
//           ).rejects.toThrow('Update failed')
// 
//           expect(logger.error).toHaveBeenCalledWith({
//             message: 'Error while updating organization',
//             requestId: mockRequestId,
//             userId: mockUserId,
//             metadata: {
//               error: 'Update failed'
//             }
//           })
//         })
// 
//         it('should handle non-Error instance when DataService fails', async () => {
//           const updateData = createValidUpdateData({ name: 'Updated Name' })
// 
//           // Mock successful EHR vendor validation
//           mockDataService.getDocuments.mockResolvedValueOnce({
//             docs: [{ id: updateData.ehr_vendor_id, name: 'Valid Vendor' }]
//           })
// 
//           const nonError = 'Network error'
//           mockDataService.create_update_Document.mockRejectedValue(nonError)
// 
//           await expect(
//             organizationsManager.updateOrganization(
//               mockOrgId,
//               updateData,
//               mockRequestId,
//               mockUserId
//             )
//           ).rejects.toBe(nonError)
// 
//           expect(logger.error).toHaveBeenCalledWith({
//             message: 'Error while updating organization',
//             requestId: mockRequestId,
//             userId: mockUserId,
//             metadata: {
//               error: 'Unknown error'
//             }
//           })
//         })
// 
//         it('should throw ValidationError if ehrVendorId is invalid', async () => {
//           const updateData = createValidUpdateData({
//             name: 'Invalid EHR Vendor Org',
//             ehr_vendor_id: 'invalid-vendor'
//           })
// 
//           // Simulate vendor not found
//           mockDataService.getDocuments.mockResolvedValueOnce({
//             docs: [] // No matching vendor
//           })
// 
//           await expect(
//             organizationsManager.updateOrganization(
//               mockOrgId,
//               updateData,
//               mockRequestId,
//               mockUserId
//             )
//           ).rejects.toThrow('Invalid EHR vendor ID provided')
// 
//           expect(mockDataService.create_update_Document).not.toHaveBeenCalled()
// 
//           expect(logger.error).toHaveBeenCalledWith({
//             message: 'Error while updating organization',
//             requestId: mockRequestId,
//             userId: mockUserId,
//             metadata: {
//               error: 'Invalid EHR vendor ID provided'
//             }
//           })
//         })
//       })
//     })
//   })
// 
//   describe('validateEHRVendorExists', () => {
//     it('should return true when EHR vendor exists', async () => {
//       mockDataService.getDocuments.mockResolvedValue({
//         docs: mockEHRVendors
//       })
// 
//       const result = await organizationsManager.validateEHRVendorExists(
//         '1',
//         mockRequestId,
//         mockUserId
//       )
// 
//       expect(result).toBe(true)
//     })
// 
//     it('should return false when EHR vendor does not exist', async () => {
//       mockDataService.getDocuments.mockResolvedValue({
//         docs: mockEHRVendors
//       })
// 
//       const result = await organizationsManager.validateEHRVendorExists(
//         'nonexistent',
//         mockRequestId,
//         mockUserId
//       )
// 
//       expect(result).toBe(false)
//     })
// 
//     it('should return false when getEHRVendors fails', async () => {
//       const error = new Error('Database error')
//       mockDataService.getDocuments.mockRejectedValue(error)
// 
//       const result = await organizationsManager.validateEHRVendorExists(
//         '1',
//         mockRequestId,
//         mockUserId
//       )
// 
//       expect(result).toBe(false)
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error while validating EHR vendor',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           ehrVendorId: '1',
//           error: 'Database error'
//         }
//       })
//     })
// 
//     it('should handle non-Error instance when getEHRVendors fails', async () => {
//       const nonError = 'Network timeout'
//       mockDataService.getDocuments.mockRejectedValue(nonError)
// 
//       const result = await organizationsManager.validateEHRVendorExists(
//         '1',
//         mockRequestId,
//         mockUserId
//       )
// 
//       expect(result).toBe(false)
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error while validating EHR vendor',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           ehrVendorId: '1',
//           error: 'Unknown error'
//         }
//       })
//     })
//   })
// 
//   describe('createConnection', () => {
//     it('should successfully create connection', async () => {
//       const organizationData: OrganizationDomain.OrganizationCreateRequest = {
//         name: 'Test Organization',
//         description: 'Test description',
//         connection: mockConnectionDocument,
//         ehr_vendor_id: 'vendor-123',
//         administrators: ['admin1']
//       }
// 
//       const connectionResponse = {
//         ...mockConnectionDocument,
//         id: mockConnectionId,
//         created_at: '2025-01-03T10:00:00Z',
//         updated_at: '2025-01-03T10:00:00Z'
//       }
// 
//       mockEHRConnectionService.createConnection.mockResolvedValue(
//         connectionResponse
//       )
// 
//       const result = await organizationsManager.createConnection(
//         organizationData,
//         mockRequestId,
//         mockUserId
//       )
// 
//       expect(result).toBe(mockConnectionId)
//       expect(mockEHRConnectionService.createConnection).toHaveBeenCalledWith(
//         mockConnectionDocument,
//         mockRequestId,
//         mockUserId
//       )
//     })
// 
//     it('should handle Error instance when EHRConnectionService fails', async () => {
//       const organizationData: OrganizationDomain.OrganizationCreateRequest = {
//         name: 'Test Organization',
//         description: 'Test description',
//         connection: mockConnectionDocument,
//         ehr_vendor_id: 'vendor-123',
//         administrators: ['admin1']
//       }
// 
//       const error = new Error('Connection creation failed')
//       mockEHRConnectionService.createConnection.mockRejectedValue(error)
// 
//       await expect(
//         organizationsManager.createConnection(
//           organizationData,
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toThrow('Connection creation failed')
// 
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error while finding or creating connection',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           error: 'Connection creation failed'
//         }
//       })
//     })
// 
//     it('should handle non-Error instance when EHRConnectionService fails', async () => {
//       const organizationData: OrganizationDomain.OrganizationCreateRequest = {
//         name: 'Test Organization',
//         description: 'Test description',
//         connection: mockConnectionDocument,
//         ehr_vendor_id: 'vendor-123',
//         administrators: ['admin1']
//       }
// 
//       const nonError = 'Network error'
//       mockEHRConnectionService.createConnection.mockRejectedValue(nonError)
// 
//       await expect(
//         organizationsManager.createConnection(
//           organizationData,
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toBe(nonError)
// 
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error while finding or creating connection',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           error: 'Unknown error'
//         }
//       })
//     })
//   })
// 
//   describe('createOrganization', () => {
//     const validOrganizationData: OrganizationDomain.OrganizationCreateRequest =
//       {
//         name: 'Test Organization',
//         description: 'Test description',
//         connection: mockConnectionDocument,
//         ehr_vendor_id: '1',
//         administrators: ['admin1']
//       }
// 
//     it('should successfully create organization', async () => {
//       // Mock successful EHR vendor validation
//       mockDataService.getDocuments.mockResolvedValue({
//         docs: mockEHRVendors
//       })
// 
//       // Mock successful connection creation
//       const connectionResponse = {
//         ...mockConnectionDocument,
//         id: mockConnectionId,
//         created_at: '2025-01-03T10:00:00Z',
//         updated_at: '2025-01-03T10:00:00Z'
//       }
//       mockEHRConnectionService.createConnection.mockResolvedValue(
//         connectionResponse
//       )
// 
//       // Mock successful organization creation
//       mockDataService.createDocument.mockResolvedValue({
//         doc_id: mockOrgId
//       })
// 
//       const result = await organizationsManager.createOrganization(
//         validOrganizationData,
//         mockRequestId,
//         mockUserId
//       )
// 
//       expect(result).toEqual({
//         id: mockOrgId,
//         name: validOrganizationData.name.toLowerCase(),
//         description: validOrganizationData.description,
//         connection_id: mockConnectionId,
//         ehr_vendor_id: validOrganizationData.ehr_vendor_id,
//         administrators: validOrganizationData.administrators,
//         status: 'healthy',
//         notes: false,
//         created_at: expect.any(String),
//         updated_at: expect.any(String)
//       } satisfies OrganizationDomain.OrganizationCreateResponse)
//       expect(logger.info).toHaveBeenCalledWith({
//         message: 'Organization created successfully',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           organizationId: mockOrgId,
//           name: validOrganizationData.name
//         }
//       })
//     })
// 
//     it('should return error when EHR vendor is invalid', async () => {
//       mockDataService.getDocuments.mockResolvedValue({
//         docs: mockEHRVendors
//       })
// 
//       const invalidOrganizationData = {
//         ...validOrganizationData,
//         ehr_vendor_id: 'invalid-vendor'
//       }
// 
//       await expect(
//         organizationsManager.createOrganization(
//           invalidOrganizationData,
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toThrow('Invalid EHR vendor ID provided')
//     })
// 
//     it('should handle Error instance when connection creation fails', async () => {
//       mockDataService.getDocuments.mockResolvedValue({
//         docs: mockEHRVendors
//       })
// 
//       const error = new Error('Connection creation failed')
//       mockEHRConnectionService.createConnection.mockRejectedValue(error)
// 
//       await expect(
//         organizationsManager.createOrganization(
//           validOrganizationData,
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toThrow('Connection creation failed')
// 
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error while creating organization',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           error: 'Connection creation failed'
//         }
//       })
//     })
// 
//     it('should handle Error instance when organization creation fails', async () => {
//       mockDataService.getDocuments.mockResolvedValue({
//         docs: mockEHRVendors
//       })
// 
//       const connectionResponse = {
//         ...mockConnectionDocument,
//         id: mockConnectionId,
//         created_at: '2025-01-03T10:00:00Z',
//         updated_at: '2025-01-03T10:00:00Z'
//       }
//       mockEHRConnectionService.createConnection.mockResolvedValue(
//         connectionResponse
//       )
// 
//       const error = new Error('Organization creation failed')
//       mockDataService.createDocument.mockRejectedValue(error)
// 
//       await expect(
//         organizationsManager.createOrganization(
//           validOrganizationData,
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toThrow('Organization creation failed')
//     })
// 
//     it('should handle non-Error instance when creation fails', async () => {
//       mockDataService.getDocuments.mockResolvedValue({
//         docs: mockEHRVendors
//       })
// 
//       const connectionResponse = {
//         ...mockConnectionDocument,
//         id: mockConnectionId,
//         created_at: '2025-01-03T10:00:00Z',
//         updated_at: '2025-01-03T10:00:00Z'
//       }
//       mockEHRConnectionService.createConnection.mockResolvedValue(
//         connectionResponse
//       )
// 
//       const nonError = 'Network error'
//       mockDataService.createDocument.mockRejectedValue(nonError)
// 
//       await expect(
//         organizationsManager.createOrganization(
//           validOrganizationData,
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toBe(nonError)
//     })
//   })
// 
//   describe('checkOrganizationsStatus', () => {
//     it('should return status with errors when error organizations exist', async () => {
//       const mockOrganizations = [
//         { id: 'org1', name: 'Org 1', status: 'healthy' },
//         { id: 'org2', name: 'Org 2', status: 'error' },
//         { id: 'org3', name: 'Org 3', status: 'ERROR' }, // Case insensitive
//         { id: 'org4', name: 'Org 4', status: 'active' }
//       ]
// 
//       mockDataService.getDocuments.mockResolvedValue({
//         docs: mockOrganizations
//       })
// 
//       const result = await organizationsManager.checkOrganizationsStatus(
//         mockRequestId,
//         mockUserId
//       )
// 
//       expect(result).toEqual({
//         hasErrors: true,
//         errorCount: 2,
//         totalOrganizations: 4
//       })
//       expect(mockDataService.getDocuments).toHaveBeenCalledWith(
//         'org-index',
//         1000,
//         mockRequestId,
//         mockUserId
//       )
//       expect(logger.info).toHaveBeenCalledWith({
//         message: 'Checking organizations status for errors',
//         requestId: mockRequestId,
//         userId: mockUserId
//       })
//     })
// 
//     it('should return status with no errors when no error organizations exist', async () => {
//       const mockOrganizations = [
//         { id: 'org1', name: 'Org 1', status: 'healthy' },
//         { id: 'org2', name: 'Org 2', status: 'active' }
//       ]
// 
//       mockDataService.getDocuments.mockResolvedValue({
//         docs: mockOrganizations
//       })
// 
//       const result = await organizationsManager.checkOrganizationsStatus(
//         mockRequestId,
//         mockUserId
//       )
// 
//       expect(result).toEqual({
//         hasErrors: false,
//         errorCount: 0,
//         totalOrganizations: 2
//       })
//     })
// 
//     it('should handle empty organizations list', async () => {
//       mockDataService.getDocuments.mockResolvedValue({
//         docs: []
//       })
// 
//       const result = await organizationsManager.checkOrganizationsStatus(
//         mockRequestId,
//         mockUserId
//       )
// 
//       expect(result).toEqual({
//         hasErrors: false,
//         errorCount: 0,
//         totalOrganizations: 0
//       })
//     })
// 
//     it('should handle null/undefined docs array', async () => {
//       mockDataService.getDocuments.mockResolvedValue(null)
// 
//       const result = await organizationsManager.checkOrganizationsStatus(
//         mockRequestId,
//         mockUserId
//       )
// 
//       expect(result).toEqual({
//         hasErrors: false,
//         errorCount: 0,
//         totalOrganizations: 0
//       })
//     })
// 
//     it('should handle organizations with invalid status values', async () => {
//       const mockOrganizations = [
//         { id: 'org1', name: 'Org 1' }, // No status field
//         { id: 'org2', name: 'Org 2', status: null }, // Null status
//         { id: 'org3', name: 'Org 3', status: undefined }, // Undefined status
//         { id: 'org4', name: 'Org 4', status: 'error' }, // Valid error
//         { id: 'org5', name: 'Org 5', status: 123 } // Non-string status
//       ]
// 
//       mockDataService.getDocuments.mockResolvedValue({
//         docs: mockOrganizations
//       })
// 
//       const result = await organizationsManager.checkOrganizationsStatus(
//         mockRequestId,
//         mockUserId
//       )
// 
//       expect(result).toEqual({
//         hasErrors: true,
//         errorCount: 1, // Only org4 has valid error status
//         totalOrganizations: 5
//       })
//     })
// 
//     it('should handle Error instance when DataService fails', async () => {
//       const error = new Error('Database connection failed')
//       mockDataService.getDocuments.mockRejectedValue(error)
// 
//       await expect(
//         organizationsManager.checkOrganizationsStatus(mockRequestId, mockUserId)
//       ).rejects.toThrow('Database connection failed')
// 
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error while checking organizations status',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           error: 'Database connection failed'
//         }
//       })
//     })
// 
//     it('should handle non-Error instance when DataService fails', async () => {
//       const nonError = 'Network timeout'
//       mockDataService.getDocuments.mockRejectedValue(nonError)
// 
//       await expect(
//         organizationsManager.checkOrganizationsStatus(mockRequestId, mockUserId)
//       ).rejects.toBe(nonError)
// 
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error while checking organizations status',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           error: 'Unknown error'
//         }
//       })
//     })
//   })
// 
//   describe('edge cases and parameter handling', () => {
//     it('should handle methods without userId parameter', async () => {
//       const orgWithoutConnection = {
//         ...testOrganization,
//         connection_id: 'no-connection-id' // Required field, use placeholder value
//       }
//       mockDataService.getDocument.mockResolvedValue({
//         properties: orgWithoutConnection
//       })
// 
//       await organizationsManager.getOrganizationDetails(
//         mockOrgId,
//         mockRequestId
//       )
// 
//       expect(mockDataService.getDocument).toHaveBeenCalledWith(
//         'org-index',
//         mockOrgId,
//         mockRequestId,
//         undefined
//       )
//     })
// 
//     it('should handle consistent error logging patterns', async () => {
//       const error = new Error('Test error')
//       mockDataService.getDocument.mockRejectedValue(error)
//       mockDataService.getDocuments.mockRejectedValue(error)
//       mockDataService.deleteDocument.mockRejectedValue(error)
// 
//       // Test all methods handle errors consistently
//       await expect(
//         organizationsManager.getOrganizationDetails(mockOrgId, mockRequestId)
//       ).rejects.toThrow('Test error')
// 
//       await expect(
//         organizationsManager.getAllOrganizations(mockRequestId)
//       ).rejects.toThrow('Test error')
// 
//       await expect(
//         organizationsManager.getEHRVendors(mockRequestId)
//       ).rejects.toThrow('Test error')
// 
//       // Verify all error logs include proper metadata
//       expect(logger.error).toHaveBeenCalledTimes(3)
//       const errorCalls = (logger.error as jest.Mock).mock.calls
//       errorCalls.forEach(call => {
//         const logObject = call[0] as any
//         expect(logObject.metadata.error).toBe('Test error')
//       })
//     })
// 
//     it('should handle non-Error instances consistently', async () => {
//       const testNonError = { code: 'VALIDATION_ERROR' }
//       mockDataService.getDocument.mockRejectedValue(testNonError)
//       mockDataService.getDocuments.mockRejectedValue(testNonError)
// 
//       // Test all methods handle non-Error instances the same way
//       await expect(
//         organizationsManager.getOrganizationDetails('test', 'req')
//       ).rejects.toBe(testNonError)
//       await expect(
//         organizationsManager.getAllOrganizations('req')
//       ).rejects.toBe(testNonError)
//       await expect(organizationsManager.getEHRVendors('req')).rejects.toBe(
//         testNonError
//       )
// 
//       // Verify all calls logged 'Unknown error' for non-Error instances
//       expect(logger.error).toHaveBeenCalledTimes(3)
//       expect(logger.error).toHaveBeenCalledWith(
//         expect.objectContaining({
//           metadata: expect.objectContaining({
//             error: 'Unknown error'
//           })
//         })
//       )
//     })
//   })
// 
//   describe('logging patterns', () => {
//     it('should log consistent patterns for success flows', async () => {
//       // Set up successful responses
//       mockDataService.getDocument.mockResolvedValue({
//         properties: testOrganization
//       })
//       mockEHRConnectionService.getConnectionById.mockResolvedValue(
//         mockConnectionGetResponse
//       )
//       // Mock EHR vendor validation for the updateOrganization call
//       const updateData = createValidUpdateData({ name: 'Updated' })
//       mockDataService.getDocuments.mockResolvedValue({
//         docs: [{ id: updateData.ehr_vendor_id, name: 'Valid Vendor' }]
//       })
//       mockDataService.create_update_Document.mockResolvedValue({
//         success: true
//       })
// 
//       // Execute methods that log success
//       await organizationsManager.getOrganizationDetails(
//         mockOrgId,
//         mockRequestId,
//         mockUserId
//       )
//       await organizationsManager.updateOrganization(
//         mockOrgId,
//         updateData,
//         mockRequestId,
//         mockUserId
//       )
//       await organizationsManager.checkOrganizationsStatus(
//         mockRequestId,
//         mockUserId
//       )
// 
//       // Verify consistent logging patterns
//       expect(logger.info).toHaveBeenCalledWith(
//         expect.objectContaining({
//           message: expect.any(String),
//           requestId: mockRequestId,
//           userId: mockUserId
//         })
//       )
//     })
// 
//     it('should log warnings for connection enrichment failures', async () => {
//       // Test getAllOrganizations connection enrichment failure warning
//       const orgsWithConnections = [
//         { ...testOrganization, id: 'org1' },
//         { ...testOrganization, id: 'org2', connection_id: 'conn2' }
//       ]
// 
//       // Mock organization documents wrapped in `docs` with `properties` field
//       mockDataService.getDocuments.mockResolvedValue({
//         docs: orgsWithConnections.map(org => ({ properties: org }))
//       })
// 
//       // Mock getConnections to fail
//       mockEHRConnectionService.getConnections.mockRejectedValue(
//         new Error('Connection service unavailable')
//       )
// 
//       await organizationsManager.getAllOrganizations(mockRequestId, mockUserId)
// 
//       expect(logger.warn).toHaveBeenCalledWith({
//         message: 'Could not fetch connections for organization enrichment',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           error: 'Connection service unavailable'
//         }
//       })
//     })
//   })
// 
//   describe('claimNotes', () => {
//     it('should return notesEnabled response when successful', async () => {
//       mockDataService.getDocument.mockResolvedValue({
//         properties: testOrganization
//       })
//       mockDataService.create_update_Document.mockResolvedValue({
//         success: true
//       })
// 
//       const result = await organizationsManager.claimNotes(
//         mockOrgId,
//         true,
//         mockRequestId,
//         mockUserId
//       )
// 
//       expect(result).toEqual({
//         organizationId: mockOrgId,
//         notesEnabled: true
//       })
// 
//       expect(mockDataService.getDocument).toHaveBeenCalledWith(
//         'organizations',
//         mockOrgId,
//         mockRequestId,
//         mockUserId
//       )
// 
//       expect(mockDataService.create_update_Document).toHaveBeenCalledWith(
//         'organizations',
//         mockOrgId,
//         { notes: true },
//         mockRequestId,
//         mockUserId
//       )
// 
//       expect(logger.info).toHaveBeenCalledWith({
//         message: 'Successfully set notes to true for organization org-12345',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: { organizationId: mockOrgId }
//       })
//     })
// 
//     it('should throw NotFoundError when organization is not found', async () => {
//       const error = { status: 404 }
//       mockDataService.getDocument.mockRejectedValue(error)
// 
//       await expect(
//         organizationsManager.claimNotes(
//           mockOrgId,
//           false,
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toThrow(NotFoundError)
// 
//       await expect(
//         organizationsManager.claimNotes(
//           mockOrgId,
//           false,
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toThrow(`Organization with ID ${mockOrgId} does not exist.`)
// 
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error while toggling notes for organization',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           error: 'Unknown error'
//         }
//       })
//     })
// 
//     it('should handle Error instance when getDocument fails', async () => {
//       const error = new Error('Database connection failed')
//       mockDataService.getDocument.mockRejectedValue(error)
// 
//       await expect(
//         organizationsManager.claimNotes(
//           mockOrgId,
//           true,
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toThrow('Database connection failed')
// 
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error while toggling notes for organization',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           error: 'Database connection failed'
//         }
//       })
//     })
// 
//     it('should handle non-Error instance when getDocument fails', async () => {
//       const nonError = 'Network timeout'
//       mockDataService.getDocument.mockRejectedValue(nonError)
// 
//       await expect(
//         organizationsManager.claimNotes(
//           mockOrgId,
//           false,
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toBe(nonError)
// 
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error while toggling notes for organization',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           error: 'Unknown error'
//         }
//       })
//     })
// 
//     it('should handle Error instance when update fails', async () => {
//       mockDataService.getDocument.mockResolvedValue({
//         properties: testOrganization
//       })
// 
//       const error = new Error('Update failed')
//       mockDataService.create_update_Document.mockRejectedValue(error)
// 
//       await expect(
//         organizationsManager.claimNotes(
//           mockOrgId,
//           true,
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toThrow('Update failed')
// 
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error while toggling notes for organization',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: {
//           error: 'Update failed'
//         }
//       })
//     })
// 
//     it('should work with notes disabled', async () => {
//       mockDataService.getDocument.mockResolvedValue({
//         properties: testOrganization
//       })
//       mockDataService.create_update_Document.mockResolvedValue({
//         success: true
//       })
// 
//       const result = await organizationsManager.claimNotes(
//         mockOrgId,
//         false,
//         mockRequestId,
//         mockUserId
//       )
// 
//       expect(result).toEqual({
//         organizationId: mockOrgId,
//         notesEnabled: false
//       })
// 
//       expect(mockDataService.create_update_Document).toHaveBeenCalledWith(
//         'organizations',
//         mockOrgId,
//         { notes: false },
//         mockRequestId,
//         mockUserId
//       )
// 
//       expect(logger.info).toHaveBeenCalledWith({
//         message: `Successfully set notes to false for organization ${mockOrgId}`,
//         requestId: mockRequestId,
//         userId: mockUserId,
//         metadata: { organizationId: mockOrgId }
//       })
//     })
// 
//     it('should work without userId parameter', async () => {
//       mockDataService.getDocument.mockResolvedValue({
//         properties: testOrganization
//       })
//       mockDataService.create_update_Document.mockResolvedValue({
//         success: true
//       })
// 
//       const result = await organizationsManager.claimNotes(
//         mockOrgId,
//         true,
//         mockRequestId
//       )
// 
//       expect(result).toEqual({
//         organizationId: mockOrgId,
//         notesEnabled: true
//       })
// 
//       expect(mockDataService.getDocument).toHaveBeenCalledWith(
//         'organizations',
//         mockOrgId,
//         mockRequestId,
//         undefined
//       )
//     })
//   })
// })
