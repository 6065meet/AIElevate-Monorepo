import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import {
  validateDocIds,
  validateUpdateDocuments
} from '../lib/routes-helper-functions'
import type { BulkActionResult } from '../types/data-service'
import type { UserDomain } from '../validators/domains/User'

export class UserManagementController extends BaseEnvironment {
  async getUserManagementData(
    requestId: string,
    userId?: string
  ): Promise<any> {
    try {
      const result =
        await this.environment.userManagementManager.getUserManagementData(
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

  async getRoles(
    requestId?: string,
    userId?: string
  ): Promise<UserDomain.UserRolesGetResponse> {
    const result = await this.environment.userManagementManager.getRoleCounts()
    this.logger.info({
      message: 'Fetched roles configuration document',
      requestId,
      userId
    })
    return result
  }

  async getUsersByRole(
    roleId: string,
    sort: 'asc' | 'desc',
    pageSize: number,
    bookmark?: string,
    requestId?: string,
    callerId?: string
  ): Promise<UserDomain.UserRolesPostResponse> {
    const result = await this.environment.userManagementManager.getUsersByRole(
      roleId,
      sort,
      pageSize,
      bookmark
    )
    this.logger.info({
      message: 'Fetched user IDs for role',
      requestId,
      userId: callerId
    })
    return result
  }

  async bulkAction(
    rawAction: unknown,
    rawBody:
      | UserDomain.UsersBulkUpdateRequest
      | UserDomain.UsersBulkDeleteRequest,
    requestId: string,
    userId?: string
  ): Promise<BulkActionResult> {
    try {
      let result: BulkActionResult
      if (rawAction === 'delete') {
        const body = validateDocIds(rawBody)
        result = await this.environment.userManagementManager.bulkAction(
          'delete',
          body,
          requestId,
          userId
        )
      } else if (rawAction === 'update') {
        const body = await validateUpdateDocuments(this.environment, rawBody)
        result = await this.environment.userManagementManager.bulkAction(
          'update',
          body,
          requestId,
          userId
        )
      } else {
        throw new Error(`Invalid action: ${rawAction}`)
      }
      this.logger.info({
        message: `Successful bulk ${rawAction} action`,
        requestId,
        userId
      })
      return result
    } catch (err: unknown) {
      const e = err as Error
      this.logger.error({
        message: `Failed bulk ${rawAction} action`,
        requestId,
        userId,
        error: e.message
      })
      throw new Error(`Failed bulk ${rawAction} action`)
    }
  }
}
