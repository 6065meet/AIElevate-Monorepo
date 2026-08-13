import { userRole } from '@/library-common-resources/schemas/users/entities/user_role'
import { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { TestUtils } from '@/src/lib/tests/TestUtils'

describe('requireAuth Middleware', () => {
  describe('with local env', () => {
    const testEnvironmentForLocalEnv = TestUtils.createTestEnvironment({
      baseEnvironment: {
        appConfig: {
          // Force to 'local' to avoid 'test' bypasses
          nodeEnv: 'local'
        }
      }
    })

    const orgsFixture = TestUtils.createFixture(
      OrganizationDomain.validators.OrganizationListSchema
    )

    beforeEach(() => {
      testEnvironmentForLocalEnv.logger.level = 'silent'
      testEnvironmentForLocalEnv.mockClear()

      testEnvironmentForLocalEnv.spies.organizationsController
        .spyFor('getOrganizationList')
        .mockResolvedValue(orgsFixture)
    })

    it('should allow access when user is authenticated and has valid roles', async () => {
      const app = TestUtils.createTestApp(testEnvironmentForLocalEnv).expressApp

      const res = await TestUtils.request(app)
        .get('/organizations')
        .set('x-request-id', 'req-1')
        .set('x-user-id', 'test@example.com')

      expect(res.status).not.toBe(401)
    })

    it('should allow access when user is authenticated and has no roles defined', async () => {
      const app = TestUtils.createTestApp(testEnvironmentForLocalEnv, {
        expressCreateOptions: {
          preMiddlewares: [
            TestUtils.mockUserMiddleware({
              partialUser: { roles: [] }
            })
          ]
        }
      }).expressApp

      const res = await TestUtils.request(app)
        .get('/organizations')
        .set('x-request-id', 'req-1')
        .set('x-user-id', 'test@example.com')

      expect(res.status).not.toBe(401)
    })

    it('should return 401 when user is authenticated but has role_no_access', async () => {
      const app = TestUtils.createTestApp(testEnvironmentForLocalEnv, {
        expressCreateOptions: {
          preMiddlewares: [
            TestUtils.mockUserMiddleware({
              partialUser: { roles: [userRole.enum.role_no_access] }
            })
          ]
        }
      }).expressApp

      const res = await TestUtils.request(app)
        .get('/organizations')
        .set('x-request-id', 'req-1')
        .set('host', 'example.com')

      expect(res.status).toBe(401)
      expect(res.body).toEqual({ error: 'Unauthorized' })
      expect(
        testEnvironmentForLocalEnv.spies.logger.spyFor('warn')
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Unauthorized: User not authenticated or has role_no_access',
          userRoles: ['role_no_access']
        })
      )
    })

    it('should return 401 when not authenticated', async () => {
      const app = TestUtils.createTestApp(testEnvironmentForLocalEnv, {
        expressCreateOptions: {
          preMiddlewares: [
            TestUtils.mockUserMiddleware({
              isAuthenticated: false
            })
          ]
        }
      }).expressApp

      const res = await TestUtils.request(app)
        .get('/organizations')
        .set('x-request-id', 'req-2')
        .set('host', 'example.com')

      expect(res.status).toBe(401)
      expect(res.body).toEqual({ error: 'Unauthorized' })
      expect(
        testEnvironmentForLocalEnv.spies.logger.spyFor('warn')
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Unauthorized: User not authenticated or has role_no_access'
        })
      )
    })

    it('should not allows localhost bypass', async () => {
      const app = TestUtils.createTestApp(testEnvironmentForLocalEnv, {
        expressCreateOptions: {
          preMiddlewares: [
            TestUtils.mockUserMiddleware({
              isAuthenticated: false,
              otherReqParams: {
                socket: { remoteAddress: '127.0.0.1' }
              }
            })
          ]
        }
      }).expressApp

      const res = await TestUtils.request(app)
        .get('/organizations')
        .set('x-request-id', 'req-auth-localhost')

      expect(res.status).toBe(401)
    })
  })

  describe('with test env', () => {
    const testEnvironmentForTestEnv = TestUtils.createTestEnvironment({
      baseEnvironment: {
        appConfig: {
          // Force to 'test' to enabled bypasses
          nodeEnv: 'test'
        }
      }
    })

    const orgsFixture = TestUtils.createFixture(
      OrganizationDomain.validators.OrganizationListSchema
    )

    beforeEach(() => {
      testEnvironmentForTestEnv.logger.level = 'silent'
      testEnvironmentForTestEnv.mockClear()

      testEnvironmentForTestEnv.spies.organizationsController
        .spyFor('getOrganizationList')
        .mockResolvedValue(orgsFixture)
    })

    describe('Localhost Bypass', () => {
      it('should bypass authentication for localhost IPv4 (127.0.0.1)', async () => {
        const app = TestUtils.createTestApp(testEnvironmentForTestEnv, {
          expressCreateOptions: {
            preMiddlewares: [
              TestUtils.mockUserMiddleware({
                isAuthenticated: false,
                otherReqParams: {
                  socket: { remoteAddress: '127.0.0.1' }
                }
              })
            ]
          }
        }).expressApp

        const res = await TestUtils.request(app)
          .get('/organizations')
          .set('x-request-id', 'req-localhost')

        expect(res.status).not.toBe(401)
      })

      it('should bypass authentication for localhost IPv6 (::1)', async () => {
        const app = TestUtils.createTestApp(testEnvironmentForTestEnv, {
          expressCreateOptions: {
            preMiddlewares: [
              TestUtils.mockUserMiddleware({
                isAuthenticated: false,
                otherReqParams: {
                  socket: { remoteAddress: '::1' }
                }
              })
            ]
          }
        }).expressApp

        const res = await TestUtils.request(app)
          .get('/organizations')
          .set('x-request-id', 'req-localhost-ipv6')

        expect(res.status).not.toBe(401)
      })

      it('should bypass authentication for localhost IPv6 mapped (::ffff:127.0.0.1)', async () => {
        const app = TestUtils.createTestApp(testEnvironmentForTestEnv, {
          expressCreateOptions: {
            preMiddlewares: [
              TestUtils.mockUserMiddleware({
                isAuthenticated: false,
                otherReqParams: {
                  socket: { remoteAddress: '::ffff:127.0.0.1' }
                }
              })
            ]
          }
        }).expressApp

        const res = await TestUtils.request(app)
          .get('/organizations')
          .set('x-request-id', 'req-localhost-mapped')

        expect(res.status).not.toBe(401)
      })

      it('should NOT bypass authentication for non-localhost IP', async () => {
        const app = TestUtils.createTestApp(testEnvironmentForTestEnv, {
          expressCreateOptions: {
            preMiddlewares: [
              TestUtils.mockUserMiddleware({
                isAuthenticated: false,
                otherReqParams: {
                  socket: { remoteAddress: '192.168.1.100' }
                }
              })
            ]
          }
        }).expressApp

        const res = await TestUtils.request(app)
          .get('/organizations')
          .set('x-request-id', 'req-5')
          .set('host', 'example.com')

        expect(res.status).toBe(401)
        expect(res.body).toEqual({ error: 'Unauthorized' })
        expect(
          testEnvironmentForTestEnv.spies.logger.spyFor('warn')
        ).toHaveBeenCalledWith(
          expect.objectContaining({
            message:
              'Unauthorized: User not authenticated or has role_no_access',
            clientIp: '192.168.1.100'
          })
        )
      })
    })
  })
})
