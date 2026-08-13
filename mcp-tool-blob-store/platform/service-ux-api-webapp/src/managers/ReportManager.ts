import { randomBytes } from 'node:crypto'
import type { ReportDomain } from '@/library-common-resources/validators/domains/Report'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'

const REPORT_CONFIG_INDEX = 'report_configs'

export class ReportManager extends BaseEnvironment {
  async createReportConfig(
    input: ReportDomain.ReportCreateRequest,
    requestId?: string,
    userId?: string
  ): Promise<ReportDomain.ReportConfig> {
    try {
      const now = new Date().toISOString()
      // Use cryptographically secure random values
      const id = `report-${randomBytes(8).toString('base64url')}`
      const secretToken = randomBytes(32).toString('base64url')

      const config: ReportDomain.ReportConfig = {
        ...input,
        report_id: id,
        created_at: now,
        updated_at: now,
        secret_token: secretToken,
        report_url: `https://reports.local/view/${id}?token=${secretToken}`
      }

      await this.environment.dataService.createOrUpdateDocument(
        REPORT_CONFIG_INDEX,
        id,
        config,
        requestId,
        userId
      )

      return config
    } catch (error) {
      this.logger.error({
        message: 'Error while creating report config',
        requestId,
        userId,
        metadata: {
          input,
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      })
      throw error
    }
  }

  async getReportConfig(
    id: string,
    requestId?: string,
    userId?: string
  ): Promise<ReportDomain.ReportConfig | null> {
    try {
      this.logger.debug({
        message: 'Attempting to fetch report config',
        requestId,
        userId,
        metadata: {
          reportId: id,
          index: REPORT_CONFIG_INDEX
        }
      })

      const doc = await this.environment.dataService.getDocument(
        REPORT_CONFIG_INDEX,
        id,
        requestId,
        userId
      )

      if (!doc) {
        this.logger.debug({
          message: 'No document found',
          requestId,
          userId,
          metadata: {
            reportId: id,
            index: REPORT_CONFIG_INDEX
          }
        })
        return null
      }

      return doc.properties as ReportDomain.ReportConfig
    } catch (error) {
      if ((error as any)?.response?.status === 404) {
        return null
      }
      this.logger.error({
        message: 'Error while getting report config',
        requestId,
        userId,
        metadata: {
          reportId: id,
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      })
      throw error
    }
  }

  async getAllReportConfigs(
    requestId?: string,
    userId?: string
  ): Promise<ReportDomain.ReportConfig[]> {
    try {
      const response = await this.environment.dataService.getDocuments(
        REPORT_CONFIG_INDEX,
        undefined,
        requestId,
        userId
      )
      return (response?.docs || []).map(
        (doc: any) => doc as ReportDomain.ReportConfig
      )
    } catch (error) {
      this.logger.error({
        message: 'Error while getting all report configs',
        requestId,
        userId,
        metadata: {
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      })
      throw error
    }
  }

  async updateReportConfig(
    id: string,
    updates: ReportDomain.ReportUpdateRequest,
    requestId?: string,
    userId?: string
  ): Promise<ReportDomain.ReportConfig | null> {
    try {
      const existing = await this.getReportConfig(id, requestId, userId)
      if (!existing) return null

      const updated: ReportDomain.ReportConfig = {
        ...existing,
        ...updates,
        updated_at: new Date().toISOString()
      }

      await this.environment.dataService.createOrUpdateDocument(
        REPORT_CONFIG_INDEX,
        id,
        updated,
        requestId,
        userId
      )

      return updated
    } catch (error) {
      this.logger.error({
        message: 'Error while updating report config',
        requestId,
        userId,
        metadata: {
          reportId: id,
          updates,
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      })
      throw error
    }
  }

  async deleteReportConfig(
    id: string,
    requestId?: string,
    userId?: string
  ): Promise<boolean> {
    try {
      await this.environment.dataService.deleteDocument(
        REPORT_CONFIG_INDEX,
        id,
        requestId,
        userId
      )
      return true
    } catch (error) {
      if ((error as any)?.response?.status === 404) {
        return false
      }
      this.logger.error({
        message: 'Error while deleting report config',
        requestId,
        userId,
        metadata: {
          reportId: id,
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      })
      throw error
    }
  }

  async generateReport(
    reportType: string,
    parameters: any,
    requestId: string,
    userId?: string
  ): Promise<any> {
    try {
      // Report generation logic here
      return { reportId: 'report-123', status: 'generated' }
    } catch (error) {
      this.logger.error({
        message: 'Error generating report',
        requestId,
        userId,
        error: error instanceof Error ? error.message : String(error)
      })
      throw error
    }
  }
}
