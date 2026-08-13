import { NotFoundError } from '@/library-common-resources/errors/exceptions'
import type { UserPreferencesDomain } from '@/library-common-resources/validators/domains/UserPreferences'
import { UserPreferencesController } from '@/src/controllers/UserPreferencesController'
import { TestUtils } from '@/src/lib/tests/TestUtils'

describe('UserPreferencesController', () => {
  const testEnvironment = TestUtils.createTestEnvironment()
  let controller: UserPreferencesController

  beforeEach(() => {
    testEnvironment.logger.level = 'silent'
    testEnvironment.mockClear()
    controller = new UserPreferencesController(testEnvironment)
  })

  describe('getUserPreferences', () => {
    it('should return empty array when NotFoundError is thrown (index does not exist)', async () => {
      // Mock searchDocuments to throw NotFoundError
      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockRejectedValue(new NotFoundError('Index not found'))

      const result = await controller.getUserPreferences(
        'test-user-id',
        'test-request-id'
      )

      expect(result).toEqual([])
      expect(
        testEnvironment.spies.dataService.spyFor('searchDocuments')
      ).toHaveBeenCalledWith(
        'user_preferences',
        {
          query: {
            term: {
              user_id: 'test-user-id'
            }
          }
        },
        'test-request-id',
        'test-user-id'
      )
    })

    it('should return preferences when found', async () => {
      const mockPreferences: UserPreferencesDomain.UserPreference[] = [
        {
          _id: '1',
          user_id: 'test-user-id',
          name: 'theme',
          value: JSON.stringify({ theme: 'dark' }),
          created_at: '2024-01-01T00:00:00Z',
          updated_at: '2024-01-01T00:00:00Z'
        }
      ]

      const mockSearchResults = {
        parseHits: jest.fn().mockReturnValue(mockPreferences)
      }

      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockResolvedValue(mockSearchResults as any)

      const result = await controller.getUserPreferences(
        'test-user-id',
        'test-request-id'
      )

      expect(result).toEqual(mockPreferences)
    })

    it('should re-throw non-NotFoundError errors', async () => {
      const customError = new Error('Database connection failed')
      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockRejectedValue(customError)

      await expect(
        controller.getUserPreferences('test-user-id', 'test-request-id')
      ).rejects.toThrow('Database connection failed')
    })
  })

  describe('getOneUserPreference', () => {
    it('should return null when NotFoundError is thrown (preference does not exist)', async () => {
      // Mock searchDocuments to throw NotFoundError
      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockRejectedValue(new NotFoundError('Preference not found'))

      const result = await controller.getOneUserPreference(
        'test-user-id',
        'theme',
        'test-request-id'
      )

      expect(result).toBeNull()
      expect(
        testEnvironment.spies.dataService.spyFor('searchDocuments')
      ).toHaveBeenCalledWith(
        'user_preferences',
        {
          query: {
            bool: {
              must: [
                { term: { user_id: 'test-user-id' } },
                { term: { name: 'theme' } }
              ]
            }
          }
        },
        'test-request-id',
        'test-user-id'
      )
    })

    it('should return preference when found', async () => {
      const mockPreference: UserPreferencesDomain.UserPreference = {
        _id: '1',
        user_id: 'test-user-id',
        name: 'theme',
        value: JSON.stringify({ theme: 'dark' }),
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z'
      }

      const mockSearchResults = {
        parseHits: jest.fn().mockReturnValue([mockPreference])
      }

      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockResolvedValue(mockSearchResults as any)

      const result = await controller.getOneUserPreference(
        'test-user-id',
        'theme',
        'test-request-id'
      )

      expect(result).toEqual(mockPreference)
    })

    it('should re-throw non-NotFoundError errors', async () => {
      const customError = new Error('Database connection failed')
      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockRejectedValue(customError)

      await expect(
        controller.getOneUserPreference(
          'test-user-id',
          'theme',
          'test-request-id'
        )
      ).rejects.toThrow('Database connection failed')
    })
  })

  describe('deleteUserPreference', () => {
    it('should return zero deleted when NotFoundError is thrown (preference does not exist)', async () => {
      // Mock searchDocuments to throw NotFoundError
      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockRejectedValue(new NotFoundError('Preference not found'))

      const result = await controller.deleteUserPreference(
        'theme',
        'test-user-id',
        'test-request-id'
      )

      expect(result).toEqual({
        deleted: 0,
        errors: []
      })
      expect(
        testEnvironment.spies.dataService.spyFor('searchDocuments')
      ).toHaveBeenCalledWith(
        'user_preferences',
        {
          query: {
            bool: {
              must: [
                { term: { user_id: 'test-user-id' } },
                { term: { name: 'theme' } }
              ]
            }
          }
        },
        'test-request-id',
        'test-user-id'
      )
      // bulkDeleteDocuments should not be called
      expect(
        testEnvironment.spies.dataService.spyFor('bulkDeleteDocuments')
      ).not.toHaveBeenCalled()
    })

    it('should delete preference when found', async () => {
      const mockPreference: UserPreferencesDomain.UserPreference = {
        _id: '1',
        user_id: 'test-user-id',
        name: 'theme',
        value: JSON.stringify({ theme: 'dark' }),
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z'
      }

      const mockSearchResults = {
        parseHits: jest.fn().mockReturnValue([mockPreference])
      }

      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockResolvedValue(mockSearchResults as any)

      testEnvironment.spies.dataService
        .spyFor('bulkDeleteDocuments')
        .mockResolvedValue({
          deleted: 1,
          errors: []
        })

      const result = await controller.deleteUserPreference(
        'theme',
        'test-user-id',
        'test-request-id'
      )

      expect(result).toEqual({
        deleted: 1,
        errors: []
      })
      expect(
        testEnvironment.spies.dataService.spyFor('bulkDeleteDocuments')
      ).toHaveBeenCalledWith(
        'user_preferences',
        { doc_ids: ['1'] },
        'test-request-id',
        'test-user-id'
      )
    })

    it('should re-throw non-NotFoundError errors', async () => {
      const customError = new Error('Database connection failed')
      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockRejectedValue(customError)

      await expect(
        controller.deleteUserPreference(
          'theme',
          'test-user-id',
          'test-request-id'
        )
      ).rejects.toThrow('Database connection failed')
    })
  })

  describe('getParsedUserPreferences', () => {
    it('should return empty array when getUserPreferences returns empty array (404 case)', async () => {
      // Mock searchDocuments to throw NotFoundError
      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockRejectedValue(new NotFoundError('Index not found'))

      const result = await controller.getParsedUserPreferences(
        'test-user-id',
        'test-request-id'
      )

      expect(result).toEqual([])
    })

    it('should parse and return valid preferences', async () => {
      const mockPreferences: UserPreferencesDomain.UserPreference[] = [
        {
          _id: '1',
          user_id: 'test-user-id',
          name: 'theme',
          value: JSON.stringify({ theme: 'dark' }),
          created_at: '2024-01-01T00:00:00Z',
          updated_at: '2024-01-01T00:00:00Z'
        }
      ]

      const mockSearchResults = {
        parseHits: jest.fn().mockReturnValue(mockPreferences)
      }

      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockResolvedValue(mockSearchResults as any)

      const result = await controller.getParsedUserPreferences(
        'test-user-id',
        'test-request-id'
      )

      expect(result).toHaveLength(1)
      expect(result[0].name).toBe('theme')
      expect(result[0].value).toEqual({ theme: 'dark' })
    })
  })

  describe('getOneParsedUserPreference', () => {
    it('should return null when getOneUserPreference returns null (404 case)', async () => {
      // Mock searchDocuments to throw NotFoundError
      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockRejectedValue(new NotFoundError('Preference not found'))

      const result = await controller.getOneParsedUserPreference(
        'test-user-id',
        'theme',
        'test-request-id'
      )

      expect(result).toBeNull()
    })

    it('should parse and return the preference when found', async () => {
      const mockPreference: UserPreferencesDomain.UserPreference = {
        _id: '1',
        user_id: 'test-user-id',
        name: 'theme',
        value: JSON.stringify({ theme: 'dark' }),
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z'
      }

      const mockSearchResults = {
        parseHits: jest.fn().mockReturnValue([mockPreference])
      }

      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockResolvedValue(mockSearchResults as any)

      const result = await controller.getOneParsedUserPreference(
        'test-user-id',
        'theme',
        'test-request-id'
      )

      expect(result).not.toBeNull()
      expect(result?.name).toBe('theme')
      expect(result?.value).toEqual({ theme: 'dark' })
    })
  })
})
