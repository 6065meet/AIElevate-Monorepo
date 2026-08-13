import request from 'supertest'
import { NotFoundError } from '@/library-common-resources/errors/exceptions'
import { createFixture } from '@/library-common-resources/testing/utils'
import { UserDomain } from '@/library-common-resources/validators/domains/User'
import { TestUtils } from '@/src/lib/tests/TestUtils'

describe('users routes', () => {
  const testEnvironment = TestUtils.createTestEnvironment()

  beforeEach(() => {
    testEnvironment.mockClear()
  })

  describe('GET /users/profile', () => {
    it('success: returns user profile when authenticated', async () => {
      const app = TestUtils.createTestApp(testEnvironment).expressApp

      const res = await request(app)
        .get('/users/profile')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')

      expect(res.status).toBe(200)
      expect(res.body).toMatchObject({
        user: expect.objectContaining({
          email: expect.any(String),
          active: expect.any(Boolean)
        })
      })
    })

    it('error: logs and returns 500 on unexpected error', async () => {
      const app = TestUtils.createTestApp(testEnvironment, {
        expressCreateOptions: {
          preMiddlewares: [
            (req: any, _res: any, next: any) => {
              // Simulate an error by making req.user throw
              Object.defineProperty(req, 'user', {
                get() {
                  throw new Error('Unexpected error')
                }
              })
              next()
            }
          ]
        }
      }).expressApp

      const res = await request(app)
        .get('/users/profile')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')

      expect(res.status).toBe(500)
      expect(res.body).toMatchObject({
        error: expect.any(String),
        type: expect.any(String)
      })
      expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalled()
    })
  })

  describe('GET /users/list', () => {
    it('success: returns a ListParams user response', async () => {
      const mockResponse: UserDomain.UserGetListParamsResponse = {
        data: [
          {
            user: {
              email: 'john.doe@example.com',
              name: 'John Doe',
              active: true,
              authTypes: ['MICROSOFT'],
              roles: ['role_viewer'],
              groups: [],
              createdAt: '2025-01-01T00:00:00.000Z',
              lastSignIn: '2025-01-02T00:00:00.000Z'
            }
          }
        ],
        distinctData: [{ 'user.email.keyword': 'john.doe@example.com' }],
        metadata: {
          pagination: {
            type: 'offset',
            page: 1,
            size: 25,
            total: 1,
            totalPages: 1,
            hasMore: false
          }
        }
      }

      testEnvironment.spies.userController
        .spyFor('getUsers')
        .mockResolvedValue(mockResponse)

      const app = TestUtils.createTestApp(testEnvironment).expressApp

      const res = await request(app)
        .get('/users/list?type=offset&page=1&size=25')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')

      expect(res.status).toBe(200)
      expect(res.body).toEqual(mockResponse)
      expect(
        testEnvironment.spies.userController.spyFor('getUsers')
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'offset',
          page: 1,
          size: 25,
          fieldsMetadata: expect.any(Object)
        }),
        {
          requestId: 'test-req-id',
          userId: 'test@example.com'
        }
      )
    })

    it('error: returns 500 on controller error', async () => {
      testEnvironment.spies.userController
        .spyFor('getUsers')
        .mockRejectedValue(new Error('Controller error'))

      const app = TestUtils.createTestApp(testEnvironment).expressApp

      const res = await request(app)
        .get('/users/list')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')

      expect(res.status).toBe(500)
      expect(res.body).toMatchObject({
        error: expect.any(String),
        type: expect.any(String)
      })
      expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalled()
    })
  })

  describe('GET /users/:email', () => {
    const email = 'user@example.com'

    it('success: returns user by email', async () => {
      const mockUser = createFixture(
        UserDomain.validators.UserGetResponseSchema
      )

      testEnvironment.spies.userController
        .spyFor('getUserByEmail')
        .mockResolvedValue(mockUser)

      const app = TestUtils.createTestApp(testEnvironment).expressApp

      const res = await request(app)
        .get(`/users/${email}`)
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')

      expect(res.status).toBe(200)
      expect(res.body).toEqual(mockUser)
      expect(
        testEnvironment.spies.userController.spyFor('getUserByEmail')
      ).toHaveBeenCalledWith(email, 'test-req-id', 'test@example.com')
    })

    it('error: returns 404 when user not found', async () => {
      const notFound = Object.assign(new NotFoundError('User not found'), {
        status: 404
      })

      testEnvironment.spies.userController
        .spyFor('getUserByEmail')
        .mockRejectedValue(notFound)

      const app = TestUtils.createTestApp(testEnvironment).expressApp

      const res = await request(app)
        .get(`/users/${email}`)
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')

      expect(res.status).toBe(404)
      expect(res.body.error).toContain('User not found')
      expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalled()
    })

    it('error: returns 500 on controller error', async () => {
      testEnvironment.spies.userController
        .spyFor('getUserByEmail')
        .mockRejectedValue(new Error('Controller error'))

      const app = TestUtils.createTestApp(testEnvironment).expressApp

      const res = await request(app)
        .get(`/users/${email}`)
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')

      expect(res.status).toBe(500)
      expect(res.body.error).toBeDefined()
      expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalled()
    })
  })

  describe('POST /users/:email', () => {
    const email = 'newuser@example.com'
    const validBody: UserDomain.UserCreateRequest = {
      user: {
        email: email,
        name: 'New User',
        active: true,
        roles: ['role_admin'],
        groups: ['engineering']
      }
    }

    it('success: creates or updates user', async () => {
      const mockResponse = createFixture(
        UserDomain.validators.UserSuccessResponseSchema
      )

      testEnvironment.spies.userController
        .spyFor('createOrUpdateUser')
        .mockResolvedValue(mockResponse)

      const app = TestUtils.createTestApp(testEnvironment).expressApp

      const res = await request(app)
        .post(`/users/${email}`)
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')
        .send(validBody)

      expect(res.status).toBe(200)
      expect(res.body).toEqual(mockResponse)
      expect(
        testEnvironment.spies.userController.spyFor('createOrUpdateUser')
      ).toHaveBeenCalledWith(
        email,
        expect.objectContaining({
          user: expect.objectContaining({
            email: email,
            name: 'New User'
          })
        }),
        'test-req-id',
        'test@example.com'
      )
    })

    it('error: returns 500 on controller error', async () => {
      testEnvironment.spies.userController
        .spyFor('createOrUpdateUser')
        .mockRejectedValue(new Error('Controller error'))

      const app = TestUtils.createTestApp(testEnvironment).expressApp

      const res = await request(app)
        .post(`/users/${email}`)
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')
        .send(validBody)

      expect(res.status).toBe(500)
      expect(res.body.error).toBeDefined()
      expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalled()
    })
  })

  describe('DELETE /users/:email', () => {
    const email = 'delete@example.com'

    it('success: deletes user by email', async () => {
      const mockResponse = createFixture(
        UserDomain.validators.UserSuccessResponseSchema
      )

      testEnvironment.spies.userController
        .spyFor('deleteUserByEmail')
        .mockResolvedValue(mockResponse)

      const app = TestUtils.createTestApp(testEnvironment).expressApp

      const res = await request(app)
        .delete(`/users/${email}`)
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')

      expect(res.status).toBe(200)
      expect(res.body).toEqual(mockResponse)
      expect(
        testEnvironment.spies.userController.spyFor('deleteUserByEmail')
      ).toHaveBeenCalledWith(email, 'test-req-id', 'test@example.com')
    })

    it('error: returns 404 when user not found', async () => {
      const notFound = Object.assign(new NotFoundError('User not found'), {
        status: 404
      })

      testEnvironment.spies.userController
        .spyFor('deleteUserByEmail')
        .mockRejectedValue(notFound)

      const app = TestUtils.createTestApp(testEnvironment).expressApp

      const res = await request(app)
        .delete(`/users/${email}`)
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')

      expect(res.status).toBe(404)
      expect(res.body.error).toContain('User not found')
      expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalled()
    })

    it('error: returns 500 on controller error', async () => {
      testEnvironment.spies.userController
        .spyFor('deleteUserByEmail')
        .mockRejectedValue(new Error('Controller error'))

      const app = TestUtils.createTestApp(testEnvironment).expressApp

      const res = await request(app)
        .delete(`/users/${email}`)
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')

      expect(res.status).toBe(500)
      expect(res.body.error).toBeDefined()
      expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalled()
    })
  })
})
