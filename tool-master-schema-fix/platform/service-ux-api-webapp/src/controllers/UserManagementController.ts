import { ForbiddenError } from '@/library-common-resources/errors/exceptions'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import {
  validateDocIds,
  validateUpdateDocuments
} from '../lib/routes-helper-functions'
import type { UserDomain } from '../validators/domains/User'

export class UserManagementController extends BaseEnvironment {
  /**
   * Retrieve roles for a user.
   */
  async getRoles(
    requestId?: string,
    userId?: string
  ): Promise<UserDomain.UserRolesGetResponse> {
    // 1) fetch master list of roles
    const { docs: roleDocs } = await this.environment.dataService.getDocuments(
      'roles',
      undefined,
      requestId,
      userId
    )

    // 2) run ES keyed filters-agg on users so each known role gets a stable count
    const roleFilters = Object.fromEntries(
      roleDocs.map((r: { id: string | number }) => [
        String(r.id),
        { term: { 'user.roles.keyword': String(r.id) } }
      ])
    )

    const resp = await this.environment.dataService.searchRawDocuments(
      'users',
      {
        size: 0,
        aggs: {
          role_counts: {
            filters: {
              filters: roleFilters
            }
          }
        }
      },
      requestId,
      userId
    )

    // 3) build a map from keyed buckets
    const buckets =
      (resp.aggregations?.role_counts?.buckets as
        | Record<string, { doc_count?: number }>
        | undefined) ?? {}

    // 4) merge into your Roles[] (zero if missing)
    return roleDocs.map((r: { id: string | number }) => ({
      roleId: r.id,
      userCount: buckets[String(r.id)]?.doc_count ?? 0
    }))
  }

  /**
   * Retrieve users by role ID.
   */
  async getUsersByRole(
    roleId: string,
    sort: 'asc' | 'desc',
    pageSize: number,
    bookmark?: string,
    requestId?: string,
    userId?: string
  ): Promise<UserDomain.UserRolesPostResponse> {
    // 1) Set ES query size to pageSize + 1 for look-ahead
    const realSize = pageSize + 1

    const esQuery: any = {
      size: realSize,
      sort: [{ 'user.email.keyword': { order: sort } }],
      query: { term: { 'user.roles.keyword': roleId } },
      ...(bookmark && { search_after: [bookmark] })
    }

    // 2) Execute Elasticsearch search
    const resp = await this.environment.dataService.searchRawDocuments(
      'users',
      esQuery,
      requestId,
      userId
    )

    // 3) Safely extract hits array
    const hits = Array.isArray(resp.hits?.hits) ? resp.hits.hits : []

    // 4) Determine if there are more documents than pageSize
    const totalHits =
      typeof resp.hits.total === 'number'
        ? resp.hits.total
        : resp.hits.total.value

    // 5) Use look-ahead result to check for more pages
    const hasMore = hits.length > pageSize
    const pageHits = hasMore ? hits.slice(0, pageSize) : hits

    // 6) Map to just the document IDs
    const users = pageHits.map((h: { _id: any }) => h._id)

    // 7) Compute nextBookmark if more pages exist
    let nextBookmark: string | undefined
    if (hasMore) {
      const lastHit = pageHits[pageHits.length - 1]
      if (Array.isArray(lastHit.sort) && lastHit.sort.length > 0) {
        nextBookmark = String(lastHit.sort[0])
      } else {
        nextBookmark = lastHit._id
      }
    }

    // 8) Build response
    const result: UserDomain.UserRolesPostResponse = { users }
    if (nextBookmark) result.bookmark = nextBookmark
    return result
  }

  /**
   * Run a bulk update on user documents.
   */
  async bulkUpdate(
    rawBody: UserDomain.UsersBulkUpdateRequest,
    requestId?: string,
    userId?: string
  ): Promise<UserDomain.UsersBulkUpdateResponse> {
    const body = await validateUpdateDocuments(this.environment, rawBody)

    const result = await this.environment.dataService.bulkPutDocuments(
      'users',
      body,
      requestId,
      userId
    )

    // Derive success from the updated count and errors
    // - When errors exist with some successes: success = count (partial success)
    // - When errors exist with no successes: success = false (complete failure)
    // - When no errors: success = count (may be 0)
    const hasErrors = result.errors && result.errors.length > 0
    const updatedCount = result.updated ?? 0

    let success: boolean | number
    if (hasErrors) {
      // Partial success: some items succeeded despite errors (count > 0)
      // Complete failure: errors exist and nothing succeeded (count = 0)
      success = updatedCount > 0 ? updatedCount : false
    } else {
      // No errors: success is the number of updated items (may be 0)
      success = updatedCount
    }

    return {
      ...result,
      success
    }
  }

