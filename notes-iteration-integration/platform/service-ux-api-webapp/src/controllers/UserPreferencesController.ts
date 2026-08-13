import {
  NotFoundError,
  ValidationError
} from '@/library-common-resources/errors/exceptions'
import { isDefined } from '@/library-common-resources/utils/predicates'
import type { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import { UserPreferencesDomain } from '@/library-common-resources/validators/domains/UserPreferences'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'

export class UserPreferencesController extends BaseEnvironment {
  /**
   * Retrieve user preferences for the given user.
   */
  async getUserPreferences(
    userId: string,
    requestId?: string
  ): Promise<UserPreferencesDomain.UserPreference[]> {
    try {
      const searchResults = await this.environment.dataService.searchDocuments(
        'user_preferences',
        {
          query: {
            term: {
              user_id: userId
            }
          }
        },
        requestId,
        userId
      )

      return searchResults.parseHits(
        UserPreferencesDomain.validators.UserPreferenceSchema
      )
    } catch (error) {
      // If the index doesn't exist or no results found, return empty array
      if (error instanceof NotFoundError) {
        return []
      }
      throw error
    }
  }

  /**
   * Retrieve and parse user preferences for the given user.
   * Invalid JSON preferences are deleted.
   */
  async getParsedUserPreferences(
    userId: string,
    requestId?: string
  ): Promise<UserPreferencesDomain.ParsedUserPreference[]> {
    const preferences = await this.getUserPreferences(userId, requestId)

    const validParsedPreferences = this._parseUserPreferences(
      preferences,
      userId,
      requestId
    )

    return validParsedPreferences
  }

  /**
   * Retrieve one user preference.
   */
  async getOneUserPreference(
    userId: string,
    preferenceName: string,
    requestId?: string
  ): Promise<UserPreferencesDomain.UserPreference | null> {
    try {
      const searchResults = await this.environment.dataService.searchDocuments(
        'user_preferences',
        {
          query: {
            bool: {
              must: [
                { term: { user_id: userId } },
                { term: { name: preferenceName } }
              ]
            }
          }
        },
        requestId,
        userId
      )

      const preferences = searchResults.parseHits(
        UserPreferencesDomain.validators.UserPreferenceSchema
      )

      // If multiple preferences found, delete duplicates
      if (preferences.length > 1) {
        preferences.slice(1, preferences.length).forEach(pref => {
          // fire and forget query to delete duplicate preference
          this.deleteUserPreference(pref.name, userId, requestId)
        })
      }

      return preferences.pop() || null
    } catch (error) {
      // If the index doesn't exist or no results found, return null
      if (error instanceof NotFoundError) {
        return null
      }
      throw error
    }
  }

  /**
   * Retrieve one user preference.
   */
  async getOneParsedUserPreference(
    userId: string,
    preferenceName: string,
    requestId?: string
  ): Promise<UserPreferencesDomain.ParsedUserPreference | null> {
    const preference = await this.getOneUserPreference(
      userId,
      preferenceName,
      requestId
    )

    if (!preference) {
      return null
    }

    const validParsedPreference = this._parseUserPreferences(
      [preference],
      userId,
      requestId
    )

    return validParsedPreference.pop() || null
  }

  /**
   * Create or update a user preference.
   */
  async upsertUserPreference(
    preferenceName: string,
    preferenceRequest: UserPreferencesDomain.UserPreferencesUpsertRequest,
    userId: string,
    requestId?: string
  ): Promise<CommonDomain.DefaultCreateOrUpdateCommonResponse> {
    // Validate that the name in the request matches the URL parameter
    if (preferenceRequest.name !== preferenceName) {
      throw new ValidationError(
        `Preference name in request body (${preferenceRequest.name}) does not match URL parameter (${preferenceName})`
      )
    }

    // The request is already validated by the schema, use it directly
    const parsedUserPreference = preferenceRequest

    // check if preference exists
    const preference = await this.getOneUserPreference(
      userId,
      preferenceName,
      requestId
    )

    const dateCreated = preference
      ? preference.created_at
      : new Date().toISOString()
    const dateUpdated = new Date().toISOString()

    const finalPreferenceObject: UserPreferencesDomain.UserPreference = {
      user_id: userId,
      name: preferenceName,
      value: JSON.stringify(parsedUserPreference.value),
      created_at: dateCreated,
      updated_at: dateUpdated
    }

    try {
      // create new preference if it does not exist
      if (!preference) {
        await this.environment.dataService.createDocument(
          'user_preferences',
          finalPreferenceObject,
          requestId,
          userId
        )

        return { success: true }
      }

      // update existing preference

      if (!preference?._id) {
        throw new Error('Cannot update preference with unknown ID')
      }

      await this.environment.dataService.createOrUpdateDocument(
        'user_preferences',
        preference._id,
        finalPreferenceObject,
        requestId,
        userId
      )

      return { success: true }
    } catch (e) {
      throw new Error(
        `Failed to upsert user preference: ${(e as Error).message}`
      )
    }
  }

  /**
   * Delete a user preference.
   */
  async deleteUserPreference(
    preferenceName: string,
    userId: string,
    requestId?: string
  ): Promise<CommonDomain.ServiceAiDataDeleteBulkResponse> {
    let searchResults: Awaited<
      ReturnType<typeof this.environment.dataService.searchDocuments>
    >
    try {
      searchResults = await this.environment.dataService.searchDocuments(
        'user_preferences',
        {
          query: {
            bool: {
              must: [
                { term: { user_id: userId } },
                { term: { name: preferenceName } }
              ]
            }
          }
        },
        requestId,
        userId
      )
    } catch (error) {
      // If the index doesn't exist or no results found, return zero deleted
      if (error instanceof NotFoundError) {
        return {
          deleted: 0,
          errors: []
        }
      }
      throw error
    }

    const docIds = searchResults
      .parseHits(UserPreferencesDomain.validators.UserPreferenceSchema)
      .map(pref => pref._id)
      .filter(isDefined)

    if (docIds.length === 0) {
      return {
        deleted: 0,
        errors: []
      }
    }

    try {
      const results = await this.environment.dataService.bulkDeleteDocuments(
        'user_preferences',
        { doc_ids: docIds },
        requestId,
        userId
      )

      return results
    } catch (e) {
      throw new Error(
        `Failed to delete user preference: ${(e as Error).message}`
      )
    }
  }

  /**
   * Private
   */

  /**
   * Parse user preferences and remove invalid JSON preferences.
   */
  private _parseUserPreferences(
    preferences: UserPreferencesDomain.UserPreference[],
    userId: string,
    requestId?: string
  ): UserPreferencesDomain.ParsedUserPreference[] {
    const invalidPreferenceName = new Set<string>()
    const validParsedPreferences: UserPreferencesDomain.ParsedUserPreference[] =
      []

    for (const preference of preferences) {
      const parsedPreference = this._parseUserPreferenceValue(preference)

      // If preference value is invalid JSON, delete the preference
      if (!parsedPreference) {
        // fire and forget query to delete invalid preference
        this.deleteUserPreference(preference.name, userId, requestId)
        invalidPreferenceName.add(preference.name)
        continue
      }

      validParsedPreferences.push(parsedPreference)
    }

    return validParsedPreferences.filter(
      parsedPreference => !invalidPreferenceName.has(parsedPreference.name)
    )
  }

  /**
   * Parse the value of a user preference from JSON string to object which
   * adheres to ParsedUserPreference schema.
   */
  private _parseUserPreferenceValue(
    preference: Pick<UserPreferencesDomain.UserPreference, 'name' | 'value'>
  ): UserPreferencesDomain.ParsedUserPreference | null {
    const safeParsePreferenceValue = (value: string) => {
      try {
        return JSON.parse(value)
      } catch (error) {
        this.logger.error({
          message: 'Failed to parse JSON for user preference',
          metadata: {
            preferenceName: preference.name,
            error: (error as Error).message,
            rawValue: value
          }
        })
        return null
      }
    }

    const results =
      UserPreferencesDomain.validators.ParsedUserPreferenceSchema.safeParse({
        name: preference.name,
        value: safeParsePreferenceValue(preference.value)
      })

    if (!results.success) {
      this.logger.error({
        message: 'Schema validation failed for user preference',
        metadata: {
          preferenceName: preference.name,
          validationErrors: results.error.issues,
          parsedValue: safeParsePreferenceValue(preference.value),
          errorDetails: results.error.flatten()
        }
      })
      return null
    }

    return results.data
  }
}
