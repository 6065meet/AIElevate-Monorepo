import { NotFoundError } from '@/library-common-resources/errors/exceptions'
import { UserDomain } from '@/library-common-resources/validators/domains/User'
import { UserController } from '@/src/controllers/UserController'
import { TestUtils } from '@/src/lib/tests/TestUtils'

const { createFixture, createFixtures } = TestUtils

describe('UserController', () => {
  const testEnvironment = TestUtils.createTestEnvironment()
  let controller: UserController

  beforeEach(() => {
    testEnvironment.logger.level = 'silent'
    testEnvironment.mockClear()
    controller = new UserController(testEnvironment)
    jest.clearAllMocks()
  })

  describe('getAllAccounts', () => {
    const requestId = 'req_123'
    const userId = 'admin@example.com'

    it('success: returns all user accounts', async () => {
      const mockUsers = createFixtures(
        UserDomain.validators.UserGetResponseSchema,
        { count: 3 }
      )

      const mockDocsResponse = {
        docs: mockUsers
      }

      testEnvironment.spies.dataService
        .spyFor('getDocuments')
        .mockResolvedValue(mockDocsResponse)

      const result = await controller.getAllAccounts(requestId, userId)

      expect(result.accounts).toHaveLength(3)
      expect(result.accounts[0]).toMatchObject({
        name: expect.any(String),
        email: expect.any(String),
        roles: expect.any(Array),
        active: expect.any(Boolean)
      })
      expect(
        testEnvironment.spies.dataService.spyFor('getDocuments')
      ).toHaveBeenCalledWith(
        testEnvironment.userService.INDEX_NAME,
        10000,
        requestId,
        userId
      )
    })

    it('success: handles users without names', async () => {
      const mockUser = createFixture(
        UserDomain.validators.UserGetResponseSchema
      )
      mockUser.user.name = ''

      const mockDocsResponse = {
        docs: [mockUser]
      }

      testEnvironment.spies.dataService
        .spyFor('getDocuments')
        .mockResolvedValue(mockDocsResponse)

      const result = await controller.getAllAccounts(requestId, userId)

      expect(result.accounts).toHaveLength(1)
      expect(result.accounts[0].name).toBe('Unknown user')
    })

    it('success: returns empty array when no users exist', async () => {
      const mockDocsResponse = {
        docs: []
      }

      testEnvironment.spies.dataService
        .spyFor('getDocuments')
        .mockResolvedValue(mockDocsResponse)

      const result = await controller.getAllAccounts(requestId, userId)

      expect(result.accounts).toHaveLength(0)
    })

    it('success: includes all required user fields', async () => {
      const mockUser = createFixture(
        UserDomain.validators.UserGetResponseSchema
      )
      mockUser.user.lastSignIn = '2024-01-15T10:30:00Z'
      mockUser.user.authTypes = ['MAGICLINK', 'GOOGLE']

      const mockDocsResponse = {
        docs: [mockUser]
      }

      testEnvironment.spies.dataService
        .spyFor('getDocuments')
        .mockResolvedValue(mockDocsResponse)

      const result = await controller.getAllAccounts(requestId, userId)

      expect(result.accounts[0]).toMatchObject({
        name: mockUser.user.name,
        email: mockUser.user.email,
        roles: mockUser.user.roles,
        active: mockUser.user.active,
        authTypes: mockUser.user.authTypes,
        lastSignIn: mockUser.user.lastSignIn
      })
    })
  })

  describe('createOrUpdateUser', () => {
    const email = 'test@example.com'
    const requestId = 'req_456'
    const userId = 'admin@example.com'

    it('success: creates a new user', async () => {
      const mockReqBody: UserDomain.UserCreateRequest = {
        user: {
          email: email,
          name: 'Test User',
          active: true,
          roles: ['role_admin'],
          groups: ['engineering']
        }
      }

      testEnvironment.spies.userService.spyFor('find').mockResolvedValue(null)
      testEnvironment.spies.userService
        .spyFor('createOrUpdate')
        .mockResolvedValue({ success: true })

      const result = await controller.createOrUpdateUser(
        email,
        mockReqBody,
        requestId,
        userId
      )

      expect(result.success).toBe(true)
      expect(result.message).toBe('User created successfully')
      expect(result.createdAt).toBeDefined()
      expect(typeof result.createdAt).toBe('string')
      expect(
        testEnvironment.spies.userService.spyFor('createOrUpdate')
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          user: expect.objectContaining({
            email: email.toLowerCase(),
            name: mockReqBody.user.name,
            active: mockReqBody.user.active,
            roles: mockReqBody.user.roles,
            groups: mockReqBody.user.groups,
            createdAt: expect.any(String)
          })
        }),
        requestId,
        userId
      )
    })

    it('success: updates an existing user', async () => {
      const mockReqBody: UserDomain.UserCreateRequest = {
        user: {
          email: email,
          name: 'Updated User',
          active: true,
          roles: ['role_contributor'],
          groups: ['product']
        }
      }
      const existingUser = createFixture(
        UserDomain.validators.UserGetResponseSchema
      )
      existingUser.user.email = email.toLowerCase()
      existingUser.user.createdAt = '2023-01-01T00:00:00Z'

      testEnvironment.spies.userService
        .spyFor('find')
        .mockResolvedValue(existingUser)
      testEnvironment.spies.userService
        .spyFor('createOrUpdate')
        .mockResolvedValue({ success: true })

      const result = await controller.createOrUpdateUser(
        email,
        mockReqBody,
        requestId,
        userId
      )

      expect(result.success).toBe(true)
      expect(result.message).toBe('User updated successfully')
      expect(result.createdAt).toBeUndefined()
      expect(
        testEnvironment.spies.userService.spyFor('createOrUpdate')
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          user: expect.objectContaining({
            email: email.toLowerCase(),
            createdAt: existingUser.user.createdAt
          })
        }),
        requestId,
        userId
      )
    })

    it('success: uses existing user name when not provided in request', async () => {
      const mockReqBody: UserDomain.UserCreateRequest = {
        user: {
          email: email,
          active: true,
          roles: ['role_viewer'],
          groups: []
        }
      }

      const existingUser = createFixture(
        UserDomain.validators.UserGetResponseSchema
      )
      existingUser.user.name = 'Existing User'

      testEnvironment.spies.userService
        .spyFor('find')
        .mockResolvedValue(existingUser)
      testEnvironment.spies.userService
        .spyFor('createOrUpdate')
        .mockResolvedValue({ success: true })

      const result = await controller.createOrUpdateUser(
        email,
        mockReqBody,
        requestId,
        userId
      )

      expect(result.success).toBe(true)
      expect(
        testEnvironment.spies.userService.spyFor('createOrUpdate')
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          user: expect.objectContaining({
            name: 'Existing User'
          })
        }),
        requestId,
        userId
      )
    })

    it('success: derives name from email when no name provided and user does not exist', async () => {
      const mockReqBody: UserDomain.UserCreateRequest = {
        user: {
          email: email,
          active: false,
          roles: [],
          groups: []
        }
      }

      testEnvironment.spies.userService.spyFor('find').mockResolvedValue(null)
      testEnvironment.spies.userService
        .spyFor('createOrUpdate')
        .mockResolvedValue({ success: true })

      const result = await controller.createOrUpdateUser(
        email,
        mockReqBody,
        requestId,
        userId
      )

      expect(result.success).toBe(true)
      expect(
        testEnvironment.spies.userService.spyFor('createOrUpdate')
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          user: expect.objectContaining({
            name: 'test'
          })
        }),
        requestId,
        userId
      )
    })

    it('success: converts email to lowercase', async () => {
      const upperCaseEmail = 'TEST@EXAMPLE.COM'
      const mockReqBody: UserDomain.UserCreateRequest = {
        user: {
          email: upperCaseEmail,
          name: 'Test User',
          active: true,
          roles: ['role_admin'],
          groups: []
        }
      }

      testEnvironment.spies.userService.spyFor('find').mockResolvedValue(null)
      testEnvironment.spies.userService
        .spyFor('createOrUpdate')
        .mockResolvedValue({ success: true })

      await controller.createOrUpdateUser(
        upperCaseEmail,
        mockReqBody,
        requestId,
        userId
      )

      expect(
        testEnvironment.spies.userService.spyFor('createOrUpdate')
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          user: expect.objectContaining({
            email: 'test@example.com'
          })
        }),
        requestId,
        userId
      )
    })

    it('success: uses default values when fields are not provided', async () => {
      const mockReqBody: UserDomain.UserCreateRequest = {
        user: {
          email: email,
          active: undefined as any,
          roles: undefined as any,
          groups: undefined as any
        }
      }

      testEnvironment.spies.userService.spyFor('find').mockResolvedValue(null)
      testEnvironment.spies.userService
        .spyFor('createOrUpdate')
        .mockResolvedValue({ success: true })

      await controller.createOrUpdateUser(email, mockReqBody, requestId, userId)

      expect(
        testEnvironment.spies.userService.spyFor('createOrUpdate')
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          user: expect.objectContaining({
            active: false,
            roles: [],
            groups: []
          })
        }),
        requestId,
        userId
      )
    })

    it('success: preserves existing user values when not in request', async () => {
      const mockReqBody: UserDomain.UserCreateRequest = {
        user: {
          email: email,
          active: undefined as any,
          roles: undefined as any,
          groups: undefined as any
        }
      }

      const existingUser = createFixture(
        UserDomain.validators.UserGetResponseSchema
      )
      existingUser.user.active = true
      existingUser.user.roles = ['role_admin', 'role_viewer']
      existingUser.user.groups = ['engineering']

      testEnvironment.spies.userService
        .spyFor('find')
        .mockResolvedValue(existingUser)
      testEnvironment.spies.userService
        .spyFor('createOrUpdate')
        .mockResolvedValue({ success: true })

      await controller.createOrUpdateUser(email, mockReqBody, requestId, userId)

      expect(
        testEnvironment.spies.userService.spyFor('createOrUpdate')
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          user: expect.objectContaining({
            active: true,
            roles: ['role_admin', 'role_viewer'],
            groups: ['engineering']
          })
        }),
        requestId,
        userId
      )
    })

    it('success: allows active to be explicitly set to false', async () => {
      const mockReqBody: UserDomain.UserCreateRequest = {
        user: {
          email: email,
          name: 'Test User',
          active: false,
          roles: ['role_no_access'],
          groups: []
        }
      }

      const existingUser = createFixture(
        UserDomain.validators.UserGetResponseSchema
      )
      existingUser.user.active = true

      testEnvironment.spies.userService
        .spyFor('find')
        .mockResolvedValue(existingUser)
      testEnvironment.spies.userService
        .spyFor('createOrUpdate')
        .mockResolvedValue({ success: true })

      await controller.createOrUpdateUser(email, mockReqBody, requestId, userId)

      expect(
        testEnvironment.spies.userService.spyFor('createOrUpdate')
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          user: expect.objectContaining({
            active: false
          })
        }),
        requestId,
        userId
      )
    })
  })

  describe('deleteUserByEmail', () => {
    const email = 'delete@example.com'
    const requestId = 'req_789'
    const userId = 'admin@example.com'

    it('success: deletes user by email', async () => {
      testEnvironment.spies.userService
        .spyFor('deleteUser')
        .mockResolvedValue({ success: true })

      const result = await controller.deleteUserByEmail(
        email,
        requestId,
        userId
      )

      expect(result.success).toBe(true)
      expect(result.message).toBe('User deleted successfully')
      expect(
        testEnvironment.spies.userService.spyFor('deleteUser')
      ).toHaveBeenCalledWith(email, requestId, userId)
    })

    it('error: propagates error from userService', async () => {
      const mockError = new Error('Database error')

      testEnvironment.spies.userService
        .spyFor('deleteUser')
        .mockRejectedValue(mockError)

      await expect(
        controller.deleteUserByEmail(email, requestId, userId)
      ).rejects.toThrow('Database error')
    })
  })

  describe('getUserByEmail', () => {
    const email = 'user@example.com'
    const requestId = 'req_abc'
    const userId = 'admin@example.com'

    it('success: returns user by email', async () => {
      const mockUser = createFixture(
        UserDomain.validators.UserGetResponseSchema
      )
      mockUser.user.email = email

      testEnvironment.spies.userService
        .spyFor('find')
        .mockResolvedValue(mockUser)

      const result = await controller.getUserByEmail(email, requestId, userId)

      expect(result).toEqual(mockUser)
      expect(
        testEnvironment.spies.userService.spyFor('find')
      ).toHaveBeenCalledWith(email, requestId, userId)
    })

    it('error: throws NotFoundError when user does not exist', async () => {
      testEnvironment.spies.userService.spyFor('find').mockResolvedValue(null)

      await expect(
        controller.getUserByEmail(email, requestId, userId)
      ).rejects.toThrow(NotFoundError)

      await expect(
        controller.getUserByEmail(email, requestId, userId)
      ).rejects.toThrow('User not found')
    })

    it('error: propagates error from userService', async () => {
      const mockError = new Error('Service unavailable')

      testEnvironment.spies.userService
        .spyFor('find')
        .mockRejectedValue(mockError)

      await expect(
        controller.getUserByEmail(email, requestId, userId)
      ).rejects.toThrow('Service unavailable')
    })

    it('success: returns user with all properties', async () => {
      const mockUser = createFixture(
        UserDomain.validators.UserGetResponseSchema
      )
      mockUser.user.email = email
      mockUser.user.name = 'Test User'
      mockUser.user.active = true
      mockUser.user.roles = ['role_admin']
      mockUser.user.groups = ['engineering']
      mockUser.user.authTypes = ['GOOGLE']
      mockUser.user.lastSignIn = '2024-01-20T12:00:00Z'
      mockUser.user.createdAt = '2023-01-01T00:00:00Z'

      testEnvironment.spies.userService
        .spyFor('find')
        .mockResolvedValue(mockUser)

      const result = await controller.getUserByEmail(email, requestId, userId)

      expect(result.user).toMatchObject({
        email: email,
        name: 'Test User',
        active: true,
        roles: ['role_admin'],
        groups: ['engineering'],
        authTypes: ['GOOGLE'],
        lastSignIn: '2024-01-20T12:00:00Z',
        createdAt: '2023-01-01T00:00:00Z'
      })
    })
  })
})
