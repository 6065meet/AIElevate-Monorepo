import request from 'supertest'
import { zocker } from 'zocker'
import {
  ALL_STANDARD_CHARGES_FILTER_KEYS,
  CONTRACT_CHARGES_FILTER_KEYS,
  CONTRACT_MODIFIERS_FILTER_KEYS,
  CONTRACT_PROVISIONS_FILTER_KEYS,
  EHR_CONNECTION_FILTER_KEYS,
  ParsedUserPreferenceAllStandardChargesGridFilterSchema,
  ParsedUserPreferenceContractChargesGridFilterSchema,
  ParsedUserPreferenceContractModifiersGridFilterSchema,
  ParsedUserPreferenceContractProvisionsGridFilterSchema,
  ParsedUserPreferenceContractsGridFilterSchema,
  ParsedUserPreferenceEhrConnectionGridFilterSchema,
  ParsedUserPreferenceI18nSchema,
  ParsedUserPreferenceThemeSchema,
  type UserPreferencesDomain
} from '@/library-common-resources/validators/domains/UserPreferences'
import { CONTRACTS_FILTER_KEYS } from '@/library-common-resources/validators/domains/UserPreferences/entities'
import { TestUtils } from '@/src/lib/tests/TestUtils'

// Mapping of grid filter schema to their allowed filter keys
const GRID_FILTER_KEYS_MAP = {
  'grid-filter-state-contracts': CONTRACTS_FILTER_KEYS,
  'grid-filter-state-contract-charges': CONTRACT_CHARGES_FILTER_KEYS,
  'grid-filter-state-all-standard-charges': ALL_STANDARD_CHARGES_FILTER_KEYS,
  'grid-filter-state-contract-modifiers': CONTRACT_MODIFIERS_FILTER_KEYS,
  'grid-filter-state-contract-provisions': CONTRACT_PROVISIONS_FILTER_KEYS,
  'grid-filter-state-ehr-connection': EHR_CONNECTION_FILTER_KEYS
} as const

// All preference schema variants
const ALL_PREFERENCE_SCHEMAS = [
  ParsedUserPreferenceI18nSchema,
  ParsedUserPreferenceThemeSchema,
  ParsedUserPreferenceContractsGridFilterSchema,
  ParsedUserPreferenceContractChargesGridFilterSchema,
  ParsedUserPreferenceAllStandardChargesGridFilterSchema,
  ParsedUserPreferenceContractModifiersGridFilterSchema,
  ParsedUserPreferenceContractProvisionsGridFilterSchema,
  ParsedUserPreferenceEhrConnectionGridFilterSchema
] as const

function generateAllPreferenceTypes(
  seed: number = 123
): UserPreferencesDomain.ParsedUserPreference[] {
  const preferences: UserPreferencesDomain.ParsedUserPreference[] = []

  // Generate one of each type
  ALL_PREFERENCE_SCHEMAS.forEach((schema, index) => {
    const generator = zocker(schema).setSeed(seed + index)
    const preference = generator.generate()

    // For grid filter schemas, replace selectedFilters with valid keys
    if (
      'value' in preference &&
      typeof preference.value === 'object' &&
      preference.value !== null &&
      'selectedFilters' in preference.value &&
      'name' in preference &&
      typeof preference.name === 'string'
    ) {
      const gridName = preference.name as keyof typeof GRID_FILTER_KEYS_MAP
      const allowedKeys = GRID_FILTER_KEYS_MAP[gridName]

      if (allowedKeys) {
        // Generate valid selectedFilters using only allowed keys
        const selectedFilters: Record<string, string[]> = {}

        // Pick a random subset of allowed keys (1-3 keys)
        const numKeys = 1 + (index % Math.min(3, allowedKeys.length))
        for (let i = 0; i < numKeys; i++) {
          const keyIndex = i % allowedKeys.length
          const key = allowedKeys[keyIndex]
          // Generate some sample filter values
          selectedFilters[key] = [`value-${i}-1`, `value-${i}-2`]
        }

        preferences.push({
          ...preference,
          value: {
            ...preference.value,
            selectedFilters
          }
        } as UserPreferencesDomain.ParsedUserPreference)
        return
      }
    }

    preferences.push(preference)
  })

  return preferences
}

describe('user-preferences routes', () => {
  const testEnvironment = TestUtils.createTestEnvironment()

  beforeEach(() => {
    testEnvironment.logger.level = 'silent'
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
})
