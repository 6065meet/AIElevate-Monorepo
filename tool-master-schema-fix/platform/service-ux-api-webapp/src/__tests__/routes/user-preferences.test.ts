import request from 'supertest'
import { zocker } from 'zocker'
import {
  CONTRACTS_SORTABLE_COLUMNS,
  ParsedUserPreferenceAllStandardChargesGridFilterSchema,
  ParsedUserPreferenceContractChargesGridFilterSchema,
  ParsedUserPreferenceContractModifiersGridFilterSchema,
  ParsedUserPreferenceContractProvisionsGridFilterSchema,
  ParsedUserPreferenceContractsGridFilterSchema,
  ParsedUserPreferenceEhrConnectionGridFilterSchema,
  ParsedUserPreferenceEhrConnectionV1GridFilterSchema,
  ParsedUserPreferenceEhrConnectionV2GridFilterSchema,
  ParsedUserPreferenceI18nSchema,
  ParsedUserPreferenceThemeSchema,
  type UserPreferencesDomain
} from '@/library-common-resources/validators/domains/UserPreferences'
import { TestUtils } from '@/src/lib/tests/TestUtils'

// All preference schema variants
const ALL_PREFERENCE_SCHEMAS = [
  ParsedUserPreferenceI18nSchema,
  ParsedUserPreferenceThemeSchema,
  ParsedUserPreferenceContractsGridFilterSchema,
  ParsedUserPreferenceContractChargesGridFilterSchema,
  ParsedUserPreferenceAllStandardChargesGridFilterSchema,
  ParsedUserPreferenceContractModifiersGridFilterSchema,
  ParsedUserPreferenceContractProvisionsGridFilterSchema,
  ParsedUserPreferenceEhrConnectionGridFilterSchema,
  ParsedUserPreferenceEhrConnectionV1GridFilterSchema,
  ParsedUserPreferenceEhrConnectionV2GridFilterSchema
] as const

function generateAllPreferenceTypes(
  seed: number = 123
): UserPreferencesDomain.ParsedUserPreference[] {
  // Generate one of each type
  return ALL_PREFERENCE_SCHEMAS.map((schema, index) =>
    zocker(schema)
      .setSeed(seed + index)
      .generate()
  )
}

