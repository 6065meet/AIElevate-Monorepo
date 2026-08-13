import crypto from 'node:crypto'
import { getExceptionMessage } from '@/library-common-resources/errors/exceptions'
import { EmailDigestDomain } from '@/library-common-resources/validators/domains/EmailDigest'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'

type WidgetRequest = {
  key:
    | 'user_activity'
    | 'top_new_denial_claims'
    | 'last_period_at_a_glance'
    | 'key_updates_top_claims_resolved'
    | 'key_updates_top_denial_insights'
    | 'key_updates_policies_changes'
  path: string
  body: EmailDigestDomain.EmailDigestWidgetRequestBody
}

/**
 * Executes email digest runs by generating report data, images, and delivery updates.
 */
export class EmailDigestExecutionService extends BaseEnvironment {
  /**
   * Public API Methods
   */

  /**
   * Executes one scheduler end-to-end and returns delivery status details.
   */
  async executeBySchedulerId(
    schedulerId: string,
    options?: { previewReport?: boolean }
  ): Promise<EmailDigestDomain.EmailDigestExecuteBySchedulerResponse> {
    const previewReport = options?.previewReport ?? false

    this.logger.info({
      message: 'EmailDigestExecutionService: starting execution',
      requestId: 'cron',
      userId: 'system',
      metadata: { schedulerId, previewReport }
    })

    const schedulerDoc = await this.environment.dataService.getDocument(
      this.environment.appConfigEntity.getEsIndex('email_digest_schedulers'),
      schedulerId
    )

    const scheduler =
      EmailDigestDomain.validators.EmailDigestSchedulersSchema.parse(
        schedulerDoc.properties
      )
    const reportId = crypto.randomUUID()
    const accessToken = crypto.randomBytes(24).toString('hex')
    const reportData = await this._fetchWidgetData(
      schedulerId,
      reportId,
      scheduler.report_date_params,
      scheduler.organization_ids ?? []
    )
    const organizationNames = await this._getOrganizationNames(
      scheduler.organization_ids ?? []
    )

    const generatedAt = new Date().toISOString()
    const deleteDate = new Date(
      Date.now() + this.appConfig.reportRetentionDays * 24 * 60 * 60 * 1000
    ).toISOString()

    // Create the report record stub BEFORE capturing the screenshot so that
    // the access_token is already in ES when the webapp renders the report
    // page (Puppeteer navigates to that URL during image generation).
    const reportStub = {
      id: reportId,
      scheduler_id: schedulerId,
      title: scheduler.title,
      frequency: scheduler.frequency,
      image_path: '', // Placeholder, updated after image is generated
      delete_date: deleteDate,
      access_token: accessToken,
      generated_at: generatedAt,
      image_size: 0,
      image_width: 1280,
      image_height: 0,
      recipients_sent_to: [],
      organization_ids: scheduler.organization_ids,
      organization_names: organizationNames,
      report_date_params: scheduler.report_date_params,
      report_data: reportData
    }

    await this.environment.dataService.createOrUpdateDocument(
      this.environment.appConfigEntity.getEsIndex('email_digest_reports'),
      reportId,
      reportStub
    )

    this.logger.info({
      message:
        'EmailDigestExecutionService: report stub persisted (pre-screenshot)',
      requestId: 'cron',
      userId: 'system',
      metadata: { schedulerId, reportId }
    })

    if (previewReport) {
      this.logger.info({
        message:
          'EmailDigestExecutionService: preview execution complete (image/email skipped)',
        requestId: 'cron',
        userId: 'system',
        metadata: { schedulerId, reportId }
      })

      return {
        reportId,
        accessToken,
        deliveryStatus: 'success',
        successfulRecipients: [],
        failedRecipients: []
      }
    }

    const image =
      await this.environment.emailDigestImageService.generateReportImage({
        reportId,
        token: accessToken
      })

    this.logger.info({
      message: 'EmailDigestExecutionService: report image generated',
      requestId: 'cron',
      userId: 'system',
      metadata: {
        schedulerId,
        reportId,
        imagePath: image.imagePath,
        imageSize: image.imageSize
      }
    })

    // Update the report record with image metadata
    const reportRecord = {
      ...reportStub,
      image_path: image.imagePath,
      image_size: image.imageSize,
      image_width: image.imageWidth,
      image_height: image.imageHeight
    }

    await this.environment.dataService.createOrUpdateDocument(
      this.environment.appConfigEntity.getEsIndex('email_digest_reports'),
      reportId,
      reportRecord
    )

    this.logger.info({
      message: 'EmailDigestExecutionService: report record updated with image',
      requestId: 'cron',
      userId: 'system',
      metadata: { schedulerId, reportId }
    })

    const recipients = scheduler.recipients ?? []

    let successfulRecipients: string[] = []
    let failedRecipients: string[] = []

    try {
      const response = await this.environment.fetchClient.post(
        `${this.appConfig.publicApiBaseUrl}/email-digest/email-reports/send`,
        JSON.stringify({
          recipients,
          subject: scheduler.email_subject,
          reportTitle: scheduler.title,
          reportId,
          accessToken
        }),
        {
          headers: this._getEmailDigestRequestHeaders()
        }
      )

      const sendResult =
        EmailDigestDomain.validators.EmailDigestReportsSendEmailResponseSchema.parse(
          response.data
        )

      successfulRecipients = sendResult.successfulRecipients
      failedRecipients = sendResult.failedRecipients
    } catch (error) {
      failedRecipients = [...recipients]
      this.logger.error({
        message:
          'EmailDigestExecutionService: digest email endpoint call failed; marking all recipients as failed',
        requestId: 'cron',
        userId: 'system',
        metadata: { schedulerId, reportId, error: String(error) }
      })
    }

    const deliveryStatus: EmailDigestDomain.EmailDigestExecutionResult['deliveryStatus'] =
      failedRecipients.length === 0
        ? 'success'
        : successfulRecipients.length === 0
          ? 'failure'
          : 'partial_success'

    this.logger.info({
      message: `EmailDigestExecutionService: delivery complete — status: ${deliveryStatus}`,
      requestId: 'cron',
      userId: 'system',
      metadata: {
        schedulerId,
        reportId,
        deliveryStatus,
        successCount: successfulRecipients.length,
        failureCount: failedRecipients.length
      }
    })

    // Update the report record with final delivery info
    await this.environment.dataService.createOrUpdateDocument(
      this.environment.appConfigEntity.getEsIndex('email_digest_reports'),
      reportId,
      {
        ...reportRecord,
        recipients_sent_to: successfulRecipients,
        email_sent_at: new Date().toISOString()
      }
    )

    return { reportId, deliveryStatus, successfulRecipients, failedRecipients }
  }

