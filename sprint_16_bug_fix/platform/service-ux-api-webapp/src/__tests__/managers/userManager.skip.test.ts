// import type { UserDomain } from '@/library-common-resources/validators/domains/User'
// import { validateEmail } from '../../lib/emailValidation'
// import { UserManager } from '../../managers/userManager'
// import type { DataService } from '../../services/DataService'
// import type { UserService } from '../../services/UserService'
// 
// jest.mock('../../lib/emailValidation')
// jest.mock('../../lib/logger')
// 
// const mockDataService = {
//   getDocument: jest.fn(),
//   getDocuments: jest.fn(),
//   create_update_Document: jest.fn()
// } as unknown as DataService
// 
// const mockUserService: jest.Mocked<UserService> = {
//   INDEX_NAME: 'users',
//   ds: mockDataService,
// 
//   find: jest.fn(),
//   getUserPreferences: jest.fn(),
//   updateUserPreferences: jest.fn(),
//   getUserManagement: jest.fn(),
//   create_update: jest.fn(),
//   deleteUser: jest.fn()
// }
// 
// describe('UserManager', () => {
//   let userManager: UserManager
// 
//   beforeEach(() => {
//     jest.clearAllMocks()
//     userManager = new UserManager(mockUserService)
//   })
// 
//   describe('getUserByEmail', () => {
//     it('calls userService.find with valid email', async () => {
//       jest.useFakeTimers()
//       jest.setSystemTime(new Date('2025-05-14T21:45:58.000Z'))
//       ;(validateEmail as jest.Mock).mockReturnValue(true)
//       mockUserService.find.mockResolvedValue({
//         user: {
//           name: 'Test User',
//           email: 'test@example.com',
//           active: true,
//           roles: ['role_admin'],
//           groups: ['group1'],
//           createdAt: '2025-05-14T21:45:58.000Z',
//           lastSignIn: '2025-05-14T21:45:58.000Z',
//           authTypes: ['MAGICLINK']
//         }
//       })
// 
//       const result = await userManager.getUserByEmail(
//         'test@example.com',
//         'req-id',
//         'user-id'
//       )
// 
//       expect(mockUserService.find).toHaveBeenCalledWith(
//         'test@example.com',
//         'req-id',
//         'user-id'
//       )
//       expect(result).toEqual({
//         user: {
//           name: 'Test User',
//           email: 'test@example.com',
//           active: true,
//           roles: ['role_admin'],
//           groups: ['group1'],
//           createdAt: '2025-05-14T21:45:58.000Z',
//           lastSignIn: '2025-05-14T21:45:58.000Z',
//           authTypes: ['MAGICLINK']
//         }
//       })
//       jest.useRealTimers()
//     })
//   })
// 
//   describe('getAllAccounts', () => {
//     it('returns mapped account data from DataService', async () => {
//       const mockDocs = [
//         {
//           user: {
//             email: 'john@example.com',
//             roles: [{ role_id: 'admin', name: 'Admin' }],
//             active: true,
//             authTypes: ['MICROSOFT'],
//             lastSignIn: '2025-05-20T12:00:00.000Z'
//           }
//         }
//       ]
//       ;(userManager as any).ds = {
//         getDocuments: jest.fn().mockResolvedValue({ docs: mockDocs })
//       } as any
// 
//       const result = await userManager.getAllAccounts('req-id', 'user-id')
// 
//       expect((userManager as any).ds.getDocuments).toHaveBeenCalledWith(
//         'users',
//         100,
//         'req-id',
//         'user-id'
//       )
//       expect(result).toEqual({
//         accounts: [
//           {
//             email: 'john@example.com',
//             roles: [{ role_id: 'admin', name: 'Admin' }],
//             active: true,
//             authTypes: ['MICROSOFT'],
//             lastSignIn: '2025-05-20T12:00:00.000Z'
//           }
//         ]
//       })
//     })
// 
//     it('logs and throws on Error instance', async () => {
//       const error = new Error('Data retrieval failed')
//       ;(userManager as any).ds = {
//         getDocuments: jest.fn().mockRejectedValue(error)
//       } as any
// 
//       await expect(
//         userManager.getAllAccounts('req-id', 'user-id')
//       ).rejects.toThrow('Data retrieval failed')
//     })
// 
//     it('logs and throws on non-Error type', async () => {
//       ;(userManager as any).ds = {
//         getDocuments: jest.fn().mockRejectedValue('non-object error')
//       } as any
// 
//       await expect(
//         userManager.getAllAccounts('req-id', 'user-id')
//       ).rejects.toEqual('non-object error')
//     })
//   })
// 
//   describe('getUserPreferences', () => {
//     it('calls userService.getUserPreferences', async () => {
//       mockUserService.getUserPreferences.mockResolvedValue({ theme: 'dark' })
// 
//       const result = await userManager.getUserPreferences('test@example.com')
// 
//       expect(mockUserService.getUserPreferences).toHaveBeenCalledWith(
//         'test@example.com',
//         undefined,
//         undefined
//       )
//       expect(result).toEqual({ theme: 'dark' })
//     })
//   })
// 
//   describe('updateUserPreferences', () => {
//     it('calls userService.updateUserPreferences', async () => {
//       const prefs = { theme: 'light' }
//       mockUserService.updateUserPreferences.mockResolvedValue(true)
// 
//       const result = await userManager.updateUserPreferences(
//         'test@example.com',
//         prefs
//       )
// 
//       expect(mockUserService.updateUserPreferences).toHaveBeenCalledWith(
//         'test@example.com',
//         prefs,
//         undefined,
//         undefined
//       )
//       expect(result).toBe(true)
//     })
//   })
// 
//   describe('getUserManagement', () => {
//     it('calls userService.getUserManagement', async () => {
//       const request = { userId: '123' }
//       mockUserService.getUserManagement.mockResolvedValue({
//         UserManagement: [{ id: 'um-1', name: 'Sample Management Group' }]
//       })
//       const result = await userManager.getUserManagement(request)
// 
//       expect(mockUserService.getUserManagement).toHaveBeenCalledWith(request)
//       expect(result).toEqual({
//         UserManagement: [{ id: 'um-1', name: 'Sample Management Group' }]
//       })
//     })
//   })
// 
//   describe('deleteUser', () => {
//     it('calls userService.deleteUser with correct params', async () => {
//       mockUserService.deleteUser.mockResolvedValue({ success: true })
// 
//       const result = await userManager.deleteUser(
//         'test@example.com',
//         'req-id',
//         'user-id'
//       )
// 
//       expect(mockUserService.deleteUser).toHaveBeenCalledWith(
//         'test@example.com',
//         'req-id',
//         'user-id'
//       )
//       expect(result).toEqual({ success: true })
//     })
//   })
// 
//   describe('createOrUpdateUser', () => {
//     it('creates new user when user does not exist', async () => {
//       const email = 'new@example.com'
// 
//       const reqBody: UserDomain.UserCreateRequest = {
//         user: {
//           email,
//           name: 'New User',
//           active: true,
//           roles: ['role_admin'],
//           groups: ['marketing']
//         }
//       }
// 
//       mockUserService.find.mockResolvedValue(null)
//       mockUserService.create_update.mockResolvedValue({ success: true })
// 
//       const result = await userManager.createOrUpdateUser(
//         email,
//         reqBody,
//         'req123',
//         'user456'
//       )
// 
//       expect(mockUserService.create_update).toHaveBeenCalledWith(
//         {
//           user: {
//             email: email.toLowerCase(),
//             name: 'New User',
//             active: true,
//             roles: ['role_admin'],
//             groups: ['marketing'],
//             createdAt: expect.any(String)
//           }
//         },
//         'req123',
//         'user456'
//       )
// 
//       expect(result).toEqual({
//         success: true,
//         message: 'User created successfully',
//         createdAt: expect.any(String)
//       })
//     })
// 
//     it('updates existing user when user exists', async () => {
//       const email = 'existing@example.com'
//       const existingCreatedAt = '2023-01-01T00:00:00.000Z'
// 
//       const currentUser = {
//         user: {
//           email,
//           name: 'Existing User',
//           active: false,
//           createdAt: existingCreatedAt,
//           lastSignIn: '2023-06-01T00:00:00.000Z',
//           authTypes: ['MAGICLINK'],
//           roles: ['role_viewer'],
//           groups: ['finance']
//         }
//       } satisfies UserDomain.UserGetResponse
// 
//       const reqBody: UserDomain.UserCreateRequest = {
//         user: {
//           email,
//           name: 'Updated User',
//           active: true,
//           roles: ['role_admin'],
//           groups: ['marketing']
//         }
//       }
// 
//       mockUserService.find.mockResolvedValue(currentUser)
//       mockUserService.create_update.mockResolvedValue({ success: true })
// 
//       const result = await userManager.createOrUpdateUser(email, reqBody)
// 
//       expect(mockUserService.create_update).toHaveBeenCalledWith(
//         {
//           user: {
//             email: email.toLowerCase(),
//             name: 'Updated User',
//             active: true,
//             roles: ['role_admin'],
//             groups: ['marketing'],
//             createdAt: existingCreatedAt
//           }
//         },
//         undefined,
//         undefined
//       )
// 
//       expect(result).toEqual({
//         success: true,
//         message: 'User updated successfully'
//       })
//     })
// 
//     it('uses fallback values when reqBody fields are missing or empty', async () => {
//       const email = 'fallback@example.com'
//       const existingCreatedAt = '2023-01-01T00:00:00.000Z'
// 
//       const currentUser = {
//         user: {
//           email,
//           name: 'Fallback Name',
//           active: true,
//           createdAt: existingCreatedAt,
//           lastSignIn: '2023-06-01T00:00:00.000Z',
//           authTypes: ['MAGICLINK'],
//           roles: ['role_viewer'],
//           groups: ['finance']
//         }
//       } satisfies UserDomain.UserGetResponse
// 
//       const reqBody: UserDomain.UserCreateRequest = {
//         user: {
//           email,
//           // Missing name and groups - should use currentUser values
//           // Empty roles array will be used as provided (not falsy)
//           active: true,
//           roles: [] // Empty array is provided, so it will be used
//         }
//       }
// 
//       mockUserService.find.mockResolvedValue(currentUser)
//       mockUserService.create_update.mockResolvedValue({ success: true })
// 
//       const result = await userManager.createOrUpdateUser(email, reqBody)
// 
//       expect(mockUserService.create_update).toHaveBeenCalledWith(
//         {
//           user: {
//             email: email.toLowerCase(),
//             name: 'Fallback Name', // from currentUser (missing in reqBody)
//             active: true, // from reqBody
//             roles: [], // from reqBody (empty array provided)
//             groups: ['finance'], // from currentUser (missing in reqBody)
//             createdAt: existingCreatedAt
//           }
//         },
//         undefined,
//         undefined
//       )
// 
//       expect(result).toEqual({
//         success: true,
//         message: 'User updated successfully'
//       })
//     })
// 
//     it('uses default values when no currentUser exists and reqBody fields are missing', async () => {
//       const email = 'defaultuser@example.com'
// 
//       const reqBody: UserDomain.UserCreateRequest = {
//         user: {
//           email,
//           // Missing name, roles, groups - should use defaults
//           active: false,
//           roles: [] // Will use default empty array
//         }
//       }
// 
//       mockUserService.find.mockResolvedValue(null)
//       mockUserService.create_update.mockResolvedValue({ success: true })
// 
//       const result = await userManager.createOrUpdateUser(email, reqBody)
// 
//       expect(mockUserService.create_update).toHaveBeenCalledWith(
//         {
//           user: {
//             email: email.toLowerCase(),
//             name: 'defaultuser', // from email split
//             active: false,
//             roles: [], // default empty array
//             groups: [], // default empty array
//             createdAt: expect.any(String)
//           }
//         },
//         undefined,
//         undefined
//       )
// 
//       expect(result).toEqual({
//         success: true,
//         message: 'User created successfully',
//         createdAt: expect.any(String)
//       })
//     })
//   })
// })
