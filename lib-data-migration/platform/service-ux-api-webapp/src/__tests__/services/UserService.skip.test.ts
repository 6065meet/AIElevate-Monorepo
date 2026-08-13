// import type { UserDomain } from '@/library-common-resources/validators/domains/User'
// import { TestUtils } from '@/src/lib/tests/TestUtils'

// describe('UserService', () => {
//   const testEnvironment = TestUtils.createTestEnvironment()

//   let email: string
//   let preferences: { theme: string; sidebarOpen: boolean }
//   let nosuchemail: string
//   let requestId: string
//   let userId: string
//   let expectedUrl: string

//   beforeEach(() => {
//     testEnvironment.mockClear()
//     jest.clearAllMocks()

//     email = 'test@example.com'
//     preferences = { theme: 'dark', sidebarOpen: true }
//     nosuchemail = 'albh@example.com'
//     requestId = 'test-req-id'
//     userId = 'test-user-id'
//     expectedUrl = `${testEnvironment.getEnvironment().appConfig.apiGatewayUrl}/data/api/indices/user_preferences/docs/${encodeURIComponent(email)}`
//   })

//   it('should return user data', async () => {
//     const expectedData = {
//       user: {
//         email: 'email',
//         name: 'user1',
//         active: true,
//         roles: [],
//         groups: []
//       }
//     }

//     const mockData = {
//       properties: {
//         user: {
//           email: 'email',
//           name: 'user1',
//           active: true,
//           roles: [],
//           groups: []
//         }
//       }
//     }

//     testEnvironment.spies.dataService
//       .spyFor('getDocument')
//       .mockResolvedValue(mockData)

//     const result = await testEnvironment.userService.find(
//       email,
//       requestId,
//       userId
//     )

//     expect(result).toEqual(expectedData)
//     expect(
//       testEnvironment.spies.dataService.spyFor('getDocument')
//     ).toHaveBeenCalledWith('users', email)
//   })

//   it('should return null with non-existent email', async () => {
//     const expectedData = null

//     testEnvironment.spies.dataService
//       .spyFor('getDocument')
//       .mockResolvedValue(expectedData)

//     const result = await testEnvironment.userService.find(
//       nosuchemail,
//       requestId,
//       userId
//     )

//     expect(result).toEqual(expectedData)
//     expect(
//       testEnvironment.spies.dataService.spyFor('getDocument')
//     ).toHaveBeenCalledWith('users', nosuchemail)
//   })

//   it('should log a warning and return null when DataService throws a 404 error', async () => {
//     const error = new Error('Request failed with status code 404')

//     testEnvironment.spies.dataService
//       .spyFor('getDocument')
//       .mockRejectedValue(error)

//     const result = await testEnvironment.userService.find(
//       email,
//       requestId,
//       userId
//     )

//     expect(result).toBeNull()
//     expect(testEnvironment.spies.logger.spyFor('warn')).toHaveBeenCalledWith({
//       message: `Unable to retrieve user data given id=${email}`,
//       requestID: requestId,
//       userID: userId,
//       metadata: {
//         id: email,
//         warning: `No such user record id=${email}`
//       }
//     })
//   })

//   it('should log an error and rethrow when DataService throws a non-404 error', async () => {
//     const error = new Error('Request failed with status code 500')

//     testEnvironment.spies.dataService
//       .spyFor('getDocument')
//       .mockRejectedValue(error)

//     await expect(
//       testEnvironment.userService.find(email, requestId, userId)
//     ).rejects.toThrow(error)

//     expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalledWith({
//       message: 'DataService error while getting user data',
//       requestID: requestId,
//       userID: userId,
//       metadata: {
//         id: email,
//         error: error.message
//       }
//     })
//   })

//   it('should log an error and rethrow when DataService throws an error without a status code', async () => {
//     const error = new Error('Unknown error occurred')

//     testEnvironment.spies.dataService
//       .spyFor('getDocument')
//       .mockRejectedValue(error)

//     await expect(
//       testEnvironment.userService.find(email, requestId, userId)
//     ).rejects.toThrow(error)

//     expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalledWith({
//       message: 'DataService error while getting user data',
//       requestID: requestId,
//       userID: userId,
//       metadata: {
//         id: email,
//         error: error.message
//       }
//     })
//   })

//   it('should convert email to lowercase before calling DataService', async () => {
//     const expectedData = { docs: [{ name: 'user1' }] }

//     testEnvironment.spies.dataService
//       .spyFor('getDocument')
//       .mockResolvedValue(expectedData)

//     const result = await testEnvironment.userService.find(
//       'TEST@EXAMPLE.COM',
//       requestId,
//       userId
//     )