  /**
   * Private Implementation
   */

  /**
   * Builds outbound headers used for internal API calls made by this service.
   */
  private _getEmailDigestRequestHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json'
    }

    if (this.appConfig.apiWebappKey) {
      headers['x-api-webapp-key'] = this.appConfig.apiWebappKey
    }

    return headers
  }

  /**
   * Normalizes ISO datetime input to a YYYY-MM-DD date string.
   */
  private _toDateOnly(value: string | undefined): string | undefined {
    if (!value) {
      return undefined
    }

    return value.slice(0, 10)
  }

  /**
   * Builds the shared widget payload envelope using scheduler report date settings.
   */
  private _getWidgetPayloadBase(
    reportDateParams: EmailDigestDomain.EmailDigestReportDateParams | undefined,
    organizationIds: string[]
  ): EmailDigestDomain.EmailDigestWidgetPayloadBase | undefined {
    const start = this._toDateOnly(reportDateParams?.report_start_date)
    const end = this._toDateOnly(reportDateParams?.report_end_date)

    if (!start || !end) {
      return undefined
    }

    const payloadBase: EmailDigestDomain.EmailDigestWidgetPayloadBase = {
      dateRange: {
        start,
        end
      }
    }

    if (organizationIds.length > 0) {
      payloadBase.organizationIds = organizationIds
    }

    return payloadBase
  }

  /**
   * Derives an immediately previous comparison range with the same duration.
   */
  private _deriveComparisonDateRange(dateRange: {
    start: string
    end: string
  }): { start: string; end: string } {
    const dayMs = 24 * 60 * 60 * 1000
    const startMs = new Date(`${dateRange.start}T00:00:00Z`).getTime()
    const endMs = new Date(`${dateRange.end}T00:00:00Z`).getTime()
    const rangeDays = Math.floor((endMs - startMs) / dayMs) + 1
    const comparisonEndMs = startMs - dayMs
    const comparisonStartMs = comparisonEndMs - (rangeDays - 1) * dayMs

    const toDateOnly = (epochMs: number) =>
      new Date(epochMs).toISOString().slice(0, 10)

    return {
      start: toDateOnly(comparisonStartMs),
      end: toDateOnly(comparisonEndMs)
    }
  }

  /**
   * Hydrates widget data by calling widget endpoints and collecting successful responses.
   */
  private async _fetchWidgetData(
    schedulerId: string,
    reportId: string,
    reportDateParams: EmailDigestDomain.EmailDigestReportDateParams | undefined,
    organizationIds: string[]
  ): Promise<Record<string, unknown>> {
    const payloadBase = this._getWidgetPayloadBase(
      reportDateParams,
      organizationIds
    )

    if (!payloadBase) {
      this.logger.info({
        message:
          'EmailDigestExecutionService: skipping widget hydration due to missing report_date_params',
        requestId: 'cron',
        userId: 'system',
        metadata: {
          schedulerId,
          reportId,
          hasReportStartDate: Boolean(reportDateParams?.report_start_date),
          hasReportEndDate: Boolean(reportDateParams?.report_end_date)
        }
      })

      return {}
    }

    const comparisonStartDate = this._toDateOnly(
      reportDateParams?.comparison_start_date
    )
    const comparisonEndDate = this._toDateOnly(
      reportDateParams?.comparison_end_date
    )

    const comparisonDateRange =
      comparisonStartDate && comparisonEndDate
        ? {
            start: comparisonStartDate,
            end: comparisonEndDate
          }
        : this._deriveComparisonDateRange(payloadBase.dateRange)

    const requests: WidgetRequest[] = [
      {
        key: 'top_new_denial_claims',
        path: '/email-digest/widgets/top-new-denial-claims',
        body: payloadBase
      },
      {
        key: 'key_updates_top_claims_resolved',
        path: '/email-digest/widgets/key-updates-top-claims-resolved',
        body: payloadBase
      },
      {
        key: 'key_updates_top_denial_insights',
        path: '/email-digest/widgets/key-updates-top-denial-insights',
        body: payloadBase
      },
      {
        key: 'key_updates_policies_changes',
        path: '/email-digest/widgets/key-updates-policies-changes',
        body: payloadBase
      }
    ]

    if (!(comparisonStartDate && comparisonEndDate)) {
      this.logger.info({
        message:
          'EmailDigestExecutionService: comparison date range missing in scheduler, deriving fallback period for comparison widgets',
        requestId: 'cron',
        userId: 'system',
        metadata: {
          schedulerId,
          reportId,
          hasComparisonStartDate: Boolean(
            reportDateParams?.comparison_start_date
          ),
          hasComparisonEndDate: Boolean(reportDateParams?.comparison_end_date)
        }
      })
    }

    requests.push(
      {
        key: 'user_activity',
        path: '/email-digest/widgets/user-activity',
        body: {
          ...payloadBase,
          comparisonDateRange
        }
      },
      {
        key: 'last_period_at_a_glance',
        path: '/email-digest/widgets/last-period-at-a-glance',
        body: {
          ...payloadBase,
          comparisonDateRange
        }
      }
    )

    const reportData: Record<string, unknown> = {}

    await Promise.all(
      requests.map(async request => {
        const url = `${this.appConfig.publicApiBaseUrl}${request.path}`

        try {
          const response = await this.environment.fetchClient.post(
            url,
            JSON.stringify(request.body),
            {
              headers: this._getEmailDigestRequestHeaders()
            }
          )

          reportData[request.key] = response.data
        } catch (error) {
          this.logger.error({
            message:
              'EmailDigestExecutionService: widget hydration failed, continuing with partial report_data',
            requestId: 'cron',
            userId: 'system',
            metadata: {
              schedulerId,
              reportId,
              widgetKey: request.key,
              endpoint: request.path,
              error: getExceptionMessage(error)
            }
          })
        }
      })
    )

    this.logger.info({
      message: 'EmailDigestExecutionService: widget hydration completed',
      requestId: 'cron',
      userId: 'system',
      metadata: {
        schedulerId,
        reportId,
        requestedWidgets: requests.length,
        hydratedWidgets: Object.keys(reportData).length
      }
    })

    return reportData
  }

  /**
   * Resolves organization names from the organizations index for report metadata.
   */
  private async _getOrganizationNames(
    organizationIds: string[]
  ): Promise<string[]> {
    if (organizationIds.length === 0) {
      return []
    }

    const query = {
      size: organizationIds.length,
      _source: ['name', 'properties.name'],
      query: {
        ids: {
          values: organizationIds
        }
      }
    }

    try {
      const results = await this.environment.dataService.searchRawDocuments(
        this.environment.appConfigEntity.getEsIndex('organizations'),
        query
      )

      const organizationNames: string[] = []

      for (const hit of results.hits.hits) {
        const organizationName =
          hit._source?.properties?.name ?? hit._source?.name

        if (typeof organizationName === 'string' && organizationName) {
          organizationNames.push(organizationName)
        }
      }

      organizationNames.sort((a, b) => a.localeCompare(b))

      return organizationNames
    } catch (error) {
      this.logger.error({
        message:
          'EmailDigestExecutionService: failed to resolve organization names for report metadata',
        requestId: 'cron',
        userId: 'system',
        metadata: {
          organizationIds,
          error: getExceptionMessage(error)
        }
      })

      return []
    }
  }
}
