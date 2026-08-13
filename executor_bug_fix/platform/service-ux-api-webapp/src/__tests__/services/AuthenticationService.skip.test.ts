// import passport from 'passport'
// import type { UserDomain } from '@/library-common-resources/validators/domains/User'
// import { logger } from '../../lib/logger'
// import AuthenticationService from '../../services/AuthenticationService'
// import { UserService } from '../../services/UserService'
// 
// jest.mock('express')
// jest.mock('passport')
// jest.mock('express-session')
// jest.mock('connect-flash')
// jest.mock('../../services/UserService')
// jest.mock('../../lib/logger')
// 
// describe('AuthenticationService', () => {
//   let mockApp: any
//   let authService: AuthenticationService
//   let mockUserService: jest.Mocked<UserService>
// 
//   beforeEach(() => {
//     // Reset the singleton instance between tests
//     // @ts-expect-error - accessing private static property for testing
//     AuthenticationService.instance = undefined
// 
//     // Mock express app
//     mockApp = {
//       use: jest.fn(),
//       listen: jest.fn(),
//       get: jest.fn()
//     }
// 
//     // Mock UserService
//     mockUserService = new UserService() as jest.Mocked<UserService>
//     // Create a more complete mock of UserService.find
//     jest.spyOn(UserService.prototype, 'find').mockImplementation(() => {
//       return Promise.resolve(null)
//     })
// 
//     // Mock environment variable
//     process.env.PORT = '3000'
//   })
// 
//   afterEach(() => {
//     jest.clearAllMocks()
//   })
// 
//   it('should initialize the AuthenticationService as a singleton', () => {
//     // Get the instance
//     const service1 = AuthenticationService.getInstance()
//     const service2 = AuthenticationService.getInstance()
// 
//     // Should be the same instance
//     expect(service1).toBe(service2)
//   })
// 
//   it('should initialize middleware when initialized', () => {
//     const service = AuthenticationService.getInstance()
//     service.initialize(mockApp)
// 
//     // Should apply session middleware
//     expect(mockApp.use).toHaveBeenCalledTimes(4)
//   })
// 
//   it('should register a strategy', () => {
//     const service = AuthenticationService.getInstance()
// 
//     // Create a mock strategy
//     const mockStrategy = {
//       name: 'test-strategy',
//       strategy: {} as any
//     }
// 
//     // Register the strategy
//     service.registerStrategy(mockStrategy)
// 
//     // Check if it's registered
//     expect(service.getStrategy('test-strategy')).toBe(mockStrategy)
// 
//     // Check if it's included in the list of all strategies
//     expect(service.getAllStrategies()).toContain('test-strategy')
//   })
// 
//   it('should not initialize twice', () => {
//     const service = AuthenticationService.getInstance()
// 
//     // Initialize the first time
//     service.initialize(mockApp)
// 
//     // Reset mock to check if it's called again
//     mockApp.use.mockClear()
// 
//     // Try to initialize again
//     service.initialize(mockApp)
// 
//     // Should not apply middleware again
//     expect(mockApp.use).not.toHaveBeenCalled()
// 
//     // isInitialized should return true
//     expect(service.isInitialized()).toBe(true)
//   })
// 
//   describe('passport serialization', () => {
//     it('should serialize user correctly', () => {
//       // Get the service and initialize it
//       const service = AuthenticationService.getInstance()
//       service.initialize(mockApp)
// 
//       // Access the serialize function that was registered with passport
//       const serializeCallback = (passport.serializeUser as jest.Mock).mock
//         .calls[0][0]
// 
//       // Mock user object
//       const mockUser = { email: 'test@example.com', name: 'Test User' }
//       const mockDone = jest.fn()
// 
//       // Call the serialize function
//       serializeCallback(mockUser, mockDone)
// 
//       // Verify the done callback was called correctly
//       expect(mockDone).toHaveBeenCalledWith(null, 'test@example.com')
//       expect(logger.debug).toHaveBeenCalledWith({
//         message: 'Serializing user session',
//         metadata: {
//           user: {
//             email: 'test@example.com',
//             name: 'Test User'
//           }
//         }
//       })
//     })
// 
//     it('should deserialize user successfully', async () => {
//       // Get the service and initialize it
//       const service = AuthenticationService.getInstance()
//       service.initialize(mockApp)
// 
//       // Prepare mock data with proper structure
//       const mockUser = {
//         user: {
//           email: 'test@example.com',
//           name: 'Test User',
//           active: true,
//           roles: [],
//           groups: [],
//           createdAt: new Date().toISOString(),
//           lastSignIn: new Date().toISOString(),
//           authTypes: ['MAGICLINK']
//         }
//       } satisfies UserDomain.UserGetResponse
// 
//       // Replace the mocked implementation with one specific for this test
//       const originalFind = UserService.prototype.find
//       jest
//         .spyOn(UserService.prototype, 'find')
//         .mockImplementation(async () => mockUser)
// 
//       // Access the deserialize function that was registered with passport
//       const deserializeCallback = (passport.deserializeUser as jest.Mock).mock
//         .calls[0][0]
// 
//       // Test the deserialize function
//       const mockDone = jest.fn()
//       await deserializeCallback('test@example.com', mockDone)
// 
//       // Verify done callback was called correctly
//       expect(mockDone).toHaveBeenCalledWith(null, mockUser)
//       expect(logger.debug).toHaveBeenCalledWith({
//         message: 'Deserializing user session',
//         metadata: {
//           email: 'test@example.com'
//         }
//       })
//       expect(logger.debug).toHaveBeenCalledWith({
//         message: 'User found during session deserialization',
//         metadata: {
//           email: 'test@example.com'
//         }
//       })
// 
//       // Restore the original mocked implementation
//       jest.spyOn(UserService.prototype, 'find').mockImplementation(originalFind)
//     })
// 
//     it('should handle user not found during deserialization', async () => {
//       // Get the service and initialize it
//       const service = AuthenticationService.getInstance()
//       service.initialize(mockApp)
// 
//       // Replace the mocked implementation with one specific for this test
//       const originalFind = UserService.prototype.find
//       jest
//         .spyOn(UserService.prototype, 'find')
//         .mockImplementation(async () => null)
// 
//       // Access the deserialize function that was registered with passport
//       const deserializeCallback = (passport.deserializeUser as jest.Mock).mock
//         .calls[0][0]
// 
//       // Test the deserialize function
//       const mockDone = jest.fn()
//       await deserializeCallback('nonexistent@example.com', mockDone)
// 
//       // Verify proper error handling
//       expect(mockDone).toHaveBeenCalledWith(null, null)
//       expect(logger.warn).toHaveBeenCalledWith({
//         message: 'User not found during session deserialization',
//         metadata: {
//           email: 'nonexistent@example.com'
//         }
//       })
// 
//       // Restore the original mocked implementation
//       jest.spyOn(UserService.prototype, 'find').mockImplementation(originalFind)
//     })
// 
//     it('should handle errors during deserialization', async () => {
//       // Get the service and initialize it
//       const service = AuthenticationService.getInstance()
//       service.initialize(mockApp)
// 
//       // Setup error to be thrown
//       const mockError = new Error('Database error')
// 
//       // Mock UserService.find to throw an error
//       jest.spyOn(UserService.prototype, 'find').mockRejectedValueOnce(mockError)
// 
//       // Access the deserialize function that was registered with passport
//       const deserializeCallback = (passport.deserializeUser as jest.Mock).mock
//         .calls[0][0]
// 
//       // Create a mock done callback
//       const mockDone = jest.fn()
// 
//       // Call the deserialize function with the email
//       await deserializeCallback('test@example.com', mockDone)
// 
//       // Verify the mock was called with the error
//       expect(mockDone).toHaveBeenCalledWith(mockError)
// 
//       // Verify that logger.error was called with the right parameters
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error deserializing user',
//         metadata: {
//           error: 'Database error',
//           email: 'test@example.com'
//         }
//       })
//     })
// 
//     it('should handle non-Error objects during deserialization', async () => {
//       // Get the service and initialize it
//       const service = AuthenticationService.getInstance()
//       service.initialize(mockApp)
// 
//       // Setup a non-Error object to be thrown
//       const stringError = 'String error message'
// 
//       // Mock UserService.find to throw a string error
//       jest
//         .spyOn(UserService.prototype, 'find')
//         .mockRejectedValueOnce(stringError)
// 
//       // Access the deserialize function that was registered with passport
//       const deserializeCallback = (passport.deserializeUser as jest.Mock).mock
//         .calls[0][0]
// 
//       // Create a mock done callback
//       const mockDone = jest.fn()
// 
//       // Call the deserialize function with the email
//       await deserializeCallback('test@example.com', mockDone)
// 
//       // Verify the mock was called with the error
//       expect(mockDone).toHaveBeenCalledWith(stringError)
// 
//       // Verify that logger.error was called with the right parameters
//       expect(logger.error).toHaveBeenCalledWith({
//         message: 'Error deserializing user',
//         metadata: {
//           error: 'String error message',
//           email: 'test@example.com'
//         }
//       })
//     })
//   })
// })