//     expect(
//       testEnvironment.spies.dataService.spyFor('getDocument')
//     ).toHaveBeenCalledWith('users', 'test@example.com') // Ensure lowercase
//   })

//   it('successfully updates user preferences and returns response data', async () => {
//     // Mock the FetchClient put method to return a FetchClientResponse structure
//     testEnvironment.spies.fetchClient.spyFor('put').mockResolvedValue({
//       data: { success: true },
//       status: 200,
//       statusText: 'OK',
//       headers: {},
//       config: {}
//     })

//     const result = await testEnvironment.userService.updateUserPreferences(
//       email,
//       preferences,
//       requestId,
//       userId
//     )

//     expect(result).toEqual({ success: true })

//     // Verify the fetchClient.put was called with correct arguments
//     expect(
//       testEnvironment.spies.fetchClient.spyFor('put')
//     ).toHaveBeenCalledWith(expectedUrl, preferences, {
//       headers: {
//         'Content-Type': 'application/json'
//       }
//     })
//   })

//   it('throws and logs when fetchClient.put fails', async () => {
//     const error = new Error('Request failed with status code 500')

//     testEnvironment.spies.fetchClient.spyFor('put').mockRejectedValue(error)

//     await expect(
//       testEnvironment.userService.updateUserPreferences(
//         email,
//         preferences,
//         requestId,
//         userId
//       )
//     ).rejects.toThrow(
//       `Failed to update preferences for ${email}: Request failed with status code 500`
//     )

//     expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalledWith({
//       message: 'Gateway call failed while updating user preferences',
//       requestId,
//       userId,
//       metadata: {
//         email,
//         url: expectedUrl,
//         error: error.message
//       }
//     })
//   })

//   it('successfully retrieves user preferences', async () => {
//     const mockData = {
//       email,
//       theme: 'dark',
//       notifications_enabled: true,
//       default_organization: 'johns-hopkins-hospital',
//       preferred_language: 'en',
//       sidebar_collapsed: false,
//       last_updated: '2025-04-07T14:23:00Z'
//     }

//     testEnvironment.spies.fetchClient.spyFor('get').mockResolvedValue({
//       data: mockData,
//       status: 200,
//       statusText: 'OK',
//       headers: {},
//       config: {}
//     })

//     const result = await testEnvironment.userService.getUserPreferences(
//       email,
//       requestId,
//       userId
//     )

//     expect(result).toEqual(mockData)

//     // Verify the fetchClient.get was called with correct arguments
//     expect(
//       testEnvironment.spies.fetchClient.spyFor('get')
//     ).toHaveBeenCalledWith(expectedUrl, {
//       headers: {
//         Accept: 'application/json'
//       }
//     })
//   })

//   it('throws with 404 when user preferences not found', async () => {
//     const error = new Error('Request failed with status code 404')

//     testEnvironment.spies.fetchClient.spyFor('get').mockRejectedValue(error)

//     await expect(
//       testEnvironment.userService.getUserPreferences(email, requestId, userId)
//     ).rejects.toThrow(
//       `Failed to fetch preferences for ${email}: Request failed with status code 404`
//     )

//     expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalledWith({
//       message: 'Gateway call failed while fetching user preferences',
//       requestId,
//       userId,
//       metadata: {
//         email,
//         url: expectedUrl,
//         error: error.message
//       }
//     })
//   })

//   it('throws and logs when fetchClient.get fails with other errors', async () => {
//     const error = new Error('Request failed with status code 500')

//     testEnvironment.spies.fetchClient.spyFor('get').mockRejectedValue(error)

//     await expect(
//       testEnvironment.userService.getUserPreferences(email, requestId, userId)
//     ).rejects.toThrow(
//       `Failed to fetch preferences for ${email}: Request failed with status code 500`
//     )

//     expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalledWith({
//       message: 'Gateway call failed while fetching user preferences',
//       requestId,
//       userId,
//       metadata: {
//         email,
//         url: expectedUrl,
//         error: error.message
//       }
//     })
//   })

//   const sampleUser: UserDomain.UserCreateRequest = {
//     user: {
//       name: 'jane doe',
//       email: 'Jane.Doe@rcmhealth.com',
//       active: true,
//       roles: ['role_admin'],
//       groups: ['admins']
//     }
//   }

//   it('should call DataService.create_update_Document with lowercase email and return its result', async () => {
//     const expectedResult = { id: 'jane.doe@rcmhealth.com', created: true }

//     testEnvironment.spies.dataService
//       .spyFor('create_update_Document')
//       .mockResolvedValue(expectedResult)

//     const result = await testEnvironment.userService.create_update(
//       sampleUser,
//       requestId,
//       userId
//     )

