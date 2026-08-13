// import type { UserDomain } from '@/library-common-resources/validators/domains/User'
// import { UserController } from '../../controllers/userController'
// import { logger } from '../../lib/logger'
// import type { UserManager } from '../../managers/userManager'
// 
// const mockUserManager = {
//   getUserByEmail: jest.fn(),
//   getUserManagement: jest.fn(),
//   getAllAccounts: jest.fn(),
//   createOrUpdateUser: jest.fn(),
//   deleteUser: jest.fn()
// }
// 
// const userController = new UserController()
// 
// jest.mock('../../lib/logger', () => ({
//   logger: { error: jest.fn(), warn: jest.fn() }
// }))
// 
// // Mock validateEmail function
// jest.mock('../../lib/emailValidation', () => ({
//   validateEmail: jest.fn(() => true)
// }))
// 
// describe('userController', () => {
//   beforeEach(() => {
//     jest.clearAllMocks()
//     userController.setUserManager(mockUserManager as unknown as UserManager)
//   })
// 
//   describe('getUserProfileController', () => {
//     const requestId = 'req-1'
//     const userId = 'user-1'
// 
//     it('returns null if getUserByEmail resolves to null', async () => {
//       mockUserManager.getUserByEmail.mockResolvedValueOnce(null)
// 
//       const result = await userController.getUserProfile({
//         email: 'notfound@example.com',
//         requestId,
//         userId
//       })
// 
//       expect(result).toBeNull()
//       expect(mockUserManager.getUserByEmail).toHaveBeenCalledWith(
//         'notfound@example.com',
//         requestId,
//         userId
//       )
//     })
// 
//     it('returns user data when found', async () => {
//       const mockUser = {
//         email: 'found@example.com',
//         name: 'Found User',
//         active: true,
//         createdAt: '2023-01-01T00:00:00.000Z',
//         authTypes: [],
//         roles: [],
//         groups: []
//       }
//       mockUserManager.getUserByEmail.mockResolvedValue(mockUser)
// 
//       const result = await userController.getUserProfile({
//         email: 'found@example.com',
//         requestId,
//         userId
//       })
// 
//       expect(result).toEqual(mockUser)
//       expect(mockUserManager.getUserByEmail).toHaveBeenCalledWith(
//         'found@example.com',
//         requestId,
//         userId
//       )
//     })
// 
//     it('throws and logs when manager throws', async () => {
//       const error = new Error('DB failure')
//       mockUserManager.getUserByEmail.mockRejectedValueOnce(error)
// 
//       await expect(
//         userController.getUserProfile({
//           email: 'error@example.com',
//           requestId,
//           userId
//         })
//       ).rejects.toThrow('InternalError')
// 
//       expect(logger.error).toHaveBeenCalledWith(
//         expect.objectContaining({
//           message: 'Controller error while processing GET /profile',
//           requestId,
//           userId,
//           metadata: expect.objectContaining({
//             email: 'error@example.com',
//             error: 'DB failure'
//           })
//         })
//       )
//     })
//   })
// 
//   describe('getUserByEmailController', () => {
//     const requestId = 'req-2'
//     const userId = 'user-2'
// 
//     it('returns null if user is not found', async () => {
//       mockUserManager.getUserByEmail.mockResolvedValueOnce(null)
// 
//       const result = await userController.getUserByEmail({
//         email: 'notfound@example.com',
//         requestId,
//         userId
//       })
// 
//       expect(result).toBeNull()
//     })
// 
//     it('returns user if found', async () => {
//       const mockUser = {
//         email: 'found@example.com',
//         name: 'Found User',
//         active: true,
//         createdAt: '2023-01-01T00:00:00.000Z',
//         authTypes: [],
//         roles: [],
//         groups: []
//       }
//       mockUserManager.getUserByEmail.mockResolvedValue(mockUser)
// 
//       const result = await userController.getUserByEmail({
//         email: 'found@example.com',
//         requestId,
//         userId
//       })
// 
//       expect(result).toEqual(mockUser)
//     })
// 
//     it('throws and logs on failure', async () => {
//       const error = new Error('Unexpected DB error')
//       mockUserManager.getUserByEmail.mockRejectedValueOnce(error)
// 
//       await expect(
//         userController.getUserByEmail({
//           email: 'error@example.com',
//           requestId,
//           userId
//         })
//       ).rejects.toThrow('InternalError')
// 
//       expect(logger.error).toHaveBeenCalledWith(
//         expect.objectContaining({
//           message: 'Controller error while processing GET /:email',
//           requestId,
//           userId,
//           metadata: expect.objectContaining({
//             email: 'error@example.com',
//             error: 'Unexpected DB error'
//           })
//         })
//       )
//     })
//   })
// 
//   describe('getAllAccounts', () => {
//     it('returns all user accounts', async () => {
//       const mockAccounts = { accounts: [] }
//       mockUserManager.getAllAccounts.mockResolvedValueOnce(mockAccounts)
// 
//       const result = await userController.getAllAccounts({
//         requestId: 'req-3',
//         userId: 'user-3'
//       })
//       expect(result).toEqual(mockAccounts)
//       expect(mockUserManager.getAllAccounts).toHaveBeenCalledWith(
//         'req-3',
//         'user-3'
//       )
//     })
// 
//     it('throws and logs on failure', async () => {
//       mockUserManager.getAllAccounts.mockRejectedValueOnce(
//         new Error('accounts error')
//       )
// 
//       await expect(
//         userController.getAllAccounts({ requestId: 'req-4', userId: 'user-4' })
//       ).rejects.toThrow('Could not get all users')
// 
//       expect(logger.error).toHaveBeenCalledWith(
//         expect.objectContaining({
//           message: 'Controller error while processing GET /accounts',
//           requestId: 'req-4',
//           userId: 'user-4'
//         })
//       )
//     })
//   })
//   describe('createOrUpdateUser', () => {
//     const validBody: UserDomain.UserCreateRequest = {
//       user: {
//         email: 'new@example.com',
//         name: 'New User',
//         active: true,
//         roles: ['role_admin'],
//         groups: ['staff']
//       }
//     }
// 
//     it('returns success message on success - create', async () => {
//       const mockResponse = {
//         success: true,
//         message: 'User created successfully',
//         createdAt: '2023-01-01T00:00:00.000Z'
//       }
//       mockUserManager.createOrUpdateUser.mockResolvedValueOnce(mockResponse)
// 
//       const result = await userController.createorUpdateUser({
//         email: 'new@example.com',
//         reqBody: validBody,
//         requestId: 'req-5',
//         userId: 'user-5'
//       })
// 
//       expect(result).toEqual(mockResponse)
//       expect(mockUserManager.createOrUpdateUser).toHaveBeenCalledWith(
//         'new@example.com',
//         validBody,
//         'req-5',
//         'user-5'
//       )
//     })
// 
//     it('returns success message on success - update', async () => {
//       const mockResponse = {
//         success: true,
//         message: 'User updated successfully'
//       }
//       mockUserManager.createOrUpdateUser.mockResolvedValueOnce(mockResponse)
// 
//       const result = await userController.createorUpdateUser({
//         email: 'existing@example.com',
//         reqBody: validBody,
//         requestId: 'req-6',
//         userId: 'user-6'
//       })
// 
//       expect(result).toEqual(mockResponse)
//       expect(mockUserManager.createOrUpdateUser).toHaveBeenCalledWith(
//         'existing@example.com',
//         validBody,
//         'req-6',
//         'user-6'
//       )
//     })
// 
//     it('logs and throws error if userManager.createOrUpdateUser fails', async () => {
//       mockUserManager.createOrUpdateUser.mockRejectedValueOnce(
//         new Error('create failed')
//       )
// 
//       await expect(
//         userController.createorUpdateUser({
//           email: 'fail@example.com',
//           reqBody: validBody,
//           requestId: 'req-7',
//           userId: 'user-7'
//         })
//       ).rejects.toThrow('create failed')
// 
//       expect(logger.error).toHaveBeenCalledWith(
//         expect.objectContaining({
//           message: 'Controller error while processing user',
//           requestId: 'req-7',
//           userId: 'user-7',
//           metadata: expect.objectContaining({
//             success: false,
//             error: 'create failed'
//           })
//         })
//       )
//     })
//   })
// 
//   describe('deleteUserByEmail', () => {
//     it('returns success message on success', async () => {
//       mockUserManager.deleteUser.mockResolvedValueOnce({})
// 
//       const result = await userController.deleteUserByEmail({
//         email: 'delete@example.com',
//         requestId: 'req-7',
//         userId: 'user-7'
//       })
// 
//       expect(result).toEqual({
//         success: true,
//         message: 'User deleted successfully'
//       })
//       expect(mockUserManager.deleteUser).toHaveBeenCalledWith(
//         'delete@example.com',
//         'req-7',
//         'user-7'
//       )
//     })
// 
//     it('returns null if user not found', async () => {
//       mockUserManager.deleteUser.mockResolvedValueOnce(null)
// 
//       const result = await userController.deleteUserByEmail({
//         email: 'notfound@example.com',
//         requestId: 'req-8',
//         userId: 'user-8'
//       })
// 
//       expect(result).toBeNull()
//     })
// 
//     it('logs and throws error on failure', async () => {
//       mockUserManager.deleteUser.mockRejectedValueOnce(
//         new Error('delete failed')
//       )
// 
//       await expect(
//         userController.deleteUserByEmail({
//           email: 'fail@example.com',
//           requestId: 'req-8',
//           userId: 'user-8'
//         })
//       ).rejects.toThrow('delete failed')
// 
//       expect(logger.error).toHaveBeenCalledWith(
//         expect.objectContaining({
//           message: 'Controller error while processing user',
//           requestId: 'req-8',
//           userId: 'user-8',
//           metadata: expect.objectContaining({
//             success: false,
//             error: 'delete failed'
//           })
//         })
//       )
//     })
//   })
// 
//   describe('getUserManagement', () => {
//     it('returns user management data on success', async () => {
//       const mockData = { roles: ['admin'], settings: {} }
//       mockUserManager.getUserManagement.mockResolvedValue(mockData)
// 
//       const result = await userController.getUserManagement({
//         params: { userId: '123' }
//       })
// 
//       expect(result).toEqual(mockData)
//       expect(mockUserManager.getUserManagement).toHaveBeenCalledWith({
//         userId: '123'
//       })
//     })
// 
//     it('throws error on failure', async () => {
//       mockUserManager.getUserManagement.mockRejectedValue(
//         new Error('Database error')
//       )
// 
//       await expect(
//         userController.getUserManagement({
//           params: {}
//         })
//       ).rejects.toThrow('InternalError')
//     })
//   })
// })
