import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import type {
  CreateReportConfigRequest,
  UpdateReportConfigRequest
} from '../types/reports'

export class ReportController extends BaseEnvironment {
  async create(
    reqBody: CreateReportConfigRequest,
    requestId: string,
    userId?: string
  ) {
    try {
      return await this.environment.reportManager.createReportConfig(reqBody)
    } catch (e: any) {
      this.logger.error({
        message: 'Create report failed',
        requestId,
        userId,
        error: e.message
      })
      throw e
    }
  }

  async fetchOne(id: string, requestId: string, userId?: string) {
    try {
      return await this.environment.reportManager.getReportConfig(id)
    } catch (e: any) {
      this.logger.error({
        message: 'Fetch report failed',
        requestId,
        userId,
        error: e.message
      })
      throw e
    }
  }

  async fetchAll(requestId: string, userId?: string) {
    try {
      return await this.environment.reportManager.getAllReportConfigs()
    } catch (e: any) {
      this.logger.error({
        message: 'Fetch all reports failed',
        requestId,
        userId,
        error: e.message
      })
      throw e
    }
  }

  async update(
    id: string,
    updates: UpdateReportConfigRequest,
    requestId: string,
    userId?: string
  ) {
    try {
      return await this.environment.reportManager.updateReportConfig(
        id,
        updates
      )
    } catch (e: any) {
      this.logger.error({
        message: 'Update report failed',
        requestId,
        userId,
        error: e.message
      })
      throw e
    }
  }

  async remove(id: string, requestId: string, userId?: string) {
    try {
      return await this.environment.reportManager.deleteReportConfig(id)
    } catch (e: any) {
      this.logger.error({
        message: 'Delete report failed',
        requestId,
        userId,
        error: e.message
      })
      throw e
    }
  }
}