//     expect(result).toEqual(expectedResult)
//     expect(
//       testEnvironment.spies.dataService.spyFor('create_update_Document')
//     ).toHaveBeenCalledWith(
//       'users',
//       sampleUser.user?.email.toLowerCase(),
//       sampleUser,
//       requestId,
//       userId
//     )
//   })

//   it('should log an error and rethrow when DataService.create_update_Document fails', async () => {
//     const error = new Error('failed to create')

//     testEnvironment.spies.dataService
//       .spyFor('create_update_Document')
//       .mockRejectedValue(error)

//     await expect(
//       testEnvironment.userService.create_update(sampleUser, requestId, userId)
//     ).rejects.toThrow(error)

//     expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalledWith({
//       message: 'DataService error while creating/updating user',
//       requestID: requestId,
//       userID: userId,
//       metadata: {
//         docId: sampleUser.user?.email.toLowerCase(),
//         error: error.message
//       }
//     })
//   })
//   it('should default requestID/userID to "unknown" when logging errors if none passed', async () => {
//     const error = new Error('something went wrong')

//     testEnvironment.spies.dataService
//       .spyFor('create_update_Document')
//       .mockRejectedValue(error)

//     await expect(
//       testEnvironment.userService.create_update(sampleUser)
//     ).rejects.toThrow(error)

//     expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalledWith({
//       message: 'DataService error while creating/updating user',
//       requestID: 'unknown',
//       userID: 'unknown',
//       metadata: {
//         docId: sampleUser.user?.email.toLowerCase(),
//         error: error.message
//       }
//     })
//   })

//   it('should not log an error when DataService.create_update_Document succeeds', async () => {
//     const success = { foo: 'bar' }

//     testEnvironment.spies.dataService
//       .spyFor('create_update_Document')
//       .mockResolvedValue(success)

//     const result = await testEnvironment.userService.create_update(
//       sampleUser,
//       requestId,
//       userId
//     )
//     expect(result).toBe(success)
//     expect(testEnvironment.spies.logger.spyFor('error')).not.toHaveBeenCalled()
//   })
//   it('should throw "Invalid email address provided." when email is invalid', async () => {
//     const badUser: UserDomain.UserCreateRequest = {
//       user: {
//         ...sampleUser.user,
//         email: 'not-an-email',
//         active: true,
//         roles: ['role_admin'],
//         groups: ['admins']
//       }
//     }
//     await expect(
//       testEnvironment.userService.create_update(badUser, requestId, userId)
//     ).rejects.toThrow('Invalid email address provided.')

//     // make sure we warned, and never called the DataService
//     expect(testEnvironment.spies.logger.spyFor('warn')).toHaveBeenCalledWith({
//       message: 'Invalid email or missing email parameter.',
//       requestId,
//       userId,
//       metadata: {
//         docId: badUser.user?.email.toLowerCase()
//       }
//     })
//     expect(
//       testEnvironment.spies.dataService.spyFor('create_update_Document')
//     ).not.toHaveBeenCalled()
//   })

//   it('should also warn and default missing requestId/userId to undefined', async () => {
//     const badUser: UserDomain.UserCreateRequest = {
//       user: {
//         ...sampleUser.user,
//         email: 'not-an-email',
//         active: true,
//         roles: ['role_admin'],
//         groups: ['admins']
//       }
//     }
//     await expect(
//       testEnvironment.userService.create_update(badUser)
//     ).rejects.toThrow('Invalid email address provided.')

//     expect(testEnvironment.spies.logger.spyFor('warn')).toHaveBeenCalledWith({
//       message: 'Invalid email or missing email parameter.',
//       requestId: undefined,
//       userId: undefined,
//       metadata: {
//         docId: badUser.user?.email.toLowerCase()
//       }
//     })
//   })

//   it('should handle non-Error objects in the catch block', async () => {
//     // Mock DataService to throw a non-Error object
//     const stringError = 'String error message'

//     testEnvironment.spies.dataService
//       .spyFor('create_update_Document')
//       .mockRejectedValue(stringError)

//     // Call the method and expect it to fail
//     await expect(
//       testEnvironment.userService.create_update(sampleUser, requestId, userId)
//     ).rejects.toBe(stringError)

//     // Check that the error was logged properly
//     expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalledWith({
//       message: 'DataService error while creating/updating user',
//       requestID: requestId,
//       userID: userId,
//       metadata: {
//         docId: sampleUser.user?.email.toLowerCase(),
//         error: String(stringError)
//       }
//     })
//   })

//   it('should handle create_update with null or undefined error message', async () => {
//     // Create an Error object with empty message
//     const errorWithEmptyMessage = new Error('')

