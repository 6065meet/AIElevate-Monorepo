// import type { EHRVendorDomain } from '@/library-common-resources/validators/domains/EHRVendor'
// import type { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
// import { OrganizationsController } from '../../controllers/OrganizationsController'
// import { logger } from '../../lib/logger'
// import * as helperFunctions from '../../lib/routes-helper-functions'
// 
// jest.mock('../../lib/logger', () => ({
//   logger: {
//     error: jest.fn()
//   }
// }))
// 
// // Mock helper functions
// jest.mock('../../lib/routes-helper-functions', () => {
//   const original = jest.requireActual('../../lib/routes-helper-functions')
//   return {
//     ...original,
//     validateCreateOrganization: jest.fn(data => Promise.resolve(data)), // By default, return the input data
//     validateOrganizationUpdate: jest.fn(data => data)
//   }
// })
// 
// describe('OrganizationsController', () => {
//   const mockGetDetails = jest.fn()
//   const mockGetEHRVendors = jest.fn()
//   const mockDelete = jest.fn()
//   const mockGetAll = jest.fn()
//   const mockTestConnection = jest.fn()
//   const mockCreateOrganization = jest.fn()
//   const mockCheckOrganizationsStatus = jest.fn()
//   const mockValidateCreateOrganization =
//     helperFunctions.validateCreateOrganization as jest.Mock
// 
//   const mockOrgManager = {
//     getOrganizationDetails: mockGetDetails,
//     getEHRVendors: mockGetEHRVendors,
//     deleteOrganization: mockDelete,
//     getAllOrganizations: mockGetAll,
//     testConnection: mockTestConnection,
//     createOrganization: mockCreateOrganization,
//     checkOrganizationsStatus: mockCheckOrganizationsStatus
//   }
// 
//   beforeEach(() => {
//     jest.clearAllMocks()
//   })
// 
//   describe('constructor', () => {
//     it('should create instance with default OrganizationsManager', () => {
//       const controller = new OrganizationsController()
//       expect(controller).toBeInstanceOf(OrganizationsController)
//     })
// 
//     it('should create instance with custom OrganizationsManager', () => {
//       const customOrgManager = mockOrgManager as any
//       const controller = new OrganizationsController(customOrgManager)
//       expect(controller).toBeInstanceOf(OrganizationsController)
//     })
//   })
// 
//   describe('getOrganizationDetails', () => {
//     it('should return organization details when successful', async () => {
//       const mockOrg: OrganizationDomain.Organization = {
//         id: '1',
//         name: 'Test Org',
//         description: 'A test organization',
//         status: 'healthy',
//         ehr_vendor_id: 'vendor_1',
//         connection_id: 'conn_1',
//         administrators: ['admin@test.com'],
//         updated_at: '2024-06-10T10:15:30Z',
//         created_at: '2024-06-10T10:15:30Z'
//       }
// 
//       mockGetDetails.mockResolvedValueOnce(mockOrg)
// 
//       const controller = new OrganizationsController(mockOrgManager as any)
//       const result = await controller.getOrganizationDetails(
//         '1',
//         'req-123',
//         'user-456'
//       )
// 
//       expect(mockGetDetails).toHaveBeenCalledWith('1', 'req-123', 'user-456')
//       expect(result).toEqual(mockOrg)
//     })
// 
//     it('should log and rethrow error when manager throws', async () => {
//       const error = new Error('Something went wrong')
//       mockGetDetails.mockRejectedValueOnce(error)
// 
//       const controller = new OrganizationsController(mockOrgManager as any)
// 
//       await expect(
//         controller.getOrganizationDetails('1', 'req-789', 'user-999')
//       ).rejects.toThrow(error)
// 
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error getting organization details',
//         requestId: 'req-789',
//         userId: 'user-999',
//         error: 'Something went wrong'
//       })
//     })
// 
//     it('should handle non-Error throwables and log stringified error', async () => {
//       const nonError = 'Some string error'
//       mockGetDetails.mockRejectedValueOnce(nonError)
// 
//       const controller = new OrganizationsController(mockOrgManager as any)
// 
//       await expect(
//         controller.getOrganizationDetails('1', 'req-123', 'user-456')
//       ).rejects.toEqual(nonError)
// 
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error getting organization details',
//         requestId: 'req-123',
//         userId: 'user-456',
//         error: nonError
//       })
//     })
//   })
// 
//   describe('getAllOrganizations', () => {
//     it('should return organization list on success', async () => {
//       const organizations = [
//         { id: '1', name: 'One' },
//         { id: '2', name: 'Two' }
//       ]
//       mockGetAll.mockResolvedValueOnce(organizations)
// 
//       const controller = new OrganizationsController(mockOrgManager as any)
//       const result = await controller.getAllOrganizations('req-all', 'user-all')
// 
//       expect(mockGetAll).toHaveBeenCalledWith('req-all', 'user-all')
//       expect(result).toEqual(organizations)
//     })
// 
//     it('should log and rethrow standard Error on failure', async () => {
//       const error = new Error('failure')
//       mockGetAll.mockRejectedValueOnce(error)
// 
//       const controller = new OrganizationsController(mockOrgManager as any)
// 
//       await expect(
//         controller.getAllOrganizations('req-fail', 'user-fail')
//       ).rejects.toThrow(error)
// 
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error getting all organizations',
//         requestId: 'req-fail',
//         userId: 'user-fail',
//         error: 'failure'
//       })
//     })
// 
//     it('should log and rethrow non-Error on failure', async () => {
//       const err = 'weird string error'
//       mockGetAll.mockRejectedValueOnce(err)
// 
//       const controller = new OrganizationsController(mockOrgManager as any)
// 
//       await expect(
//         controller.getAllOrganizations('req-weird', 'user-weird')
//       ).rejects.toEqual(err)
// 
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error getting all organizations',
//         requestId: 'req-weird',
//         userId: 'user-weird',
//         error: err
//       })
//     })
//   })
// 
//   describe('getEHRVendors', () => {
//     const mockEHRVendors: EHRVendorDomain.EHRVendor[] = [
//       { id: '1', name: 'Epic' },
//       { id: '2', name: 'Cerner' },
//       { id: '3', name: 'Allscripts' }
//     ]
// 
//     it('should return EHR vendors when successful', async () => {
//       mockGetEHRVendors.mockResolvedValueOnce(mockEHRVendors)
// 
//       const controller = new OrganizationsController(mockOrgManager as any)
//       const result = await controller.getEHRVendors('req-123', 'user-456')
// 
//       expect(mockGetEHRVendors).toHaveBeenCalledWith('req-123', 'user-456')
//       expect(result).toEqual(mockEHRVendors)
//     })
// 
//     it('should return EHR vendors when successful without userId', async () => {
//       mockGetEHRVendors.mockResolvedValueOnce(mockEHRVendors)
// 
//       const controller = new OrganizationsController(mockOrgManager as any)
//       const result = await controller.getEHRVendors('req-789')
// 
//       expect(mockGetEHRVendors).toHaveBeenCalledWith('req-789', undefined)
//       expect(result).toEqual(mockEHRVendors)
//     })
// 
//     it('should log and rethrow Error when manager throws', async () => {
//       const error = new Error('Database connection failed')
//       mockGetEHRVendors.mockRejectedValueOnce(error)
// 
//       const controller = new OrganizationsController(mockOrgManager as any)
// 
//       await expect(
//         controller.getEHRVendors('req-error', 'user-error')
//       ).rejects.toThrow(error)
// 
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error getting EHR vendors',
//         requestId: 'req-error',
//         userId: 'user-error',
//         error: 'Database connection failed'
//       })
//     })
// 
//     it('should handle non-Error throwables and log stringified error', async () => {
//       const nonError = 'Service unavailable'
//       mockGetEHRVendors.mockRejectedValueOnce(nonError)
// 
//       const controller = new OrganizationsController(mockOrgManager as any)
// 
//       await expect(
//         controller.getEHRVendors('req-string', 'user-string')
//       ).rejects.toEqual(nonError)
// 
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error getting EHR vendors',
//         requestId: 'req-string',
//         userId: 'user-string',
//         error: 'Service unavailable'
//       })
//     })
// 
//     it('should handle complex non-Error objects and stringify them', async () => {
//       const complexError = {
//         code: 500,
//         message: 'Internal server error',
//         details: { reason: 'timeout' }
//       }
//       mockGetEHRVendors.mockRejectedValueOnce(complexError)
// 
//       const controller = new OrganizationsController(mockOrgManager as any)
// 
//       await expect(
//         controller.getEHRVendors('req-object', 'user-object')
//       ).rejects.toEqual(complexError)
// 
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error getting EHR vendors',
//         requestId: 'req-object',
//         userId: 'user-object',
//         error: '[object Object]'
//       })
//     })
// 
//     it('should log with undefined userId when not provided and error occurs', async () => {
//       const error = new Error('Network timeout')
//       mockGetEHRVendors.mockRejectedValueOnce(error)
// 
//       const controller = new OrganizationsController(mockOrgManager as any)
// 
//       await expect(controller.getEHRVendors('req-no-user')).rejects.toThrow(
//         error
//       )
// 
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error getting EHR vendors',
//         requestId: 'req-no-user',
//         userId: undefined,
//         error: 'Network timeout'
//       })
//     })
//   })
// 
//   describe('deleteOrganization', () => {
//     it('should return success when deletion is successful', async () => {
//       const result = {
//         success: true,
//         message: 'Organization 1 deleted successfully'
//       }
// 
//       mockDelete.mockResolvedValueOnce(result)
// 
//       const controller = new OrganizationsController(mockOrgManager as any)
//       const response = await controller.deleteOrganization(
//         '1',
//         'req-456',
//         'user-321'
//       )
// 
//       expect(mockDelete).toHaveBeenCalledWith('1', 'req-456', 'user-321')
//       expect(response).toEqual(result)
//     })
// 
//     it('should log and rethrow standard Error on failure', async () => {
//       const error = new Error('Delete failed')
//       mockDelete.mockRejectedValueOnce(error)
// 
//       const controller = new OrganizationsController(mockOrgManager as any)
// 
//       await expect(
//         controller.deleteOrganization('2', 'req-999', 'user-000')
//       ).rejects.toThrow(error)
// 
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error deleting organization',
//         requestId: 'req-999',
//         userId: 'user-000',
//         error: 'Delete failed'
//       })
//     })
// 
//     it('should log and rethrow non-Error values', async () => {
//       const nonError = 'delete failed as string'
//       mockDelete.mockRejectedValueOnce(nonError)
// 
//       const controller = new OrganizationsController(mockOrgManager as any)
// 
//       await expect(
//         controller.deleteOrganization('3', 'req-000', 'user-xyz')
//       ).rejects.toEqual(nonError)
// 
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error deleting organization',
//         requestId: 'req-000',
//         userId: 'user-xyz',
//         error: nonError
//       })
//     })
//   })
// 
//   describe('updateOrganization', () => {
//     const mockUpdate = jest.fn()
//     const mockValidateUpdate =
//       helperFunctions.validateOrganizationUpdate as jest.Mock
// 
//     const mockOrgManager = {
//       updateOrganization: mockUpdate
//     }
// 
//     // Helper function to create valid organization update data
//     const createValidOrgData = (overrides = {}) => ({
//       name: 'Test Organization',
//       ehr_vendor_id: 'vendor-123',
//       administrators: ['admin@test.com'],
//       connection_id: 'conn-123',
//       frequency: 'daily' as const,
//       time: '02:00:00',
//       ...overrides
//     })
// 
//     beforeEach(() => {
//       jest.clearAllMocks()
//       mockValidateUpdate.mockImplementation((orgId, data) => data)
//     })
// 
//     it('should update organization successfully', async () => {
//       const orgId = 'org-123'
//       const requestId = 'req-456'
//       const userId = 'user-789'
//       const orgData = createValidOrgData({ name: 'Updated Org' })
//       const expectedResult = { success: true }
// 
//       mockUpdate.mockResolvedValueOnce(expectedResult)
// 
//       const controller = new OrganizationsController(mockOrgManager as any)
//       const result = await controller.updateOrganization(
//         orgId,
//         orgData,
//         requestId,
//         userId
//       )
// 
//       expect(mockValidateUpdate).toHaveBeenCalledWith(orgId, orgData)
//       expect(mockUpdate).toHaveBeenCalledWith(orgId, orgData, requestId, userId)
//       expect(result).toEqual(expectedResult)
//     })
// 
//     it('should work without userId', async () => {
//       const orgId = 'org-abc'
//       const requestId = 'req-xyz'
//       const orgData = createValidOrgData({ name: 'New Org' })
//       const expectedResult = { success: true }
// 
//       mockUpdate.mockResolvedValueOnce(expectedResult)
// 
//       const controller = new OrganizationsController(mockOrgManager as any)
//       const result = await controller.updateOrganization(
//         orgId,
//         orgData,
//         requestId
//       )
// 
//       expect(mockValidateUpdate).toHaveBeenCalledWith(orgId, orgData)
//       expect(mockUpdate).toHaveBeenCalledWith(
//         orgId,
//         orgData,
//         requestId,
//         undefined
//       )
//       expect(result).toEqual(expectedResult)
//     })
//   })
// 
//   describe('createOrganization', () => {
//     const organizationData: OrganizationDomain.OrganizationCreateRequest = {
//       name: 'Test Hospital',
//       description: 'A test healthcare organization',
//       connection: {
//         name: 'Test Connection',
//         type: 'sql',
//         frequency: 'daily',
//         time: '02:00:00',
//         config: {
//           host: 'db.test.com',
//           port: 5432,
//           user: 'testuser',
//           password: 'testpass',
//           database: 'testdb'
//         }
//       },
//       ehr_vendor_id: '1',
//       administrators: ['admin-001', 'admin-002']
//     }
// 
//     it('should create organization successfully and return Organization object', async () => {
//       const createdOrganization = {
//         id: 'org-123',
//         name: 'Test Hospital',
//         description: 'A test healthcare organization',
//         connection_id: 'conn-456',
//         ehr_vendor_id: '1',
//         administrators: ['admin-001', 'admin-002'],
//         status: 'healthy',
//         created_at: '2024-01-01T00:00:00Z',
//         updated_at: '2024-01-01T00:00:00Z'
//       } satisfies OrganizationDomain.OrganizationCreateResponse
// 
//       mockValidateCreateOrganization.mockResolvedValueOnce(organizationData)
//       mockCreateOrganization.mockResolvedValueOnce(createdOrganization)
// 
//       const controller = new OrganizationsController(mockOrgManager as any)
//       const result = await controller.createOrganization(
//         organizationData,
//         'req-123',
//         'user-456'
//       )
// 
//       expect(mockValidateCreateOrganization).toHaveBeenCalledWith(
//         organizationData
//       )
//       expect(mockCreateOrganization).toHaveBeenCalledWith(
//         organizationData,
//         'req-123',
//         'user-456'
//       )
//       expect(result).toEqual(createdOrganization)
//     })
// 
//     it('should create organization successfully without userId', async () => {
//       const createdOrganization = {
//         id: 'org-456',
//         name: 'Test Hospital',
//         description: 'A test healthcare organization',
//         connection_id: 'conn-789',
//         ehr_vendor_id: '1',
//         administrators: ['admin-001', 'admin-002'],
//         status: 'healthy',
//         created_at: '2024-01-01T00:00:00Z',
//         updated_at: '2024-01-01T00:00:00Z'
//       } satisfies OrganizationDomain.OrganizationCreateResponse
// 
//       mockValidateCreateOrganization.mockResolvedValueOnce(organizationData)
//       mockCreateOrganization.mockResolvedValueOnce(createdOrganization)
// 
//       const controller = new OrganizationsController(mockOrgManager as any)
//       const result = await controller.createOrganization(
//         organizationData,
//         'req-456'
//       )
// 
//       expect(mockValidateCreateOrganization).toHaveBeenCalledWith(
//         organizationData
//       )
//       expect(mockCreateOrganization).toHaveBeenCalledWith(
//         organizationData,
//         'req-456',
//         undefined
//       )
//       expect(result).toEqual(createdOrganization)
//     })
// 
//     it('should handle validation failure and throw error', async () => {
//       const validationError = new Error(
//         'An organization with the name Test Hospital already exists.'
//       )
//       mockValidateCreateOrganization.mockRejectedValueOnce(validationError)
// 
//       const controller = new OrganizationsController(mockOrgManager as any)
// 
//       await expect(
//         controller.createOrganization(
//           organizationData,
//           'req-validation-error',
//           'user-validation-error'
//         )
//       ).rejects.toThrow(
//         'An organization with the name Test Hospital already exists.'
//       )
// 
//       expect(mockValidateCreateOrganization).toHaveBeenCalledWith(
//         organizationData
//       )
//       expect(mockCreateOrganization).not.toHaveBeenCalled()
// 
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error creating organization',
//         requestId: 'req-validation-error',
//         userId: 'user-validation-error',
//         error: 'An organization with the name Test Hospital already exists.'
//       })
//     })
// 
//     it('should return Organization object when EHR vendor is valid', async () => {
//       const createdOrganization = {
//         id: 'org-123',
//         name: 'Test Hospital',
//         description: 'A test healthcare organization',
//         connection_id: 'conn-456',
//         ehr_vendor_id: '1',
//         administrators: ['admin-001', 'admin-002'],
//         status: 'healthy',
//         created_at: '2024-01-01T00:00:00Z',
//         updated_at: '2024-01-01T00:00:00Z'
//       } satisfies OrganizationDomain.OrganizationCreateResponse
// 
//       mockValidateCreateOrganization.mockResolvedValueOnce(organizationData)
//       mockCreateOrganization.mockResolvedValueOnce(createdOrganization)
// 
//       const controller = new OrganizationsController(mockOrgManager as any)
//       const result = await controller.createOrganization(
//         organizationData,
//         'req-error',
//         'user-error'
//       )
// 
//       expect(mockValidateCreateOrganization).toHaveBeenCalledWith(
//         organizationData
//       )
//       expect(mockCreateOrganization).toHaveBeenCalledWith(
//         organizationData,
//         'req-error',
//         'user-error'
//       )
//       expect(result).toEqual(createdOrganization)
//     })
// 
//     it('should return Organization object when connection creation succeeds', async () => {
//       const createdOrganization = {
//         id: 'org-123',
//         name: 'Test Hospital',
//         description: 'A test healthcare organization',
//         connection_id: 'conn-456',
//         ehr_vendor_id: '1',
//         administrators: ['admin-001', 'admin-002'],
//         status: 'healthy',
//         created_at: '2024-01-01T00:00:00Z',
//         updated_at: '2024-01-01T00:00:00Z'
//       } satisfies OrganizationDomain.OrganizationCreateResponse
// 
//       mockValidateCreateOrganization.mockResolvedValueOnce(organizationData)
//       mockCreateOrganization.mockResolvedValueOnce(createdOrganization)
// 
//       const controller = new OrganizationsController(mockOrgManager as any)
//       const result = await controller.createOrganization(
//         organizationData,
//         'req-conn-fail',
//         'user-conn-fail'
//       )
// 
//       expect(mockValidateCreateOrganization).toHaveBeenCalledWith(
//         organizationData
//       )
//       expect(result).toEqual(createdOrganization)
//     })
// 
//     it('should handle manager throwing Error and rethrow it', async () => {
//       const error = new Error('Database connection failed')
//       mockValidateCreateOrganization.mockResolvedValueOnce(organizationData)
//       mockCreateOrganization.mockRejectedValueOnce(error)
// 
//       const controller = new OrganizationsController(mockOrgManager as any)
// 
//       await expect(
//         controller.createOrganization(
//           organizationData,
//           'req-db-error',
//           'user-db-error'
//         )
//       ).rejects.toThrow('Database connection failed')
// 
//       expect(mockValidateCreateOrganization).toHaveBeenCalledWith(
//         organizationData
//       )
// 
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error creating organization',
//         requestId: 'req-db-error',
//         userId: 'user-db-error',
//         error: 'Database connection failed'
//       })
//     })
// 
//     it('should handle manager throwing non-Error and rethrow it', async () => {
//       const nonError = 'String error'
//       mockValidateCreateOrganization.mockResolvedValueOnce(organizationData)
//       mockCreateOrganization.mockRejectedValueOnce(nonError)
// 
//       const controller = new OrganizationsController(mockOrgManager as any)
// 
//       await expect(
//         controller.createOrganization(
//           organizationData,
//           'req-string-error',
//           'user-string-error'
//         )
//       ).rejects.toBe('String error')
// 
//       expect(mockValidateCreateOrganization).toHaveBeenCalledWith(
//         organizationData
//       )
// 
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error creating organization',
//         requestId: 'req-string-error',
//         userId: 'user-string-error',
//         error: 'String error'
//       })
//     })
// 
//     it('should handle manager throwing complex object and rethrow it', async () => {
//       const complexError = {
//         code: 500,
//         message: 'Internal server error',
//         details: { reason: 'timeout' }
//       }
//       mockValidateCreateOrganization.mockResolvedValueOnce(organizationData)
//       mockCreateOrganization.mockRejectedValueOnce(complexError)
// 
//       const controller = new OrganizationsController(mockOrgManager as any)
// 
//       await expect(
//         controller.createOrganization(
//           organizationData,
//           'req-complex-error',
//           'user-complex-error'
//         )
//       ).rejects.toBe(complexError)
// 
//       expect(mockValidateCreateOrganization).toHaveBeenCalledWith(
//         organizationData
//       )
// 
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error creating organization',
//         requestId: 'req-complex-error',
//         userId: 'user-complex-error',
//         error: '[object Object]'
//       })
//     })
// 
//     it('should handle minimal organization data', async () => {
//       const minimalData: OrganizationDomain.OrganizationCreateRequest = {
//         name: 'Minimal Hospital',
//         description: 'Minimal description',
//         connection: {
//           name: 'Minimal SQL Connection',
//           type: 'sql',
//           frequency: 'daily',
//           time: '03:00',
//           config: {
//             host: 'https://nextgen.example.com',
//             port: 8080,
//             user: 'testuser',
//             password: 'testpass',
//             database: 'testdb'
//           }
//         },
//         ehr_vendor_id: '2',
//         administrators: ['admin@minimal.com']
//       }
// 
//       const createdOrganization = {
//         id: 'org-minimal',
//         name: 'Minimal Hospital',
//         description: 'Minimal description',
//         connection_id: 'conn-minimal',
//         ehr_vendor_id: '2',
//         administrators: ['admin@minimal.com'],
//         status: 'healthy',
//         created_at: '2024-01-01T00:00:00Z',
//         updated_at: '2024-01-01T00:00:00Z'
//       } satisfies OrganizationDomain.OrganizationCreateResponse
// 
//       mockValidateCreateOrganization.mockResolvedValueOnce(minimalData)
//       mockCreateOrganization.mockResolvedValueOnce(createdOrganization)
// 
//       const controller = new OrganizationsController(mockOrgManager as any)
//       const result = await controller.createOrganization(
//         minimalData,
//         'req-minimal',
//         'user-minimal'
//       )
// 
//       expect(mockValidateCreateOrganization).toHaveBeenCalledWith(minimalData)
//       expect(mockCreateOrganization).toHaveBeenCalledWith(
//         minimalData,
//         'req-minimal',
//         'user-minimal'
//       )
//       expect(result).toEqual(createdOrganization)
//     })
// 
//     it('should handle undefined userId and error condition', async () => {
//       const error = new Error('Network timeout')
//       mockValidateCreateOrganization.mockResolvedValueOnce(organizationData)
//       mockCreateOrganization.mockRejectedValueOnce(error)
// 
//       const controller = new OrganizationsController(mockOrgManager as any)
// 
//       await expect(
//         controller.createOrganization(organizationData, 'req-no-user')
//       ).rejects.toThrow('Network timeout')
// 
//       expect(mockValidateCreateOrganization).toHaveBeenCalledWith(
//         organizationData
//       )
// 
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error creating organization',
//         requestId: 'req-no-user',
//         userId: undefined,
//         error: 'Network timeout'
//       })
//     })
// 
//     it('should handle NextGen connection data', async () => {
//       const nextGenData: OrganizationDomain.OrganizationCreateRequest = {
//         name: 'NextGen Hospital',
//         description: 'A NextGen healthcare organization',
//         connection: {
//           name: 'NextGen SQL Connection',
//           type: 'sql',
//           frequency: 'daily',
//           time: '04:00:00',
//           config: {
//             host: 'https://nextgen.example.com',
//             port: 8080,
//             user: 'nextgen-user',
//             password: 'nextgen-pass',
//             database: 'nextgen_db'
//           }
//         },
//         ehr_vendor_id: '2',
//         administrators: ['admin@nextgen.com']
//       }
// 
//       const createdOrganization = {
//         id: 'org-nextgen',
//         name: 'NextGen Hospital',
//         description: 'A NextGen healthcare organization',
//         connection_id: 'conn-nextgen',
//         ehr_vendor_id: '2',
//         administrators: ['admin@nextgen.com'],
//         status: 'healthy',
//         created_at: '2024-01-01T00:00:00Z',
//         updated_at: '2024-01-01T00:00:00Z'
//       } satisfies OrganizationDomain.OrganizationCreateResponse
// 
//       mockCreateOrganization.mockResolvedValueOnce(createdOrganization)
// 
//       const controller = new OrganizationsController(mockOrgManager as any)
//       const result = await controller.createOrganization(
//         nextGenData,
//         'req-nextgen',
//         'user-nextgen'
//       )
// 
//       expect(mockCreateOrganization).toHaveBeenCalledWith(
//         nextGenData,
//         'req-nextgen',
//         'user-nextgen'
//       )
//       expect(result).toEqual(createdOrganization)
//     })
//   })
// 
//   describe('checkOrganizationsStatus', () => {
//     it('should return status check results when successful', async () => {
//       const mockStatusResult = {
//         hasErrors: true,
//         errorCount: 2,
//         totalOrganizations: 10
//       }
// 
//       mockCheckOrganizationsStatus.mockResolvedValueOnce(mockStatusResult)
// 
//       const controller = new OrganizationsController(mockOrgManager as any)
//       const result = await controller.checkOrganizationsStatus(
//         'req-status',
//         'user-status'
//       )
// 
//       expect(mockCheckOrganizationsStatus).toHaveBeenCalledWith(
//         'req-status',
//         'user-status'
//       )
//       expect(result).toEqual(mockStatusResult)
//     })
// 
//     it('should return status check results with no errors', async () => {
//       const mockStatusResult = {
//         hasErrors: false,
//         errorCount: 0,
//         totalOrganizations: 5
//       }
// 
//       mockCheckOrganizationsStatus.mockResolvedValueOnce(mockStatusResult)
// 
//       const controller = new OrganizationsController(mockOrgManager as any)
//       const result = await controller.checkOrganizationsStatus(
//         'req-no-errors',
//         'user-no-errors'
//       )
// 
//       expect(mockCheckOrganizationsStatus).toHaveBeenCalledWith(
//         'req-no-errors',
//         'user-no-errors'
//       )
//       expect(result).toEqual(mockStatusResult)
//     })
// 
//     it('should handle userId being undefined', async () => {
//       const mockStatusResult = {
//         hasErrors: false,
//         errorCount: 0,
//         totalOrganizations: 3
//       }
// 
//       mockCheckOrganizationsStatus.mockResolvedValueOnce(mockStatusResult)
// 
//       const controller = new OrganizationsController(mockOrgManager as any)
//       const result = await controller.checkOrganizationsStatus('req-no-user')
// 
//       expect(mockCheckOrganizationsStatus).toHaveBeenCalledWith(
//         'req-no-user',
//         undefined
//       )
//       expect(result).toEqual(mockStatusResult)
//     })
// 
//     it('should log and rethrow Error when manager throws', async () => {
//       const error = new Error('Database connection failed')
//       mockCheckOrganizationsStatus.mockRejectedValueOnce(error)
// 
//       const controller = new OrganizationsController(mockOrgManager as any)
// 
//       await expect(
//         controller.checkOrganizationsStatus('req-error', 'user-error')
//       ).rejects.toThrow(error)
// 
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error checking organizations status',
//         requestId: 'req-error',
//         userId: 'user-error',
//         error: 'Database connection failed'
//       })
//     })
// 
//     it('should log and rethrow non-Error when manager throws non-Error', async () => {
//       const nonError = 'Network timeout'
//       mockCheckOrganizationsStatus.mockRejectedValueOnce(nonError)
// 
//       const controller = new OrganizationsController(mockOrgManager as any)
// 
//       await expect(
//         controller.checkOrganizationsStatus('req-non-error', 'user-non-error')
//       ).rejects.toEqual(nonError)
// 
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error checking organizations status',
//         requestId: 'req-non-error',
//         userId: 'user-non-error',
//         error: 'Network timeout'
//       })
//     })
//   })
// 
//   describe('claimNotes', () => {
//     const mockClaimNotes = jest.fn()
//     const mockOrgManager = {
//       claimNotes: mockClaimNotes
//     }
// 
//     const organizationId = 'org-789'
//     const requestId = 'req-claim'
//     const userId = 'user-claim'
//     const enabled = true
// 
//     beforeEach(() => {
//       jest.clearAllMocks()
//     })
// 
//     it('should return notes status when successful', async () => {
//       const result = {
//         organizationId,
//         notesEnabled: enabled
//       }
// 
//       mockClaimNotes.mockResolvedValueOnce(result)
// 
//       const controller = new OrganizationsController(mockOrgManager as any)
//       const response = await controller.claimNotes(
//         organizationId,
//         { enabled },
//         requestId,
//         userId
//       )
// 
//       expect(mockClaimNotes).toHaveBeenCalledWith(
//         organizationId,
//         enabled,
//         requestId,
//         userId
//       )
//       expect(response).toEqual(result)
//     })
// 
//     it('should handle missing userId', async () => {
//       const result = {
//         organizationId,
//         notesEnabled: enabled
//       }
// 
//       mockClaimNotes.mockResolvedValueOnce(result)
// 
//       const controller = new OrganizationsController(mockOrgManager as any)
//       const response = await controller.claimNotes(
//         organizationId,
//         { enabled },
//         requestId
//       )
// 
//       expect(mockClaimNotes).toHaveBeenCalledWith(
//         organizationId,
//         enabled,
//         requestId,
//         undefined
//       )
//       expect(response).toEqual(result)
//     })
// 
//     it('should log and rethrow standard Error', async () => {
//       const error = new Error('DB failure')
//       mockClaimNotes.mockRejectedValueOnce(error)
// 
//       const controller = new OrganizationsController(mockOrgManager as any)
// 
//       await expect(
//         controller.claimNotes(organizationId, { enabled }, requestId, userId)
//       ).rejects.toThrow(error)
// 
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error while toggling notes for organization',
//         requestId,
//         userId,
//         metadata: {
//           organizationId,
//           notesEnabled: enabled,
//           error: 'DB failure'
//         }
//       })
//     })
// 
//     it('should log and rethrow non-Error', async () => {
//       const nonError = 'some unexpected failure'
//       mockClaimNotes.mockRejectedValueOnce(nonError)
// 
//       const controller = new OrganizationsController(mockOrgManager as any)
// 
//       await expect(
//         controller.claimNotes(organizationId, { enabled }, requestId, userId)
//       ).rejects.toEqual(nonError)
// 
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error while toggling notes for organization',
//         requestId,
//         userId,
//         metadata: {
//           organizationId,
//           notesEnabled: enabled,
//           error: 'Unknown error'
//         }
//       })
//     })
//   })
// })
