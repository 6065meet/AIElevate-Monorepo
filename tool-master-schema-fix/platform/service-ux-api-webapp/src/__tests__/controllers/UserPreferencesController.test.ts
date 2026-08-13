import { NotFoundError } from '@/library-common-resources/errors/exceptions'
import type { UserPreferencesDomain } from '@/library-common-resources/validators/domains/UserPreferences'
import { TestUtils } from '@/src/lib/tests/TestUtils'

describe('UserPreferencesController', () => {
  const testEnvironment = TestUtils.createTestEnvironment()
  const controller = testEnvironment.userPreferencesController

  beforeEach(() => {
    testEnvironment.mockClear()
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
        parseHits: vi.fn().mockReturnValue(mockPreferences)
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
        parseHits: vi.fn().mockReturnValue([mockPreference])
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
        parseHits: vi.fn().mockReturnValue([mockPreference])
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

  describe('getOneUserPreference with duplicate documents', () => {
    const preferenceName = 'grid-filter-state-ehr-connection-v2'

    const newerDoc: UserPreferencesDomain.UserPreference = {
      _id: 'doc-newer',
      user_id: 'test-user-id',
      name: preferenceName,
      value: JSON.stringify({ columnOrder: ['name', 'system'] }),
      created_at: '2026-07-01T00:00:00Z',
      updated_at: '2026-07-10T00:00:00Z'
    }
    const staleDoc: UserPreferencesDomain.UserPreference = {
      _id: 'doc-stale',
      user_id: 'test-user-id',
      name: preferenceName,
      value: JSON.stringify({ columnOrder: ['system', 'name'] }),
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z'
    }

    it('should return the most recently updated copy regardless of hit order', async () => {
      // Stale doc last: ES hit order is score-based, not recency-based
      const mockSearchResults = {
        parseHits: vi.fn().mockReturnValue([newerDoc, staleDoc])
      }
      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockResolvedValue(mockSearchResults as any)
      testEnvironment.spies.dataService
        .spyFor('bulkDeleteDocuments')
        .mockResolvedValue({ deleted: 1, errors: [] })

      const result = await controller.getOneUserPreference(
        'test-user-id',
        preferenceName,
        'test-request-id'
      )

      expect(result?._id).toBe('doc-newer')
    })

    it('should delete only the stale duplicates by document id, never the returned copy', async () => {
      const mockSearchResults = {
        parseHits: vi.fn().mockReturnValue([staleDoc, newerDoc])
      }
      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockResolvedValue(mockSearchResults as any)

      const bulkDeleteSpy = testEnvironment.spies.dataService
        .spyFor('bulkDeleteDocuments')
        .mockResolvedValue({ deleted: 1, errors: [] })

      const result = await controller.getOneUserPreference(
        'test-user-id',
        preferenceName,
        'test-request-id'
      )
      // let the fire-and-forget cleanup settle
      await new Promise(resolve => setTimeout(resolve, 0))

      expect(result?._id).toBe('doc-newer')
      expect(bulkDeleteSpy).toHaveBeenCalledTimes(1)
      expect(bulkDeleteSpy).toHaveBeenCalledWith(
        'user_preferences',
        { doc_ids: ['doc-stale'] },
        'test-request-id',
        'test-user-id'
      )
      // Cleanup must not go through the delete-by-name path, which would
      // also remove the copy that was just returned.
      expect(
        testEnvironment.spies.dataService.spyFor('searchDocuments')
      ).toHaveBeenCalledTimes(1)
    })

    it('should not delete anything when a single document exists', async () => {
      const mockSearchResults = {
        parseHits: vi.fn().mockReturnValue([newerDoc])
      }
      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockResolvedValue(mockSearchResults as any)

      const result = await controller.getOneUserPreference(
        'test-user-id',
        preferenceName,
        'test-request-id'
      )
      await new Promise(resolve => setTimeout(resolve, 0))

      expect(result?._id).toBe('doc-newer')
      expect(
        testEnvironment.spies.dataService.spyFor('bulkDeleteDocuments')
      ).not.toHaveBeenCalled()
    })
  })

  describe('upsertUserPreference', () => {
    const upsertRequest: UserPreferencesDomain.UserPreferencesUpsertRequest = {
      name: 'theme',
      value: { theme: 'dark' }
    }

    it('should create with a deterministic document id when no preference exists', async () => {
      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockRejectedValue(new NotFoundError('Preference not found'))

      const createOrUpdateSpy = testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ result: 'created' } as any)

      const result = await controller.upsertUserPreference(
        'theme',
        upsertRequest,
        'test-user-id',
        'test-request-id'
      )

      expect(result).toEqual({ success: true })
      // Deterministic id: concurrent PUTs that both miss the lookup converge
      // on the same document instead of creating duplicates.
      expect(createOrUpdateSpy).toHaveBeenCalledWith(
        'user_preferences',
        'test-user-id__theme',
        expect.objectContaining({
          user_id: 'test-user-id',
          name: 'theme',
          value: JSON.stringify({ theme: 'dark' })
        }),
        'test-request-id',
        'test-user-id'
      )
      expect(
        testEnvironment.spies.dataService.spyFor('createDocument')
      ).not.toHaveBeenCalled()
    })

    it('should update the existing document in place when one exists', async () => {
      const existingDoc: UserPreferencesDomain.UserPreference = {
        _id: 'legacy-auto-id',
        user_id: 'test-user-id',
        name: 'theme',
        value: JSON.stringify({ theme: 'light' }),
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z'
      }
      const mockSearchResults = {
        parseHits: vi.fn().mockReturnValue([existingDoc])
      }
      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockResolvedValue(mockSearchResults as any)

      const createOrUpdateSpy = testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ result: 'updated' } as any)

      const result = await controller.upsertUserPreference(
        'theme',
        upsertRequest,
        'test-user-id',
        'test-request-id'
      )

      expect(result).toEqual({ success: true })
      expect(createOrUpdateSpy).toHaveBeenCalledWith(
        'user_preferences',
        'legacy-auto-id',
        expect.objectContaining({
          name: 'theme',
          value: JSON.stringify({ theme: 'dark' }),
          created_at: '2024-01-01T00:00:00Z'
        }),
        'test-request-id',
        'test-user-id'
      )
    })

    it('should reject a request whose name does not match the URL parameter', async () => {
      await expect(
        controller.upsertUserPreference(
          'i18nextLng',
          upsertRequest,
          'test-user-id',
          'test-request-id'
        )
      ).rejects.toThrow(/does not match URL parameter/)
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
        parseHits: vi.fn().mockReturnValue(mockPreferences)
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
        parseHits: vi.fn().mockReturnValue([mockPreference])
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