//     testEnvironment.spies.dataService
//       .spyFor('create_update_Document')
//       .mockRejectedValue(errorWithEmptyMessage)

//     // Call the method and expect it to fail
//     await expect(
//       testEnvironment.userService.create_update(sampleUser, requestId, userId)
//     ).rejects.toBe(errorWithEmptyMessage)

//     // Check that the error was logged properly with empty string
//     expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalledWith({
//       message: 'DataService error while creating/updating user',
//       requestID: requestId,
//       userID: userId,
//       metadata: {
//         docId: sampleUser.user?.email.toLowerCase(),
//         error: ''
//       }
//     })
//   })

//   it('should delete user successfully', async () => {
//     const expectedDeleteResult = { deleted: true }

//     testEnvironment.spies.dataService
//       .spyFor('deleteDocument')
//       .mockResolvedValue(expectedDeleteResult)

//     const result = await testEnvironment.userService.deleteUser(
//       email,
//       requestId,
//       userId
//     )

//     expect(result).toEqual(expectedDeleteResult)
//     expect(
//       testEnvironment.spies.dataService.spyFor('deleteDocument')
//     ).toHaveBeenCalledWith('users', email, requestId, userId)
//   })

//   it('should throw and log when deleteDocument fails', async () => {
//     const error = new Error('delete failed')

//     testEnvironment.spies.dataService
//       .spyFor('deleteDocument')
//       .mockRejectedValue(error)

//     await expect(
//       testEnvironment.userService.deleteUser(email, requestId, userId)
//     ).rejects.toThrow(error)

//     expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalledWith({
//       message: 'DataService error while deleting user',
//       requestID: requestId,
//       userID: userId,
//       metadata: {
//         email,
//         error: error.message
//       }
//     })
//   })

//   it('should warn and throw on invalid email during deletion', async () => {
//     const invalidEmail = 'not-an-email'

//     await expect(
//       testEnvironment.userService.deleteUser(invalidEmail, requestId, userId)
//     ).rejects.toThrow('Invalid email address provided.')

//     expect(testEnvironment.spies.logger.spyFor('warn')).toHaveBeenCalledWith({
//       message: 'Invalid email or missing email parameter.',
//       requestId,
//       userId,
//       metadata: {
//         email: invalidEmail
//       }
//     })

//     expect(
//       testEnvironment.spies.dataService.spyFor('deleteDocument')
//     ).not.toHaveBeenCalled()
//   })

//   it('should log string errors properly during deletion', async () => {
//     const stringError = 'something bad happened'

//     testEnvironment.spies.dataService
//       .spyFor('deleteDocument')
//       .mockRejectedValue(stringError)

//     await expect(
//       testEnvironment.userService.deleteUser(email, requestId, userId)
//     ).rejects.toBe(stringError)

//     expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalledWith({
//       message: 'DataService error while deleting user',
//       requestID: requestId,
//       userID: userId,
//       metadata: {
//         email,
//         error: String(stringError)
//       }
//     })
//   })

//   it('should throw if userData.user.email is missing', async () => {
//     const badUser = {
//       user: {
//         name: 'foo'
//         // no email
//       }
//     }

//     await expect(
//       testEnvironment.userService.create_update(badUser as any)
//     ).rejects.toThrow('Invalid email address provided.')
//   })

//   it('should log string errors in updateUserPreferences', async () => {
//     const stringError = 'some string error'

//     testEnvironment.spies.fetchClient
//       .spyFor('put')
//       .mockRejectedValue(stringError)

//     await expect(
//       testEnvironment.userService.updateUserPreferences(email, preferences)
//     ).rejects.toThrow(
//       `Failed to update preferences for ${email}: some string error`
//     )

//     expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalledWith({
//       message: 'Gateway call failed while updating user preferences',
//       requestId: 'unknown',
//       userId: undefined,
//       metadata: {
//         email,
//         url: expectedUrl,
//         error: String(stringError)
//       }
//     })
//   })

//   it('should log string errors in getUserPreferences', async () => {
//     const stringError = 'some string error'

//     testEnvironment.spies.fetchClient
//       .spyFor('get')
//       .mockRejectedValue(stringError)

//     await expect(
//       testEnvironment.userService.getUserPreferences(email)
//     ).rejects.toThrow(
//       `Failed to fetch preferences for ${email}: some string error`
//     )

//     expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalledWith({
//       message: 'Gateway call failed while fetching user preferences',
//       requestId: 'unknown',
//       userId: undefined,
//       metadata: {
//         email,
//         url: expectedUrl,
//         error: String(stringError)
//       }
//     })
//   })
// })
