import request from 'supertest'
import {
  createFixture,
  createFixtures
} from '@/library-common-resources/testing/utils'
import { UserPreferencesDomain } from '@/library-common-resources/validators/domains/UserPreferences'
import { TestUtils } from '@/src/lib/tests/TestUtils'

describe('user-preferences routes', () => {
  const testEnvironment = TestUtils.createTestEnvironment()

  beforeEach(() => {
    testEnvironment.logger.level = 'silent'
    testEnvironment.mockClear()
  })

  describe('GET /user_preferences', () => {
    it('success: returns all user preferences', async () => {
      const preferences = createFixtures(
        UserPreferencesDomain.validators.ParsedUserPreferenceSchema
      )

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
      const preference = createFixture(
        UserPreferencesDomain.validators.ParsedUserPreferenceSchema
      )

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

    it('error: returns 404 when preference not found', async () => {
      testEnvironment.spies.userPreferencesController
        .spyFor('getOneParsedUserPreference')
        .mockResolvedValue(null)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .get('/user_preferences/nonexistent')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test-user-id')

      expect(res.status).toBe(404)
      expect(res.body).toMatchObject({
        error: 'User preference not found'
      })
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
        .send({ value: '{"mode":"dark"}' })

      expect(res.status).toBe(200)
      expect(res.body).toEqual(response)
      expect(
        testEnvironment.spies.userPreferencesController.spyFor(
          'upsertUserPreference'
        )
      ).toHaveBeenCalledWith(
        'theme',
        '{"mode":"dark"}',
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
        .send({ value: '{"mode":"dark"}' })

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
