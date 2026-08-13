import { ForbiddenError } from '@/library-common-resources/errors/exceptions'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { TestUtils } from '@/src/lib/tests/TestUtils'

describe('UserManagementController', () => {
  const testEnvironment = TestUtils.createTestEnvironment()
  const controller = testEnvironment.userManagementController
  const requestId = 'req_123'
  const userId = 'admin@example.com'

  beforeEach(() => {
    testEnvironment.mockClear()
  })

  describe('bulkUpdateWithOrgSync', () => {
    it("blocks removing the signed-in user's own permissions", async () => {
      const request = {
        emails: ['Admin@Example.com'],
        properties: {
          roles: []
        }
      } satisfies UserDomain.UsersBulkUpdateRequest

      await expect(
        controller.bulkUpdateWithOrgSync(request, requestId, userId)
      ).rejects.toThrow(ForbiddenError)

      expect(
        testEnvironment.spies.dataService.spyFor('bulkPutDocuments')
      ).not.toHaveBeenCalled()
    })

    it('logs out updated users after a role change', async () => {
      const request = {
        emails: ['first@example.com', 'second@example.com'],
        properties: {
          roles: ['role_admin']
        }
      } satisfies UserDomain.UsersBulkUpdateRequest

      testEnvironment.spies.dataService
        .spyFor('bulkPutDocuments')
        .mockResolvedValue({
          updated: 2,
          failed: 0,
          errors: []
        })

      testEnvironment.spies.authenticationService
        .spyFor('logoutUserByEmail')
        .mockResolvedValue(undefined)

      await controller.bulkUpdateWithOrgSync(request, requestId, userId)

      await vi.waitFor(() => {
        expect(
          testEnvironment.spies.authenticationService.spyFor(
            'logoutUserByEmail'
          )
        ).toHaveBeenCalledTimes(2)
      })

      expect(
        testEnvironment.spies.authenticationService.spyFor('logoutUserByEmail')
      ).toHaveBeenNthCalledWith(1, 'first@example.com')
      expect(
        testEnvironment.spies.authenticationService.spyFor('logoutUserByEmail')
      ).toHaveBeenNthCalledWith(2, 'second@example.com')
    })
  })
})