describe('user-preferences routes', () => {
  const testEnvironment = TestUtils.createTestEnvironment()

  beforeEach(() => {
    testEnvironment.mockClear()
  })

  describe('GET /user_preferences', () => {
    it('success: returns all user preferences', async () => {
      // Generate one preference of each type for full coverage
      const preferences = generateAllPreferenceTypes(123)

      testEnvironment.spies.userPreferencesController
        .spyFor('getParsedUserPreferences')
        .mockResolvedValue(preferences)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .get('/user_preferences')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test-user-id')

      expect(res.status).toBe(200)
      expect(res.body).toEqual(preferences)
      expect(
        testEnvironment.spies.userPreferencesController.spyFor(
          'getParsedUserPreferences'
        )
      ).toHaveBeenCalledWith('test-user-id', 'test-req-id')
    })

    it('error: logs and returns 500', async () => {
      testEnvironment.spies.userPreferencesController
        .spyFor('getParsedUserPreferences')
        .mockRejectedValue(new Error('Database error'))

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .get('/user_preferences')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test-user-id')

      expect(res.status).toBe(500)
      expect(res.body).toMatchObject({
        error: expect.any(String),
        type: expect.any(String)
      })
      expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalled()
    })
  })

  describe('GET /user_preferences/:preferenceName', () => {
    it('success: returns specific preference', async () => {
      // Generate a random theme preference
      const preference = zocker(ParsedUserPreferenceThemeSchema)
        .setSeed(456)
        .generate()

      testEnvironment.spies.userPreferencesController
        .spyFor('getOneParsedUserPreference')
        .mockResolvedValue(preference)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .get('/user_preferences/theme')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test-user-id')

      expect(res.status).toBe(200)
      expect(res.body).toEqual(preference)
      expect(
        testEnvironment.spies.userPreferencesController.spyFor(
          'getOneParsedUserPreference'
        )
      ).toHaveBeenCalledWith('test-user-id', 'theme', 'test-req-id')
    })

    it('success: returns null when preference not found', async () => {
      testEnvironment.spies.userPreferencesController
        .spyFor('getOneParsedUserPreference')
        .mockResolvedValue(null)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .get('/user_preferences/nonexistent')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test-user-id')

      expect(res.status).toBe(200)
      expect(res.body).toBeNull()
    })
  })

  describe('PUT /user_preferences/:preferenceName', () => {
    it('success: creates or updates preference', async () => {
      const response = {
        success: true
      } satisfies UserPreferencesDomain.UserPreferencesUpsertResponse

      testEnvironment.spies.userPreferencesController
        .spyFor('upsertUserPreference')
        .mockResolvedValue(response)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .put('/user_preferences/theme')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test-user-id')
        .send({ name: 'theme', value: { theme: 'dark' } })

      expect(res.status).toBe(200)
      expect(res.body).toEqual(response)
      expect(
        testEnvironment.spies.userPreferencesController.spyFor(
          'upsertUserPreference'
        )
      ).toHaveBeenCalledWith(
        'theme',
        { name: 'theme', value: { theme: 'dark' } },
        'test-user-id',
        'test-req-id'
      )
    })

    it('error: returns 500 on failure', async () => {
      testEnvironment.spies.userPreferencesController
        .spyFor('upsertUserPreference')
        .mockRejectedValue(new Error('Update failed'))

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .put('/user_preferences/theme')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test-user-id')
        .send({ name: 'theme', value: { theme: 'dark' } })

      expect(res.status).toBe(500)
      expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalled()
    })
  })

  describe('DELETE /user_preferences/:preferenceName', () => {
    it('success: deletes preference', async () => {
      const response = {
        deleted: 1,
        errors: []
      } satisfies UserPreferencesDomain.UserPreferenceDeleteResponse

      testEnvironment.spies.userPreferencesController
        .spyFor('deleteUserPreference')
        .mockResolvedValue(response)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .delete('/user_preferences/theme')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test-user-id')

      expect(res.status).toBe(200)
      expect(res.body).toEqual(response)
      expect(
        testEnvironment.spies.userPreferencesController.spyFor(
          'deleteUserPreference'
        )
      ).toHaveBeenCalledWith('theme', 'test-user-id', 'test-req-id')
    })

    it('success: returns zero deleted when preference does not exist', async () => {
      const response = {
        deleted: 0,
        errors: []
      } satisfies UserPreferencesDomain.UserPreferenceDeleteResponse

      testEnvironment.spies.userPreferencesController
        .spyFor('deleteUserPreference')
        .mockResolvedValue(response)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .delete('/user_preferences/nonexistent')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test-user-id')

      expect(res.status).toBe(200)
      expect(res.body.deleted).toBe(0)
    })

    it('error: returns 500 on failure', async () => {
      testEnvironment.spies.userPreferencesController
        .spyFor('deleteUserPreference')
        .mockRejectedValue(new Error('Delete failed'))

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .delete('/user_preferences/theme')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test-user-id')

      expect(res.status).toBe(500)
      expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalled()
    })
  })

  describe('grid preference schema compatibility', () => {
    // No filter state is persisted any more. Documents saved by earlier versions
    // still carry visibleFilters/selectedFilters, so parsing must drop both
    // rather than reject the document and lose the user's column and sort state.
    it('strips legacy filter state while preserving sortModel', () => {
      const sortColumn = CONTRACTS_SORTABLE_COLUMNS[0]

      const parsed = ParsedUserPreferenceContractsGridFilterSchema.parse({
        name: 'grid-filter-state-contracts',
        value: {
          visibleFilters: {
            name: true
          },
          selectedFilters: {
            name: ['value-1', 'value-2']
          },
          sortModel: {
            colId: sortColumn,
            sort: 'asc'
          }
        }
      })

      expect(parsed).toEqual({
        name: 'grid-filter-state-contracts',
        value: {
          sortModel: {
            colId: sortColumn,
            sort: 'asc'
          }
        }
      })
      expect('visibleFilters' in parsed.value).toBe(false)
      expect('selectedFilters' in parsed.value).toBe(false)
    })
  })
})