  /**
   * Wraps bulkUpdate and, when the new role is not admin, removes the updated
   * emails from any organization's administrators array in ES so stored data
   * stays consistent with the role change.
   */
  async bulkUpdateWithOrgSync(
    rawBody: UserDomain.UsersBulkUpdateRequest,
    requestId?: string,
    userId?: string
  ): Promise<UserDomain.UsersBulkUpdateResponse> {
    const newRoles = rawBody.properties?.roles
    // Only clean up org references when roles are explicitly being set to a
    // non-admin value. If `roles` is absent the update is changing other fields
    // (e.g. active) and we must NOT remove existing admins from organizations.
    const rolesAreBeingSet = newRoles !== undefined
    const isNewRoleAdmin = newRoles?.includes('role_admin') ?? false
    const isRemovingAllRoles = Array.isArray(newRoles) && newRoles.length === 0
    const normalizedActorEmail = userId?.trim().toLowerCase()
    const targetsSignedInUser = normalizedActorEmail
      ? (rawBody.emails ?? []).some(
          email => email.toLowerCase() === normalizedActorEmail
        )
      : false

    if (isRemovingAllRoles && targetsSignedInUser) {
      throw new ForbiddenError(
        'Signed-in users cannot remove their own permissions'
      )
    }

    const response = await this.bulkUpdate(rawBody, requestId, userId)

    // Fire-and-forget: never fail the bulk update response on these follow-up
    // side effects.
    if (rolesAreBeingSet && rawBody.emails?.length) {
      void Promise.allSettled(
        rawBody.emails.map(async email => {
          const normalizedEmail = email.toLowerCase()

          await this.environment.authenticationService.logoutUserByEmail(
            normalizedEmail
          )

          if (!isNewRoleAdmin) {
            await this.environment.organizationsController.removeNonAdminFromOrganizations(
              normalizedEmail,
              requestId,
              userId
            )
          }
        })
      )
    }

    return response
  }

  /**
   * Run a bulk delete on user documents.
   */
  async bulkDelete(
    rawBody: UserDomain.UsersBulkDeleteRequest,
    requestId?: string,
    userId?: string
  ): Promise<UserDomain.UsersBulkDeleteResponse> {
    const body = validateDocIds(rawBody)

    const result = await this.environment.dataService.bulkDeleteDocuments(
      'users',
      body,
      requestId,
      userId
    )

    // Derive success from the deleted count and errors
    // - When errors exist with some successes: success = count (partial success)
    // - When errors exist with no successes: success = false (complete failure)
    // - When no errors: success = count (may be 0)
    const hasErrors = result.errors && result.errors.length > 0
    const deletedCount = result.deleted ?? 0

    let success: boolean | number
    if (hasErrors) {
      // Partial success: some items succeeded despite errors (count > 0)
      // Complete failure: errors exist and nothing succeeded (count = 0)
      success = deletedCount > 0 ? deletedCount : false
    } else {
      // No errors: success is the number of deleted items (may be 0)
      success = deletedCount
    }

    return {
      ...result,
      success
    }
  }

  /**
   * Wraps bulkDelete and removes deleted emails from organization administrators
   * arrays. We don't know roles at bulk-delete time, so we attempt cleanup for
   * all emails — the updateByQuery is a no-op for any that weren't admins.
   */
  async bulkDeleteWithOrgSync(
    rawBody: UserDomain.UsersBulkDeleteRequest,
    requestId?: string,
    userId?: string
  ): Promise<UserDomain.UsersBulkDeleteResponse> {
    const response = await this.bulkDelete(rawBody, requestId, userId)

    const emails = rawBody.emails ?? []
    if (emails.length > 0) {
      void Promise.allSettled(
        emails.map(email =>
          this.environment.organizationsController.removeNonAdminFromOrganizations(
            email.toLowerCase(),
            requestId,
            userId
          )
        )
      )
    }

    return response
  }
}
