// import { UserManagementController } from '../../controllers/UserManagementController'
// import { logger } from '../../lib/logger'
// import { UserManagementManager } from '../../managers/UserManagementManager'
// import type { BulkActionResult } from '../../types/data-service'
// import type { UserDomain } from '../../validators/domains/User'
// 
// jest.mock('../../lib/routes-helper-functions', () => ({
//   validateDocIds: jest.fn(() => ({ doc_ids: ['user1', 'user2'] })),
//   validateUpdateDocuments: jest.fn(() =>
//     Promise.resolve([{ _id: 'user1', body: { user: { active: true } } }])
//   )
// }))
// 
// const {
//   validateDocIds,
//   validateUpdateDocuments
// } = require('../../lib/routes-helper-functions')
// 
// describe('UserManagementController', () => {
//   let controller: UserManagementController
//   const mockRequestId = 'req-123'
//   const mockUserId = 'user-abc'
// 
//   beforeEach(() => {
//     jest.clearAllMocks()
//     controller = new UserManagementController()
//   })
// 
//   describe('getRoles', () => {
//     const sampleRoles: UserDomain.UserRolesGetResponse = [
//       { roleId: 'role_admin', userCount: 1 },
//       { roleId: 'role_viewer', userCount: 0 }
//     ]
// 
//     it('should call manager.getRoleCounts, log info, and return the roles array on success', async () => {
//       const managerSpy = jest
//         .spyOn(UserManagementManager.prototype, 'getRoleCounts')
//         .mockResolvedValue(sampleRoles)
// 
//       const infoSpy = jest.spyOn(logger, 'info').mockImplementation(() => {})
// 
//       const result = await controller.getRoles(mockRequestId, mockUserId)
// 
//       expect(managerSpy).toHaveBeenCalledTimes(1)
//       expect(infoSpy).toHaveBeenCalledWith({
//         message: 'Fetched roles configuration document',
//         requestId: mockRequestId,
//         userId: mockUserId
//       })
//       expect(result).toBe(sampleRoles)
//     })
// 
//     it('should re-throw if manager.getRoleCounts rejects', async () => {
//       const error = new Error('DB unavailable')
//       jest
//         .spyOn(UserManagementManager.prototype, 'getRoleCounts')
//         .mockRejectedValue(error)
// 
//       await expect(
//         controller.getRoles(mockRequestId, mockUserId)
//       ).rejects.toThrow('DB unavailable')
//     })
//   })
// 
//   describe('getUsersByRole', () => {
//     const mockRoleId = 'admin'
//     const mockSort = 'asc' as const
//     const mockPageSize = 10
//     const mockBookmark = 'user123@example.com'
//     const mockCallerUserId = 'caller-xyz'
// 
//     const sampleResponse: UserDomain.UserRolesPostResponse = {
//       users: ['user1', 'user2', 'user3'],
//       bookmark: 'user3@example.com'
//     }
// 
//     it('should call manager.getUsersByRole with correct params and return result on success', async () => {
//       // Arrange
//       const managerSpy = jest
//         .spyOn(UserManagementManager.prototype, 'getUsersByRole')
//         .mockResolvedValue(sampleResponse)
// 
//       const infoSpy = jest.spyOn(logger, 'info').mockImplementation(() => {})
// 
//       // Act
//       const result = await controller.getUsersByRole(
//         mockRequestId,
//         mockCallerUserId,
//         mockRoleId,
//         mockSort,
//         mockPageSize,
//         mockBookmark
//       )
// 
//       // Assert
//       expect(managerSpy).toHaveBeenCalledWith(
//         mockRoleId,
//         mockSort,
//         mockPageSize,
//         mockBookmark
//       )
// 
//       expect(infoSpy).toHaveBeenCalledWith({
//         message: 'Fetched user IDs for role',
//         requestId: mockRequestId,
//         userId: mockCallerUserId
//       })
// 
//       expect(result).toBe(sampleResponse)
//     })
// 
//     it('should work without optional bookmark parameter', async () => {
//       // Arrange
//       const managerSpy = jest
//         .spyOn(UserManagementManager.prototype, 'getUsersByRole')
//         .mockResolvedValue(sampleResponse)
// 
//       // Act
//       const result = await controller.getUsersByRole(
//         mockRequestId,
//         mockCallerUserId,
//         mockRoleId,
//         mockSort,
//         mockPageSize
//         // No bookmark
//       )
// 
//       // Assert
//       expect(managerSpy).toHaveBeenCalledWith(
//         mockRoleId,
//         mockSort,
//         mockPageSize,
//         undefined // No bookmark
//       )
// 
//       expect(result).toBe(sampleResponse)
//     })
// 
//     it('should re-throw when manager rejects', async () => {
//       // Arrange
//       const error = new Error('Database connection failed')
//       jest
//         .spyOn(UserManagementManager.prototype, 'getUsersByRole')
//         .mockRejectedValue(error)
// 
//       // Act & Assert
//       await expect(
//         controller.getUsersByRole(
//           mockRequestId,
//           mockCallerUserId,
//           mockRoleId,
//           mockSort,
//           mockPageSize
//         )
//       ).rejects.toThrow('Database connection failed')
//     })
//   })
// 
//   describe('bulkAction', () => {
//     const mockResult: BulkActionResult = {
//       success: 1,
//       deleted: 1,
//       failed: 0,
//       errors: []
//     }
// 
//     it('should handle delete action successfully', async () => {
//       const managerSpy = jest
//         .spyOn(UserManagementManager.prototype, 'bulkAction')
//         .mockResolvedValue(mockResult)
// 
//       const infoSpy = jest.spyOn(logger, 'info').mockImplementation(() => {})
// 
//       const result = await controller.bulkAction(
//         'delete',
//         {
//           emails: ['user1@example.com', 'user2@example.com']
//         } satisfies UserDomain.UsersBulkDeleteRequest,
//         mockRequestId,
//         mockUserId
//       )
// 
//       expect(validateDocIds).toHaveBeenCalled()
//       expect(managerSpy).toHaveBeenCalledWith(
//         'delete',
//         { doc_ids: ['user1', 'user2'] },
//         mockRequestId,
//         mockUserId
//       )
//       expect(infoSpy).toHaveBeenCalledWith({
//         message: 'Successful bulk delete action',
//         requestId: mockRequestId,
//         userId: mockUserId
//       })
//       expect(result).toEqual(mockResult)
//     })
// 
//     it('should handle update action successfully', async () => {
//       const managerSpy = jest
//         .spyOn(UserManagementManager.prototype, 'bulkAction')
//         .mockResolvedValue(mockResult)
// 
//       const result = await controller.bulkAction(
//         'update',
//         {
//           emails: ['user1@example.com'],
//           properties: { active: true, roles: ['role_admin'] }
//         } satisfies UserDomain.UsersBulkUpdateRequest,
//         mockRequestId,
//         mockUserId
//       )
// 
//       expect(validateUpdateDocuments).toHaveBeenCalled()
//       expect(managerSpy).toHaveBeenCalledWith(
//         'update',
//         [{ _id: 'user1', body: { user: { active: true } } }],
//         mockRequestId,
//         mockUserId
//       )
//       expect(result).toEqual(mockResult)
//     })
// 
//     it('should throw if invalid action provided', async () => {
//       await expect(
//         controller.bulkAction(
//           'invalid_action' as any,
//           [] as any,
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toThrow('Failed bulk invalid_action action')
//     })
// 
//     it('should log and throw if manager.bulkAction fails', async () => {
//       const error = new Error('something broke')
//       jest
//         .spyOn(UserManagementManager.prototype, 'bulkAction')
//         .mockRejectedValue(error)
// 
//       const errorSpy = jest.spyOn(logger, 'error').mockImplementation(() => {})
// 
//       await expect(
//         controller.bulkAction(
//           'update',
//           {
//             emails: ['user1@example.com'],
//             properties: { active: true, roles: ['role_admin'] }
//           } satisfies UserDomain.UsersBulkUpdateRequest,
//           mockRequestId,
//           mockUserId
//         )
//       ).rejects.toThrow('Failed bulk update action')
// 
//       expect(errorSpy).toHaveBeenCalledWith({
//         message: 'Failed bulk update action',
//         requestId: mockRequestId,
//         userId: mockUserId,
//         error: error.message
//       })
//     })
//   })
// })
