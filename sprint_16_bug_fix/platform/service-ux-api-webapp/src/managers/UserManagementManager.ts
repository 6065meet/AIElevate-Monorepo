import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import type { DocIdsPayload, DocumentUpdateArray } from '../types/data-service'
import type { UsersByRoleResponse } from '../types/users'
import type { UserDomain } from '../validators/domains/User'

export class UserManagementManager extends BaseEnvironment {
  async getUserManagementData(
    requestId: string,
    userId?: string
  ): Promise<any> {
    try {
      const result = await this.environment.dataService.getDocument(
        'user_management',
        'configuration',
        requestId,
        userId
      )
      return result
    } catch (error) {
      this.logger.error({
        message: 'Error retrieving user management data',
        requestId,
        userId,
        error: error instanceof Error ? error.message : String(error)
      })
      throw error
    }
  }

  async getRoleCounts(): Promise<UserDomain.UserRolesGetResponse> {
    // 1) fetch master list of roles
    const { docs: roleDocs } =
      await this.environment.dataService.getDocuments('roles')

    // 2) run ES terms-agg on users
    const resp = await this.environment.dataService.searchDocuments('users', {
      size: 0,
      aggs: {
        role_counts: {
          terms: { field: 'user.roles.keyword', size: roleDocs.length }
        }
      }
    })

    // 3) build a map from buckets
    const buckets: Record<string, number> = Object.fromEntries(
      resp.aggregations.role_counts.buckets.map(
        (b: { key: any; doc_count: any }) => [b.key, b.doc_count]
      )
    )

    // 4) merge into your Roles[] (zero if missing)
    return roleDocs.map((r: { id: string | number }) => ({
      roleId: r.id,
      userCount: buckets[r.id] ?? 0
    }))
  }
  /**
   * Fetches a page of user IDs for a given role using Elasticsearch 'search_after' cursor pagination.
   * Implements look-ahead (pageSize + 1) to determine if more pages exist.
   */
  async getUsersByRole(
    roleId: string,
    sort: 'asc' | 'desc',
    pageSize: number,
    bookmark?: string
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
    const resp = await this.environment.dataService.searchDocuments(
      'users',
      esQuery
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
    const result: UsersByRoleResponse = { users }
    if (nextBookmark) result.bookmark = nextBookmark
    return result
  }

  async bulkAction(
    action: 'delete',
    body: DocIdsPayload,
    requestId: string,
    userId?: string
  ): Promise<any>

  async bulkAction(
    action: 'update',
    body: DocumentUpdateArray,
    requestId: string,
    userId?: string
  ): Promise<any>

  async bulkAction(
    action: 'delete' | 'update',
    body: DocIdsPayload | DocumentUpdateArray,
    requestId: string,
    userId?: string
  ): Promise<any> {
    let results = {}

    if (action === 'update') {
      const emails = (body as DocumentUpdateArray).map(doc => doc._id)

      this.logger.info({
        message: `Bulk update action initiated`,
        metadata: {
          action,
          requestId,
          userId,
          emails
        }
      })

      results = await this.environment.dataService.bulkPutDocuments(
        'users',
        body as DocumentUpdateArray,
        requestId,
        userId
      )
      return results
    }

    if (action === 'delete') {
      const emails = (body as DocIdsPayload).doc_ids

      this.logger.info({
        message: `Bulk delete action initiated`,
        metadata: {
          action,
          requestId,
          userId,
          emails
        }
      })

      results = await this.environment.dataService.bulkDeleteDocuments(
        'users',
        body as DocIdsPayload,
        requestId,
        userId
      )
      return results
    }

    throw new Error(`Unsupported action: ${action}`)
  }
}
