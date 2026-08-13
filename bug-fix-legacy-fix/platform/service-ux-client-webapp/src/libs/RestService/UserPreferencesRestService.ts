import { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import { UserPreferencesDomain } from '@/library-common-resources/validators/domains/UserPreferences'
import { Endpoint } from '@/src/types/endpoints'
import RestServiceBase from './RestServiceBase'

/**
 * REST service for user preferences-related API operations
 * Provides methods for retrieving, updating, and managing user preferences
 */
export default class UserPreferencesRestService extends RestServiceBase {
  /**
   * Retrieves all preferences for the authenticated user
   */
  async getUserPreferences(): Promise<UserPreferencesDomain.UserPreferencesGetResponse> {
    return this.get({
      endpoint: Endpoint.USER_PREFERENCES,
      responseSchema:
        UserPreferencesDomain.validators.UserPreferencesGetResponseSchema
    })
  }

  /**
   * Retrieves a specific preference by name for the authenticated user
   */
  async getUserPreference(
    preferenceName: string
  ): Promise<UserPreferencesDomain.UserPreferenceGetResponse> {
    return this.get({
      endpoint: Endpoint.USER_PREFERENCE,
      responseSchema:
        UserPreferencesDomain.validators.UserPreferenceGetResponseSchema,
      tokens: { preferenceName }
    })
  }

  /**
   * Updates or creates a specific preference by name for the authenticated user
   */
  async upsertUserPreference(
    preferenceName: string,
    request: UserPreferencesDomain.UserPreferencesUpsertRequest
  ): Promise<CommonDomain.DefaultCreateOrUpdateCommonResponse> {
    return this.put({
      endpoint: Endpoint.USER_PREFERENCE,
      request,
      requestSchema:
        UserPreferencesDomain.validators.UserPreferenceUpsertRequestSchema,
      responseSchema:
        CommonDomain.validators.DefaultCreateOrUpdateCommonResponseSchema,
      tokens: { preferenceName: preferenceName }
    })
  }

  /**
   * Deletes a specific preference by name for the authenticated user
   */
  async deleteUserPreference(
    preferenceName: string
  ): Promise<UserPreferencesDomain.UserPreferenceDeleteResponse> {
    return this.delete({
      endpoint: Endpoint.USER_PREFERENCE,
      responseSchema:
        UserPreferencesDomain.validators.UserPreferenceDeleteResponseSchema,
      tokens: { preferenceName }
    })
  }
}
