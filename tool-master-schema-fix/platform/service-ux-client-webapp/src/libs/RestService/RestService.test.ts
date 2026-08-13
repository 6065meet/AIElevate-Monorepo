import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import type { TestEnvironment } from '@/src/environment/createTestEnvironment'
import { createTestContext } from '@/src/test/createTestContext'

function createUserListResponse(
  hasMore: boolean
): UserDomain.UserGetListParamsResponse {
  return {
    data: [
      {
        user: {
          email: 'looping.user@example.com',
          name: 'Looping User',
          active: true,
          authTypes: ['MICROSOFT'],
          roles: ['role_viewer'],
          groups: [],
          createdAt: '2025-01-01T00:00:00.000Z',
          lastSignIn: '2025-01-02T00:00:00.000Z'
        }
      }
    ],
    distinctData: [],
    metadata: {
      pagination: {
        type: 'offset',
        page: 1,
        size: 1000,
        total: 100001,
        totalPages: 101,
        hasMore
      }
    }
  }
}

describe('RestService', () => {
  const testContext = createTestContext()
  let environment: TestEnvironment

  beforeEach(() => {
    testContext.restoreAll()
    environment = testContext.createEnvironment()
  })

  test('stops loading user accounts when pagination exceeds the defensive page limit', async () => {
    const getUsersSpy = environment.spies.restService.spyFor('getUsers')
    getUsersSpy.mockResolvedValue(createUserListResponse(true))

    await expect(environment.restService.getUserAccounts({})).rejects.toThrow(
      'Exceeded maximum user account pages (100) while loading accounts'
    )
    expect(getUsersSpy).toHaveBeenCalledTimes(100)
  })
})
