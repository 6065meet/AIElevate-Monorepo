import {
  NotFoundError,
  ValidationError
} from '@/library-common-resources/errors/exceptions'
import { TestUtils } from '@/src/lib/tests/TestUtils'

describe('ProductSetupService', () => {
  const testEnvironment = TestUtils.createTestEnvironment()
  const productSetupService = testEnvironment.productSetupService

  beforeEach(() => {
    testEnvironment.mockClear()
  })

  describe('getAdminEmailFromAKV', () => {
    it('returns null when admin email is missing from AKV', async () => {
      testEnvironment.spies.dataService
        .spyFor('getKeyValue')
        .mockRejectedValue(new NotFoundError('Not found'))

      await expect(
        productSetupService.getAdminEmailFromAKV('test-request-id')
      ).resolves.toBeNull()
    })
  })

  describe('config', () => {
    it('returns empty setup config when service-ai-data reports incomplete ES secrets', async () => {
      testEnvironment.spies.fetchClient.spyFor('get').mockRejectedValue(
        new ValidationError(
          'Stored Elasticsearch configuration is incomplete.',
          undefined,
          {
            upstreamPayload:
              '{"detail":{"code_error":"config_incomplete","detail":"Stored Elasticsearch configuration is incomplete."}}'
          }
        )
      )

      await expect(
        productSetupService.config('test-request-id')
      ).resolves.toEqual({
        source: 'missing',
        admin_email: '',
        config: {}
      })
    })

    it('keeps invalid admin email errors visible to the client', async () => {
      const error = new ValidationError('Invalid es-admin-email.', undefined, {
        upstreamPayload:
          '{"detail":{"code_error":"invalid_admin_email","detail":"Invalid es-admin-email."}}'
      })

      testEnvironment.spies.fetchClient.spyFor('get').mockRejectedValue(error)

      await expect(productSetupService.config('test-request-id')).rejects.toBe(
        error
      )
    })
  })

  describe('needsOnboarding', () => {
    it('returns true when admin email is missing from AKV', async () => {
      testEnvironment.spies.dataService
        .spyFor('getDocuments')
        .mockResolvedValue({ data: [] })
      testEnvironment.spies.dataService
        .spyFor('getKeyValue')
        .mockRejectedValue(new NotFoundError('Not found'))

      await expect(
        productSetupService.needsOnboarding('test-request-id')
      ).resolves.toBe(true)
    })

    it('surfaces product setup status failures after required setup data exists', async () => {
      const error = new Error('status unavailable')

      testEnvironment.spies.dataService
        .spyFor('getDocuments')
        .mockResolvedValue({ data: [] })
      testEnvironment.spies.dataService
        .spyFor('getKeyValue')
        .mockResolvedValue({
          key: 'es-admin-email',
          value: 'setup-admin@ailevate.com'
        })
      testEnvironment.spies.fetchClient.spyFor('get').mockRejectedValue(error)

      await expect(
        productSetupService.needsOnboarding('test-request-id')
      ).rejects.toBe(error)
    })
  })

  describe('storeAdminEmailInAKV', () => {
    it('refuses to overwrite an existing valid admin email in AKV', async () => {
      testEnvironment.spies.dataService
        .spyFor('getKeyValue')
        .mockResolvedValue({
          key: 'es-admin-email',
          value: 'existing-admin@ailevate.com'
        })

      await expect(
        productSetupService.storeAdminEmailInAKV(
          'new-admin@ailevate.com',
          'test-request-id'
        )
      ).rejects.toBeInstanceOf(ValidationError)

      expect(
        testEnvironment.spies.dataService.spyFor('setKeyValue')
      ).not.toHaveBeenCalled()
    })

    it('allows override when the existing AKV value is not a valid email', async () => {
      testEnvironment.spies.dataService
        .spyFor('getKeyValue')
        .mockResolvedValue({
          key: 'es-admin-email',
          value: 'not-an-email'
        })
      testEnvironment.spies.dataService
        .spyFor('setKeyValue')
        .mockResolvedValue(undefined)

      await expect(
        productSetupService.storeAdminEmailInAKV(
          'new-admin@ailevate.com',
          'test-request-id'
        )
      ).resolves.toBeUndefined()

      expect(
        testEnvironment.spies.dataService.spyFor('setKeyValue')
      ).toHaveBeenCalledWith(
        'es-admin-email',
        'new-admin@ailevate.com',
        'test-request-id'
      )
    })
  })
})
