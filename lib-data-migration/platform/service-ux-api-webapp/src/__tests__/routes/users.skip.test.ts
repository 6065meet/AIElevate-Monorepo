// import express from 'express'
// import request from 'supertest'
// import type { UserDomain } from '@/library-common-resources/validators/domains/User'
// import { UserController } from '../../controllers/userController'
// import { logger } from '../../lib/logger'
// import type { UserManager } from '../../managers/userManager'
// import { userRouter } from '../../routes/users'
// import type {
//   AccountsResponse,
//   UserManagement,
//   UserManagementResponse
// } from '../../types/users'
// 
// jest.mock('../../lib/logger')
// 
// jest.mock('../../middlewares/requireAuth', () => ({
//   requireAuth: (req: any, res: any, next: any) => {
//     // Check if the request is authenticated (using the test app's isAuthenticated method)
//     if (typeof req.isAuthenticated === 'function' && !req.isAuthenticated()) {
//       res.status(401).json({ error: 'Unauthorized' })
//       return
//     }
//     // Mock the requireAuth middleware to set userId like the real middleware does
//     req.userId =
//       req.user?.user?.email || (req.headers['x-user-id'] as string) || undefined
//     next()
//   }
// }))
// 
// const mockUserManager = {
//   getUserByEmail: jest.fn(),
//   getUserManagement: jest.fn(),
//   getAllAccounts: jest.fn(),
//   createOrUpdateUser: jest.fn(),
//   deleteUser: jest.fn()
// } as unknown as UserManager
// 
// const userController = new UserController()
// 
// beforeAll(() => {
//   userController.setUserManager(mockUserManager)
// })
// 
// beforeEach(() => {
//   jest.clearAllMocks()
// })
// 
// const headers = {
//   'x-request-id': 'test-req-id',
//   'x-user-id': 'test-user-id'
// }
// 
// const createTestApp = (isAuthenticated = false, userProps?: any) => {
//   const app = express()
//   app.use(express.json())
// 
//   app.use((req, res, next) => {
//     req.isAuthenticated = (): this is typeof req & {
//       user: { properties: typeof userProps }
//     } => isAuthenticated
// 
//     if (isAuthenticated && userProps) {
//       req.user = { user: userProps }
//     }
// 
//     next()
//   })
// 
//   app.use('/user', userRouter)
//   return app
// }
// 
// describe('User Routes', () => {
//   describe('GET /user/profile', () => {
//     it('returns 401 if not authenticated', async () => {
//       const app = createTestApp(false)
//       const res = await request(app).get('/user/profile')
//       expect(res.status).toBe(401)
//       expect(res.body).toEqual({ error: 'Unauthorized' })
//     })
// 
//     it('returns 500 if user profile is incomplete', async () => {
//       const app = createTestApp(true, {})
//       const res = await request(app).get('/user/profile')
//       expect(res.status).toBe(500)
//       expect(res.body).toEqual({ error: 'Incomplete user profile' })
//     })
// 
//     it('returns 200 with profile if authenticated and complete', async () => {
//       const userResponse: UserDomain.UserCreateResponse = {
//         user: {
//           name: 'John Doe',
//           email: 'john@example.com',
//           active: true,
//           roles: ['role_admin'],
//           groups: ['testers'],
//           createdAt: new Date().toISOString(),
//           lastSignIn: new Date().toISOString(),
//           authTypes: ['MAGICLINK']
//         }
//       }
// 
//       mockUserManager.getUserByEmail = jest.fn().mockResolvedValue(userResponse)
// 
//       const app = createTestApp(true, { email: 'john@example.com' })
//       const res = await request(app).get('/user/profile')
// 
//       expect(res.status).toBe(200)
//       expect(res.body).toEqual(userResponse)
//     })
//     it('returns 404 if getUserProfile returns null', async () => {
//       mockUserManager.getUserByEmail = jest.fn().mockResolvedValue(null)
// 
//       userController.getUserProfile = jest.fn().mockResolvedValue(null)
// 
//       const app = createTestApp(true, { email: 'john@example.com' })
//       const res = await request(app).get('/user/profile').set(headers)
// 
//       expect(res.status).toBe(404)
//       expect(res.body).toBeNull()
//     })
// 
//     it('converts email to lowercase when calling getUserProfile', async () => {
//       const userResponse: UserDomain.UserCreateResponse = {
//         user: {
//           name: 'John Doe',
//           email: 'john@example.com',
//           active: true,
//           roles: ['role_admin'],
//           groups: ['testers'],
//           createdAt: new Date().toISOString(),
//           lastSignIn: new Date().toISOString(),
//           authTypes: ['MAGICLINK']
//         }
//       }
// 
//       // Mock the user manager method and spy on it
//       const getUserByEmailSpy = jest.fn().mockResolvedValue(userResponse)
//       mockUserManager.getUserByEmail = getUserByEmailSpy
// 
//       // Test with mixed-case email to ensure toLowerCase() is called
//       const app = createTestApp(true, { email: 'JOHN@EXAMPLE.COM' })
//       const res = await request(app).get('/user/profile').set(headers)
// 
//       expect(res.status).toBe(200)
//       // Verify that the email was converted to lowercase before calling the manager
//       expect(getUserByEmailSpy).toHaveBeenCalledWith(
//         'john@example.com', // Should be lowercase
//         'test-req-id',
//         'JOHN@EXAMPLE.COM' // userId comes from user email, not header
//       )
//     })
//   })
// 
//   describe('GET /user/:email', () => {
//     it('returns 200 if user found', async () => {
//       const userResponse: UserDomain.UserCreateResponse = {
//         user: {
//           name: 'John Doe',
//           email: 'john@example.com',
//           active: true,
//           roles: ['role_admin'],
//           groups: ['testers'],
//           createdAt: new Date().toISOString(),
//           lastSignIn: new Date().toISOString(),
//           authTypes: ['MAGICLINK']
//         }
//       }
// 
//       mockUserManager.getUserByEmail = jest.fn().mockResolvedValue(userResponse)
// 
//       const app = createTestApp(true) // Authenticate to pass requireAuth middleware
//       const res = await request(app).get('/user/john@example.com').set(headers)
// 
//       expect(res.status).toBe(200)
//       expect(res.body).toEqual(userResponse)
//     })
// 
//     it('returns 404 if user not found', async () => {
//       mockUserManager.getUserByEmail = jest.fn().mockResolvedValue(null)
// 
//       const app = createTestApp(true) // Authenticate to pass requireAuth middleware
//       const res = await request(app)
//         .get('/user/missing@example.com')
//         .set(headers)
// 
//       expect(res.status).toBe(404)
//       expect(res.body).toBeNull()
//     })
// 
//     it('returns 400 for invalid email format', async () => {
//       const app = createTestApp(true) // Authenticate to pass requireAuth middleware
//       const res = await request(app).get('/user/bad-email').set(headers)
// 
//       expect(res.status).toBe(400)
//       expect(res.body).toEqual({
//         error: 'Invalid request, a valid email address is a required parameter.'
//       })
//     })
// 
//     it('returns 500 if manager throws', async () => {
//       mockUserManager.getUserByEmail = jest
//         .fn()
//         .mockRejectedValue(new Error('Boom'))
// 
//       const app = createTestApp(true) // Authenticate to pass requireAuth middleware
//       const res = await request(app).get('/user/john@example.com').set(headers)
// 
//       expect(res.status).toBe(500)
//       expect(res.body).toEqual({
//         error: 'Controller error while processing GET /:email'
//       })
// 
//       expect(logger.error).toHaveBeenCalledWith(
//         expect.objectContaining({
//           message: 'Controller error while processing GET /:email'
//         })
//       )
//     })
//   })
// 
//   describe('GET /user/user-management', () => {
//     it('returns 200 with user management data', async () => {
//       const mockUserManagement: UserManagement = {
//         id: '123',
//         name: 'John Doe'
//       }
// 
//       const mockData: UserManagementResponse = {
//         UserManagement: [mockUserManagement]
//       }
// 
//       mockUserManager.getUserManagement = jest.fn().mockResolvedValue(mockData)
// 
//       const app = createTestApp(true) // Authenticate to pass requireAuth middleware
//       const res = await request(app).get('/user/user-management')
// 
//       expect(res.status).toBe(200)
//       expect(res.body).toEqual(mockData)
//     })
// 
//     it('returns 500 on controller error', async () => {
//       mockUserManager.getUserManagement = jest
//         .fn()
//         .mockRejectedValue(new Error('Boom'))
// 
//       const app = createTestApp(true) // Authenticate to pass requireAuth middleware
//       const res = await request(app).get('/user/user-management')
// 
//       expect(res.status).toBe(500)
//       expect(res.body).toEqual({
//         error: 'Failed to fetch user management data'
//       })
//     })
//   })
// 
//   describe('GET /user/accounts', () => {
//     it('returns 200 with account data', async () => {
//       const mockAccounts: AccountsResponse = {
//         accounts: [
//           {
//             email: 'test@example.com',
//             roles: ['role_admin'],
//             active: true,
//             authTypes: ['MAGICLINK'],
//             lastSignIn: new Date().toISOString()
//           }
//         ]
//       }
// 
//       mockUserManager.getAllAccounts = jest.fn().mockResolvedValue(mockAccounts)
// 
//       const app = createTestApp(true, { email: 'test@example.com' })
//       const res = await request(app).get('/user/accounts').set(headers)
// 
//       expect(res.status).toBe(200)
//       expect(res.body).toEqual(mockAccounts)
//     })
// 
//     it('returns 404 if no data returned', async () => {
//       mockUserManager.getAllAccounts = jest.fn().mockResolvedValue(null)
// 
//       const app = createTestApp(true, { email: 'test@example.com' })
//       const res = await request(app).get('/user/accounts').set(headers)
// 
//       expect(res.status).toBe(404)
//       expect(res.body).toBeNull()
//     })
// 
//     it('returns 500 if controller throws', async () => {
//       mockUserManager.getAllAccounts = jest
//         .fn()
//         .mockRejectedValue(new Error('Boom'))
// 
//       const app = createTestApp(true, { email: 'test@example.com' })
//       const res = await request(app).get('/user/accounts').set(headers)
// 
//       expect(res.status).toBe(500)
//       expect(res.body).toEqual({
//         error: 'Controller error while processing GET /accounts'
//       })
//     })
//   })
// 
//   describe('POST /user/:email', () => {
//     it('returns 400 for invalid email', async () => {
//       const userProps = { email: 'john@example.com' }
//       const app = createTestApp(true, userProps)
//       const res = await request(app).post('/user/not-an-email').send({})
// 
//       expect(res.status).toBe(400)
//       expect(res.body).toHaveProperty('error')
//       expect(res.body.error).toBe(
//         'Invalid request, a valid email address is a required parameter.'
//       )
//     })
// 
//     it('returns 400 when body is missing', async () => {
//       const userProps = { email: 'john@example.com' }
//       const app = createTestApp(true, userProps)
//       const res = await request(app)
//         .post('/user/john@example.com')
//         .set(headers)
//         .send()
// 
//       expect(res.status).toBe(400)
//       // Zod validation will catch this
//       expect(res.body).toHaveProperty('error')
//     })
// 
//     it('returns 200 when user has exactly one role', async () => {
//       const userData: UserDomain.UserCreateResponse = {
//         user: {
//           name: 'John',
//           email: 'john@example.com',
//           active: true,
//           roles: ['role_admin'], // Single role - should pass
//           groups: [],
//           createdAt: new Date().toISOString()
//         }
//       }
// 
//       const mockResponse = {
//         success: true,
//         message: 'User created successfully',
//         createdAt: '2025-01-01T00:00:00.000Z'
//       }
// 
//       mockUserManager.createOrUpdateUser = jest
//         .fn()
//         .mockResolvedValue(mockResponse)
// 
//       const userProps = { email: 'john@example.com' }
//       const app = createTestApp(true, userProps)
//       const res = await request(app)
//         .post('/user/john@example.com')
//         .set(headers)
//         .send(userData)
// 
//       expect(res.status).toBe(200)
//       expect(res.body).toEqual(mockResponse)
//     })
// 
//     it('returns 200 on success', async () => {
//       const userData: UserDomain.UserCreateResponse = {
//         user: {
//           name: 'John',
//           email: 'john@example.com',
//           active: true,
//           roles: ['role_admin'],
//           groups: [],
//           createdAt: new Date().toISOString()
//         }
//       }
// 
//       const mockResponse = {
//         success: true,
//         message: 'User updated successfully'
//       }
// 
//       mockUserManager.createOrUpdateUser = jest
//         .fn()
//         .mockResolvedValue(mockResponse)
// 
//       const userProps = { email: 'john@example.com' }
//       const app = createTestApp(true, userProps)
//       const res = await request(app)
//         .post('/user/john@example.com')
//         .set(headers)
//         .send(userData)
// 
//       expect(res.status).toBe(200)
//       expect(res.body).toEqual(mockResponse)
//     })
// 
//     it('returns 500 if controller throws', async () => {
//       mockUserManager.createOrUpdateUser = jest
//         .fn()
//         .mockRejectedValue(new Error('boom'))
// 
//       const userData: UserDomain.UserCreateResponse = {
//         user: {
//           name: 'John',
//           email: 'john@example.com',
//           active: true,
//           roles: ['role_admin'],
//           groups: [],
//           createdAt: new Date().toISOString()
//         }
//       }
// 
//       const userProps = { email: 'john@example.com' }
//       const app = createTestApp(true, userProps)
//       const res = await request(app)
//         .post('/user/john@example.com')
//         .set(headers)
//         .send(userData)
// 
//       expect(res.status).toBe(500)
//       expect(res.body).toEqual({
//         error: 'Error while creating/updating user: boom'
//       })
//     })
// 
//     it('returns 400 when Zod validation fails', async () => {
//       const invalidUserData = {
//         user: {
//           name: 123, // Invalid type - should be string
//           email: 'john@example.com',
//           active: true,
//           roles: ['role_admin']
//         }
//       }
// 
//       const userProps = { email: 'john@example.com' }
//       const app = createTestApp(true, userProps)
//       const res = await request(app)
//         .post('/user/john@example.com')
//         .set(headers)
//         .send(invalidUserData)
// 
//       expect(res.status).toBe(400)
//       expect(res.body).toHaveProperty('error')
//     })
// 
//     it('returns 400 for invalid role enum value', async () => {
//       const userData = {
//         user: {
//           name: 'John',
//           email: 'john@example.com',
//           active: true,
//           roles: ['invalid_role'], // Invalid role - should fail
//           groups: []
//         }
//       }
// 
//       const userProps = { email: 'john@example.com' }
//       const app = createTestApp(true, userProps)
//       const res = await request(app)
//         .post('/user/john@example.com')
//         .set(headers)
//         .send(userData)
// 
//       expect(res.status).toBe(400)
//       // Zod validation error for invalid enum value
//       expect(res.body).toHaveProperty('error')
//     })
//   })
// 
//   describe('DELETE /user/:email', () => {
//     it('returns 400 for invalid email', async () => {
//       const userProps = { email: 'john@example.com' }
//       const app = createTestApp(true, userProps)
//       const res = await request(app).delete('/user/not-an-email')
// 
//       expect(res.status).toBe(400)
//       expect(res.body).toEqual({
//         error:
//           'Error deleting user: not-an-email. Invalid email or missing email parameter.'
//       })
//     })
// 
//     it('returns 200 on success', async () => {
//       mockUserManager.deleteUser = jest
//         .fn()
//         .mockResolvedValue({ success: true })
// 
//       const userProps = { email: 'john@example.com' }
//       const app = createTestApp(true, userProps)
//       const res = await request(app)
//         .delete('/user/john@example.com')
//         .set(headers)
// 
//       expect(res.status).toBe(200)
//       expect(res.body).toEqual({
//         message: 'User deleted successfully',
//         success: true
//       })
//     })
// 
//     it('returns 200 with null if user not found', async () => {
//       mockUserManager.deleteUser = jest.fn().mockResolvedValue(null)
// 
//       const userProps = { email: 'john@example.com' }
//       const app = createTestApp(true, userProps)
//       const res = await request(app)
//         .delete('/user/john@example.com')
//         .set(headers)
//         .send()
// 
//       expect(res.status).toBe(200)
//       expect(res.body).toBeNull()
//     })
// 
//     it('returns 500 on failure', async () => {
//       mockUserManager.deleteUser = jest
//         .fn()
//         .mockRejectedValue(new Error('boom'))
// 
//       const userProps = { email: 'john@example.com' }
//       const app = createTestApp(true, userProps)
//       const res = await request(app)
//         .delete('/user/john@example.com')
//         .set(headers)
// 
//       expect(res.status).toBe(500)
//       expect(res.body).toEqual({
//         error: 'Error deleting user: john@example.com. boom'
//       })
//     })
//   })
// })
