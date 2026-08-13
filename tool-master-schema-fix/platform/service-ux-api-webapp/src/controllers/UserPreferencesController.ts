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

      if (preferences.length === 0) {
        return null
      }

      // Duplicates can exist for one preference name: the upsert path used to
      // create a new document whenever its lookup raced another write. Keep
      // the most recently written copy and clean up the rest by document id —
      // deleting by name here would also remove the copy being returned.
      const sortedByRecency = [...preferences].sort(
        (a, b) => this._preferenceTimestamp(b) - this._preferenceTimestamp(a)
      )
      const newest = sortedByRecency[0] ?? null

      const staleDocIds = sortedByRecency
        .slice(1)
        .map(pref => pref._id)
        .filter(isDefined)

      if (staleDocIds.length > 0) {
        // fire and forget cleanup of stale duplicates
        this.environment.dataService
          .bulkDeleteDocuments(
            'user_preferences',
            { doc_ids: staleDocIds },
            requestId,
            userId
          )
          .catch(error => {
            this.logger.error({
              message: 'Failed to delete stale duplicate user preferences',
              metadata: {
                preferenceName,
                staleDocIds,
                error: (error as Error).message
              }
            })
          })
      }

      return newest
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

    // Update the existing document in place when one exists. Otherwise write
    // to a deterministic id derived from the user and preference name, so
    // concurrent PUTs that both miss the lookup converge on a single document
    // (last write wins) instead of each creating a duplicate.
    const docId =
      preference?._id ?? this._deterministicDocId(userId, preferenceName)

    try {
      await this.environment.dataService.createOrUpdateDocument(
        'user_preferences',
        docId,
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
   * Deterministic document id for a user's preference, so concurrent creates
   * of the same preference converge on one document.
   */
  private _deterministicDocId(userId: string, preferenceName: string): string {
    return `${userId}__${preferenceName}`
  }

  /**
   * Millisecond timestamp of a preference's last write, for recency ordering.
   * Falls back to created_at, then 0, when timestamps are missing.
   */
  private _preferenceTimestamp(
    preference: UserPreferencesDomain.UserPreference
  ): number {
    const timestamp = preference.updated_at ?? preference.created_at

    if (!timestamp) {
      return 0
    }

    const parsed = new Date(timestamp).getTime()
    return Number.isNaN(parsed) ? 0 : parsed
  }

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
