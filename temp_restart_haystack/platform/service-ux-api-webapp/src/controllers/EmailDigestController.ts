import crypto from 'node:crypto'
import { CronExpressionParser } from 'cron-parser'
import * as cron from 'node-cron'
import { v4 as uuidv4 } from 'uuid'
import {
  getExceptionMessage,
  NotFoundError,
  ValidationError
} from '@/library-common-resources/errors/exceptions'
import { isDefined } from '@/library-common-resources/utils/predicates'
import { ListParamsSearchResults } from '@/library-common-resources/validators/domains/Common/entities/listParams/ListParamsSearchResults'
import { ListParamsToEsQuery } from '@/library-common-resources/validators/domains/Common/entities/listParams/ListParamsToEsQuery'
import { EmailDigestDomain } from '@/library-common-resources/validators/domains/EmailDigest'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { FullDayDateRangeSchema } from '@/library-common-resources/validators/utils/dates'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import { validateEmail } from '@/src/lib/emailValidation'
import { validateOrgId } from '@/src/lib/routes-helper-functions'
import { sendEmailDigestReport } from '@/src/lib/sendGrid'
import {
  ClaimSearchHitSourceSchema,
  LastPeriodAtAGlanceAggregationsSchema,
  TopDenialInsightsAggregationsSchema
} from '@/src/schemas/elasticSearch'

export class EmailDigestController extends BaseEnvironment {
  private _widgetDateFieldNamePromise?: Promise<string>

  /**
   * Public API Methods
   */

  /**
   * Retrieve schedulers with pagination, filtering, and sorting.
   */
  async getSchedulers(
    listParams: EmailDigestDomain.EmailDigestSchedulersGetListParams,
    userContext: UserDomain.UserContext
  ): Promise<EmailDigestDomain.EmailDigestSchedulersGetResponse> {
    const esQuery = ListParamsToEsQuery.extractAll(listParams)
    const previewPrefix = 'PREVIEW - '

    const schedulerQuery = {
      ...esQuery,
      query: {
        bool: {
          must: [esQuery.query],
          must_not: [
            {
              bool: {
                should: [
                  { term: { preview: { value: true } } },
                  { term: { preview: { value: 'true' } } },
                  { prefix: { title: previewPrefix } },
                  { prefix: { email_subject: previewPrefix } }
                ],
                minimum_should_match: 1
              }
            }
          ]
        }
      }
    }

    const rawResults = await this.environment.dataService.searchRawDocuments(
      this.appConfigEntity.getEsIndex('email_digest_schedulers'),
      schedulerQuery,
      userContext.requestId,
      userContext.userId
    )

    const searchResults = new ListParamsSearchResults(rawResults, listParams)

    return searchResults.parseHitsWithMetadata<EmailDigestDomain.EmailDigestSchedulersGetResponse>(
      EmailDigestDomain.validators.EmailDigestSchedulersSchema,
      {
        strategy: 'filter'
      }
    )
  }

  /**
   * Retrieve a single scheduler by ID.
   */
  async getScheduler(
    schedulerId: string,
    userContext: UserDomain.UserContext
  ): Promise<EmailDigestDomain.EmailDigestSchedulers> {
    const existing = await this.environment.dataService
      .getDocument(
        this.appConfigEntity.getEsIndex('email_digest_schedulers'),
        schedulerId,
        userContext.requestId,
        userContext.userId
      )
      .catch(error => {
        if (error instanceof NotFoundError) {
          throw new NotFoundError(`Scheduler with ID ${schedulerId} not found`)
        }
        throw error
      })

    if (!existing?.properties) {
      throw new NotFoundError(`Scheduler with ID ${schedulerId} not found`)
    }

    const scheduler =
      EmailDigestDomain.validators.EmailDigestSchedulersSchema.parse(
        existing.properties
      )

    return scheduler
  }

  /**
   * Create a new email digest scheduler.
   * Computes and validates crontab expression from frequency and start_on fields.
   */
  async createScheduler(
    body: EmailDigestDomain.EmailDigestSchedulersCreateRequest,
    userContext: UserDomain.UserContext,
    options?: { preview?: boolean }
  ): Promise<EmailDigestDomain.EmailDigestSchedulers> {
    // Validate organization Ids or hydrate all if empty
    body.organization_ids = await validateOrgId(
      this.environment,
      body.organization_ids
    )

    // Validate email addresses
    this._validateEmailAddresses(body.recipients)

    // Validate custom frequency fields if applicable
    this._validateCustomFrequencyFields(
      body.frequency,
      body.custom_days,
      body.custom_monthly_pattern,
      body.custom_interval,
      body.custom_unit
    )

    // Generate UUID for the new scheduler
    const schedulerId = uuidv4()
    const timezone = body.timezone || 'UTC'

    // Compute crontab expression from frequency and start_on
    const crontab = this._computeCrontab(
      body.frequency,

      body.start_on,
      timezone,
      body.custom_days,
      body.custom_monthly_pattern
    )

    // Validate the computed crontab
    if (!cron.validate(crontab)) {
      throw new ValidationError(
        `Invalid crontab expression computed: ${crontab}`
      )
    }

    // Compute recipients count
    const recipientsCount = body.recipients.length

    // Compute next send date from crontab
    const nextSendDate = this._computeNextSendDate(crontab, timezone)
    const reportDateParams = EmailDigestDomain.calculateReportDateParams({
      scheduler: {
        frequency: body.frequency,
        custom_interval: body.custom_interval,
        custom_unit: body.custom_unit
      },
      nextSendDate
    })

    // Build complete scheduler entity
    const schedulerData: EmailDigestDomain.EmailDigestSchedulers = {
      ...body,
      preview: options?.preview ?? false,
      id: schedulerId,
      crontab,
      recipients_count: recipientsCount,
      // Inactive schedulers have no scheduled run, so omit next_send_date to
      // avoid polluting sort order in the scheduler list.
      next_send_date: body.status === 'inactive' ? undefined : nextSendDate,
      report_date_params: reportDateParams
    }

    // Validate with schema
    const validatedScheduler =
      EmailDigestDomain.validators.EmailDigestSchedulersSchema.parse(
        schedulerData
      )

    // Create document in Elasticsearch
    try {
      await this.environment.dataService.createOrUpdateDocument(
        this.appConfigEntity.getEsIndex('email_digest_schedulers'),
        schedulerId,
        validatedScheduler,
        userContext.requestId,
        userContext.userId
      )

      this.logger.info({
        message: 'Successfully created email digest scheduler',
        requestId: userContext.requestId,
        userId: userContext.userId,
        metadata: {
          schedulerId,
          title: validatedScheduler.title,
          frequency: validatedScheduler.frequency,
          crontab: validatedScheduler.crontab
        }
      })

      return validatedScheduler
    } catch (error) {
      this.logger.error({
        message: 'Failed to create email digest scheduler in ES',
        requestId: userContext.requestId,
        userId: userContext.userId,
        metadata: {
          schedulerId,
          error: getExceptionMessage(error)
        }
      })
      throw error
    }
  }

  /**
   * Create an inactive preview scheduler and execute report generation in preview mode.
   */
  async createSchedulerPreview(
    body: EmailDigestDomain.EmailDigestSchedulersCreateRequest,
    userContext: UserDomain.UserContext
  ): Promise<EmailDigestDomain.EmailDigestSchedulerPreviewResponse> {
    const previewBody: EmailDigestDomain.EmailDigestSchedulersCreateRequest = {
      ...body,
      title: this._withPreviewPrefix(body.title),
      email_subject: this._withPreviewPrefix(body.email_subject),
      status: 'inactive'
    }

    const scheduler = await this.createScheduler(previewBody, userContext, {
      preview: true
    })

    const executeResponse = await this.environment.fetchClient.post(
      `${this.appConfig.pdfGeneratorURL}/email-digest-reports/execute/${scheduler.id}`,
      JSON.stringify({ previewReport: true }),
      {
        headers: this._getReportGeneratorRequestHeaders()
      }
    )

    const executeResult =
      EmailDigestDomain.validators.EmailDigestExecuteBySchedulerResponseSchema.parse(
        executeResponse.data
      )

    if (!executeResult.accessToken) {
      throw new ValidationError(
        'Preview execution did not return required access token'
      )
    }

    return {
      reportId: executeResult.reportId,
      accessToken: executeResult.accessToken
    }
  }

  /**
   * Update an existing email digest scheduler.
   * Recomputes crontab if frequency or start_on are updated.
   */
  async updateScheduler(
    schedulerId: string,
    body: EmailDigestDomain.EmailDigestSchedulersUpdateRequest,
    userContext: UserDomain.UserContext
  ): Promise<EmailDigestDomain.EmailDigestSchedulers> {
    // Fetch existing scheduler to ensure it exists
    const existingScheduler = await this.getScheduler(schedulerId, userContext)

    // Validate email addresses if being updated
    if (body.recipients) {
      this._validateEmailAddresses(body.recipients)
    }
    // Validate organization Ids or hydrate all if empty
    if (body.organization_ids) {
      body.organization_ids = await validateOrgId(
        this.environment,
        body.organization_ids
      )
    }

    // Merge partial updates with existing data
    const updatedSchedulerData = {
      ...existingScheduler,
      ...body,
      id: schedulerId // Ensure ID cannot be changed
    }

    // Tracks legacy custom fields that must be explicitly removed from persisted ES documents.
    this._normalizeCustomFrequencyFieldsForUpdate(updatedSchedulerData, body)
    const staleCustomFieldsToRemove = this._getRemovedCustomFields(
      existingScheduler,
      updatedSchedulerData
    )

    // Validate custom frequency fields if applicable
    this._validateCustomFrequencyFields(
      updatedSchedulerData.frequency,
      updatedSchedulerData.custom_days,
      updatedSchedulerData.custom_monthly_pattern,
      updatedSchedulerData.custom_interval,
      updatedSchedulerData.custom_unit
    )

    // Recompute crontab if EITHER frequency OR start_on changed, OR custom fields changed
    // (crontab depends on these values, so changing any requires recomputation)
    const frequencyChanged =
      body.frequency && body.frequency !== existingScheduler.frequency
    const startOnChanged =
      body.start_on && body.start_on !== existingScheduler.start_on
    const timezoneChanged =
      body.timezone && body.timezone !== existingScheduler.timezone
    const customDaysChanged =
      body.custom_days &&
      JSON.stringify(body.custom_days) !==
        JSON.stringify(existingScheduler.custom_days)
    const customMonthlyPatternChanged =
      body.custom_monthly_pattern &&
      body.custom_monthly_pattern !== existingScheduler.custom_monthly_pattern
    // Note: custom_interval and custom_unit are persisted but do not currently
    // affect cron generation (standard 5-field crontab cannot express arbitrary
    // repeat intervals). They are included here so that if interval-aware
    // scheduling is added in the future, the change detection is already in place.
    const customIntervalChanged =
      isDefined(body.custom_interval) &&
      body.custom_interval !== existingScheduler.custom_interval
    const customUnitChanged =
      isDefined(body.custom_unit) &&
      body.custom_unit !== existingScheduler.custom_unit

    if (
      frequencyChanged ||
      startOnChanged ||
      timezoneChanged ||
      customDaysChanged ||
      customMonthlyPatternChanged ||
      customIntervalChanged ||
      customUnitChanged
    ) {
      const timezone = updatedSchedulerData.timezone || 'UTC'
      updatedSchedulerData.crontab = this._computeCrontab(
        updatedSchedulerData.frequency,
        updatedSchedulerData.start_on,
        timezone,
        updatedSchedulerData.custom_days,
        updatedSchedulerData.custom_monthly_pattern
      )

      // Validate the computed crontab
      if (!cron.validate(updatedSchedulerData.crontab)) {
        throw new ValidationError(
          `Invalid crontab expression computed: ${updatedSchedulerData.crontab}`
        )
      }

      // Recompute next send date when crontab changes
      updatedSchedulerData.next_send_date = this._computeNextSendDate(
        updatedSchedulerData.crontab,
        timezone
      )

      updatedSchedulerData.report_date_params =
        EmailDigestDomain.calculateReportDateParams({
          scheduler: {
            frequency: updatedSchedulerData.frequency,
            custom_interval: updatedSchedulerData.custom_interval,
            custom_unit: updatedSchedulerData.custom_unit
          },
          previousReportDateParams: existingScheduler.report_date_params,
          previousDateSent: existingScheduler.last_report_results?.date_sent,
          nextSendDate: updatedSchedulerData.next_send_date
        })
    }

    // Sync next_send_date with the resulting status:
    // - inactive/error schedulers should never carry a next_send_date (would pollute sort order)
    // - activating a previously-inactive scheduler without changing crontab fields
    //   requires computing next_send_date from the existing crontab
    const shouldRemoveNextSendDate =
      updatedSchedulerData.status === 'inactive' ||
      updatedSchedulerData.status === 'error'
    if (shouldRemoveNextSendDate) {
      delete updatedSchedulerData.next_send_date
    } else if (!updatedSchedulerData.next_send_date) {
      const tz = updatedSchedulerData.timezone || 'UTC'
      updatedSchedulerData.next_send_date = this._computeNextSendDate(
        updatedSchedulerData.crontab,
        tz
      )
    }

    // Recompute recipients count if recipients changed
    if (body.recipients) {
      updatedSchedulerData.recipients_count = body.recipients.length
    }

    // Validate with schema
    const validatedScheduler =
      EmailDigestDomain.validators.EmailDigestSchedulersSchema.parse(
        updatedSchedulerData
      )

    // Update document in Elasticsearch
    await this.environment.dataService.createOrUpdateDocument(
      this.appConfigEntity.getEsIndex('email_digest_schedulers'),
      schedulerId,
      validatedScheduler,
      userContext.requestId,
      userContext.userId
    )

    const fieldsToRemove: string[] = [...staleCustomFieldsToRemove]
    if (shouldRemoveNextSendDate) {
      fieldsToRemove.push('next_send_date')
    }
    if (fieldsToRemove.length > 0) {
      await this._removeFieldsFromStoredScheduler(
        schedulerId,
        fieldsToRemove,
        userContext
      )
    }

    this.logger.info({
      message: 'Successfully updated email digest scheduler',
      requestId: userContext.requestId,
      userId: userContext.userId,
      metadata: {
        schedulerId,
        title: validatedScheduler.title,
        updatedFields: Object.keys(body)
      }
    })

    return validatedScheduler
  }

  /**
   * Delete an email digest scheduler.
   */
  async deleteScheduler(
    schedulerId: string,
    userContext: UserDomain.UserContext
  ): Promise<{ message: string }> {
    // Verify scheduler exists
    await this.getScheduler(schedulerId, userContext)

    // Delete from Elasticsearch
    await this.environment.dataService.deleteDocument(
      this.appConfigEntity.getEsIndex('email_digest_schedulers'),
      schedulerId,
      userContext.requestId,
      userContext.userId
    )

    this.logger.info({
      message: 'Successfully deleted email digest scheduler',
      requestId: userContext.requestId,
      userId: userContext.userId,
      metadata: { schedulerId }
    })

    return { message: `Scheduler ${schedulerId} deleted successfully` }
  }

  /**
   * Remove a deleted organization from all schedulers that reference it.
   * If a scheduler is left without organizations, mark it as error.
   */
  async removeOrganizationFromSchedulers(
    orgId: string,
    userContext: UserDomain.UserContext
  ): Promise<void> {
    const result = await this.environment.dataService.updateByQueryDocuments(
      this.appConfigEntity.getEsIndex('email_digest_schedulers'),
      {
        query: {
          term: {
            organization_ids: orgId
          }
        },
        script: {
          source: `
            if (ctx._source.organization_ids == null) {
              return;
            }

            def remainingOrganizationIds = [];
            for (def existingOrgId : ctx._source.organization_ids) {
              if (existingOrgId != params.orgId) {
                remainingOrganizationIds.add(existingOrgId);
              }
            }

            ctx._source.organization_ids = remainingOrganizationIds;

            if (remainingOrganizationIds.size() == 0) {
              ctx._source.status = params.errorStatus;
              ctx._source.remove(params.nextSendDateField);
            }
          `,
          params: {
            orgId,
            errorStatus: 'error',
            nextSendDateField: 'next_send_date'
          }
        }
      },
      userContext.requestId,
      userContext.userId
    )

    this.logger.info({
      message: 'Removed deleted organization from email digest schedulers',
      requestId: userContext.requestId,
      userId: userContext.userId,
      metadata: {
        orgId,
        updatedSchedulers: result.updated
      }
    })
  }

  /**
   * Returns user-activity widget data.
   */
  async getWidgetUserActivity(
    body: EmailDigestDomain.EmailDigestWidgetUserActivityRequest
  ): Promise<EmailDigestDomain.EmailDigestWidgetUserActivityResponse> {
    const organizationIds = await validateOrgId(
      this.environment,
      body.organizationIds
    )

    const currentPeriod = FullDayDateRangeSchema.parse(body.dateRange)
    const previousPeriod = FullDayDateRangeSchema.parse(
      body.comparisonDateRange
    )

    const [currentCounts, previousCounts] = await Promise.all([
      this._getUserActivityCounts(organizationIds, currentPeriod),
      this._getUserActivityCounts(organizationIds, previousPeriod)
    ])

    if (currentCounts.totalHits !== null && currentCounts.totalHits === 0) {
      return EmailDigestDomain.validators.EmailDigestWidgetUserActivityResponseSchema.parse(
        {
          data: null
        }
      )
    }

    return EmailDigestDomain.validators.EmailDigestWidgetUserActivityResponseSchema.parse(
      {
        data: {
          user_login: {
            count: currentCounts.user_login,
            trends: this._computeTrend(
              currentCounts.user_login,
              previousCounts.user_login
            )
          },
          claims_viewed: {
            count: currentCounts.claims_viewed,
            trends: this._computeTrend(
              currentCounts.claims_viewed,
              previousCounts.claims_viewed
            )
          },
          file_837_downloaded: {
            count: currentCounts.file_837_downloaded,
            trends: this._computeTrend(
              currentCounts.file_837_downloaded,
              previousCounts.file_837_downloaded
            )
          }
        }
      }
    )
  }

  /**
   * Returns top new denial claims widget data.
   */
  async getWidgetTopNewDenialClaims(
    body: EmailDigestDomain.EmailDigestWidgetTopNewDenialClaimsRequest
  ): Promise<EmailDigestDomain.EmailDigestWidgetTopNewDenialClaimsResponse> {
    const organizationIds = await validateOrgId(
      this.environment,
      body.organizationIds
    )
    const fullDayDateRange = FullDayDateRangeSchema.parse(body.dateRange)
    const dateFieldName = await this._getWidgetDateFieldName()

    const query = {
      size: 5,
      _source: [
        'id',
        'claim_id',
        'internal_claim_id',
        'service_totals.potential_amount',
        'services.adjustments.carc_code',
        'services.adjustments.rarc_code'
      ],
      query: {
        bool: {
          filter: [
            {
              terms: {
                organization_id: organizationIds
              }
            },
            {
              range: {
                [dateFieldName]: {
                  gte: fullDayDateRange.start,
                  lte: fullDayDateRange.end
                }
              }
            },
            {
              nested: {
                path: 'services',
                query: {
                  bool: {
                    filter: [
                      {
                        range: {
                          'services.payment.denied_amount': {
                            gt: 0
                          }
                        }
                      }
                    ]
                  }
                }
              }
            }
          ]
        }
      },
      sort: [
        { 'service_totals.potential_amount': { order: 'desc' } },
        { id: { order: 'asc' } }
      ]
    }

    const searchResults = await this.environment.dataService.searchRawDocuments(
      this.appConfigEntity.getEsIndex('claims'),
      query
    )

    const totalHits = this._getTotalHits(searchResults.hits?.total)
    if (totalHits !== null && totalHits === 0) {
      return EmailDigestDomain.validators.EmailDigestWidgetTopNewDenialClaimsResponseSchema.parse(
        {
          data: null
        }
      )
    }

    const data = searchResults.hits.hits.map(hit => {
      const source = ClaimSearchHitSourceSchema.parse(hit._source ?? {})

      const rawCodes = (source.services ?? []).flatMap(service =>
        (service.adjustments ?? []).flatMap(adjustment => [
          adjustment.carc_code,
          adjustment.rarc_code
        ])
      )

      const uniqueCodes = [...new Set(rawCodes)]
        .filter(
          (code): code is string =>
            typeof code === 'string' && code.trim().length > 0
        )
        .map(code => ({ code }))

      const toNumber = (value: number | string | undefined): number => {
        if (typeof value === 'number' && Number.isFinite(value)) {
          return value
        }

        if (typeof value === 'string' && value.trim().length > 0) {
          const parsed = Number(value)
          if (Number.isFinite(parsed)) {
            return parsed
          }
        }

        return 0
      }

      const claimId = toNumber(source.claim_id ?? source.id)
      const internalClaimId = toNumber(
        source.internal_claim_id ?? source.claim_id ?? source.id
      )

      return {
        potential_revenue: toNumber(source.service_totals?.potential_amount),
        claim_id: claimId,
        internal_claim_id: internalClaimId,
        denial_codes: uniqueCodes
      }
    })

    return EmailDigestDomain.validators.EmailDigestWidgetTopNewDenialClaimsResponseSchema.parse(
      {
        data
      }
    )
  }

  /**
   * Returns last period at a glance widget data.
   */
  async getWidgetLastPeriodAtAGlance(
    body: EmailDigestDomain.EmailDigestWidgetLastPeriodAtAGlanceRequest
  ): Promise<EmailDigestDomain.EmailDigestWidgetLastPeriodAtAGlanceResponse> {
    const organizationIds = await validateOrgId(
      this.environment,
      body.organizationIds
    )

    const currentPeriod = FullDayDateRangeSchema.parse(body.dateRange)
    const previousPeriod = FullDayDateRangeSchema.parse(
      body.comparisonDateRange
    )
    const dateFieldName = await this._getWidgetDateFieldName()
    const currentPeriodBucketInterval: 'day' | 'hour' =
      this._countInclusiveDays(currentPeriod.start, currentPeriod.end) === 1
        ? 'hour'
        : 'day'

    const [currentMetrics, previousMetrics] = await Promise.all([
      this._getLastPeriodAtAGlanceMetrics(
        organizationIds,
        currentPeriod,
        dateFieldName,
        true,
        currentPeriodBucketInterval
      ),
      this._getLastPeriodAtAGlanceMetrics(
        organizationIds,
        previousPeriod,
        dateFieldName,
        false
      )
    ])

    if (currentMetrics.totalHits !== null && currentMetrics.totalHits === 0) {
      return EmailDigestDomain.validators.EmailDigestWidgetLastPeriodAtAGlanceResponseSchema.parse(
        {
          data: null
        }
      )
    }

    const currentDays = this._countInclusiveDays(
      currentPeriod.start,
      currentPeriod.end
    )
    const previousDays = this._countInclusiveDays(
      previousPeriod.start,
      previousPeriod.end
    )

    const currentAverageDenials =
      currentDays > 0 ? currentMetrics.deniedClaims / currentDays : 0
    const previousAverageDenials =
      previousDays > 0 ? previousMetrics.deniedClaims / previousDays : 0

    return EmailDigestDomain.validators.EmailDigestWidgetLastPeriodAtAGlanceResponseSchema.parse(
      {
        data: {
          points: currentMetrics.points,
          revenue_recovered: {
            value: this._round(currentMetrics.revenueRecovered),
            trend: this._computeTrend(
              currentMetrics.revenueRecovered,
              previousMetrics.revenueRecovered
            )
          },
          claims_resolved: {
            value: currentMetrics.claimsResolved,
            trend: this._computeTrend(
              currentMetrics.claimsResolved,
              previousMetrics.claimsResolved
            )
          },
          average_denials_per_day: {
            value: this._round(currentAverageDenials),
            trend: this._computeTrend(
              currentAverageDenials,
              previousAverageDenials
            )
          }
        }
      }
    )
  }

  /**
   * Returns key updates top claims resolved widget data.
   */
  async getWidgetKeyUpdatesTopClaimsResolved(
    body: EmailDigestDomain.EmailDigestWidgetKeyUpdatesTopClaimsResolvedRequest
  ): Promise<EmailDigestDomain.EmailDigestWidgetKeyUpdatesTopClaimsResolvedResponse> {
    const organizationIds = await validateOrgId(
      this.environment,
      body.organizationIds
    )

    const fullDayDateRange = FullDayDateRangeSchema.parse(body.dateRange)
    const dateFieldName = await this._getWidgetDateFieldName()

    const query = {
      size: 3,
      _source: [
        'id',
        'claim_id',
        'service_totals.paid_amount',
        'services.adjustments.carc_code',
        'services.adjustments.rarc_code'
      ],
      query: {
        bool: {
          filter: [
            {
              terms: {
                organization_id: organizationIds
              }
            },
            {
              range: {
                [dateFieldName]: {
                  gte: fullDayDateRange.start,
                  lte: fullDayDateRange.end
                }
              }
            },
            {
              term: {
                status: 'complete'
              }
            },
            {
              range: {
                'service_totals.denied_amount': {
                  gt: 0
                }
              }
            },
            {
              range: {
                'service_totals.paid_amount': {
                  gt: 0
                }
              }
            }
          ]
        }
      },
      sort: [
        { 'service_totals.paid_amount': { order: 'desc' } },
        { id: { order: 'asc' } }
      ],
      aggs: {
        total_recovered_amount: {
          sum: {
            field: 'service_totals.paid_amount'
          }
        }
      }
    }

    const searchResults = await this.environment.dataService.searchRawDocuments(
      this.appConfigEntity.getEsIndex('claims'),
      query
    )
    const totalHits = this._getTotalHits(searchResults.hits?.total)

    if (totalHits !== null && totalHits === 0) {
      return EmailDigestDomain.validators.EmailDigestWidgetKeyUpdatesTopClaimsResolvedResponseSchema.parse(
        {
          data: null
        }
      )
    }

    const toNumber = (value: number | string | undefined): number => {
      if (typeof value === 'number' && Number.isFinite(value)) {
        return value
      }

      if (typeof value === 'string' && value.trim().length > 0) {
        const parsed = Number(value)
        if (Number.isFinite(parsed)) {
          return parsed
        }
      }

      return 0
    }

    const topClaimsResolved = searchResults.hits.hits.map(hit => {
      const source = ClaimSearchHitSourceSchema.parse(hit._source ?? {})

      const rawCodes = (source.services ?? []).flatMap(service =>
        (service.adjustments ?? []).flatMap(adjustment => [
          adjustment.carc_code,
          adjustment.rarc_code
        ])
      )

      const denialCodes = [...new Set(rawCodes)].filter(
        (code): code is string =>
          typeof code === 'string' && code.trim().length > 0
      )

      return {
        claim_id: toNumber(source.claim_id ?? source.id),
        denial_codes: denialCodes,
        revenue: toNumber(source.service_totals?.paid_amount)
      }
    })

    const totalRecoveredAmount =
      typeof searchResults.aggregations?.total_recovered_amount?.value ===
        'number' &&
      Number.isFinite(searchResults.aggregations.total_recovered_amount.value)
        ? searchResults.aggregations.total_recovered_amount.value
        : 0

    return EmailDigestDomain.validators.EmailDigestWidgetKeyUpdatesTopClaimsResolvedResponseSchema.parse(
      {
        data: {
          total_recovered_amount: totalRecoveredAmount,
          top_claims_resolved: topClaimsResolved
        }
      }
    )
  }

  /**
   * Returns key updates top denial insights widget data.
   */
  async getWidgetKeyUpdatesTopDenialInsights(
    body: EmailDigestDomain.EmailDigestWidgetKeyUpdatesTopDenialInsightsRequest
  ): Promise<EmailDigestDomain.EmailDigestWidgetKeyUpdatesTopDenialInsightsResponse> {
    const organizationIds = await validateOrgId(
      this.environment,
      body.organizationIds
    )
    const fullDayDateRange = FullDayDateRangeSchema.parse(body.dateRange)
    const dateFieldName = await this._getWidgetDateFieldName()

    const query = {
      size: 0,
      query: {
        bool: {
          filter: [
            {
              terms: {
                organization_id: organizationIds
              }
            },
            {
              range: {
                [dateFieldName]: {
                  gte: fullDayDateRange.start,
                  lte: fullDayDateRange.end
                }
              }
            },
            {
              range: {
                'service_totals.denied_amount': {
                  gt: 0
                }
              }
            }
          ]
        }
      },
      aggs: {
        total_denials: {
          value_count: {
            field: 'id'
          }
        },
        top_payer_valid: {
          filter: {
            bool: {
              must: [
                { exists: { field: 'payer.id' } },
                { exists: { field: 'payer.name' } }
              ],
              must_not: [
                { term: { 'payer.id': '' } },
                { term: { 'payer.name': '' } }
              ]
            }
          },
          aggs: {
            top_payer: {
              terms: {
                field: 'payer.id',
                size: 1
              },
              aggs: {
                payer_name: {
                  terms: {
                    field: 'payer.name',
                    size: 1
                  }
                }
              }
            }
          }
        },
        services_nested: {
          nested: {
            path: 'services'
          },
          aggs: {
            adjustments_nested: {
              nested: {
                path: 'services.adjustments'
              },
              aggs: {
                carc_codes: {
                  terms: {
                    field: 'services.adjustments.carc_code',
                    size: 1,
                    missing: ''
                  }
                },
                rarc_codes: {
                  terms: {
                    field: 'services.adjustments.rarc_code',
                    size: 1,
                    missing: ''
                  }
                }
              }
            }
          }
        }
      }
    }

    const searchResults = await this.environment.dataService.searchRawDocuments(
      this.appConfigEntity.getEsIndex('claims'),
      query
    )

    const totalHits = this._getTotalHits(searchResults.hits?.total)
    if (totalHits !== null && totalHits === 0) {
      return EmailDigestDomain.validators.EmailDigestWidgetKeyUpdatesTopDenialInsightsResponseSchema.parse(
        {
          data: null
        }
      )
    }

    const toNumber = (value: number | string | undefined): number => {
      if (typeof value === 'number' && Number.isFinite(value)) {
        return value
      }

      if (typeof value === 'string' && value.trim().length > 0) {
        const parsed = Number(value)
        if (Number.isFinite(parsed)) {
          return parsed
        }
      }

      return 0
    }

    const aggregations = TopDenialInsightsAggregationsSchema.parse(
      searchResults.aggregations ?? {}
    )

    const topPayerBucket = aggregations.top_payer_valid?.top_payer?.buckets?.[0]
    const topPayerId =
      typeof topPayerBucket?.key === 'string' &&
      topPayerBucket.key.trim().length > 0
        ? topPayerBucket.key
        : null
    const topPayerNameCandidate = topPayerBucket?.payer_name?.buckets?.[0]?.key
    const topPayerName =
      typeof topPayerNameCandidate === 'string' &&
      topPayerNameCandidate.trim().length > 0
        ? topPayerNameCandidate
        : null

    const payerWithMostDeniedClaims =
      topPayerId && topPayerName
        ? {
            payer_id: toNumber(topPayerId),
            payer_name: topPayerName,
            // TODO: replace payer_logo placeholder with real logo URL once payer logo data source is available.
            payer_logo: topPayerId
          }
        : null

    const topCarc =
      aggregations.services_nested?.adjustments_nested?.carc_codes?.buckets?.find(
        bucket =>
          typeof bucket.key === 'string' &&
          bucket.key.trim().length > 0 &&
          (bucket.doc_count ?? 0) > 0
      )
    const topRarc =
      aggregations.services_nested?.adjustments_nested?.rarc_codes?.buckets?.find(
        bucket =>
          typeof bucket.key === 'string' &&
          bucket.key.trim().length > 0 &&
          (bucket.doc_count ?? 0) > 0
      )

    const topCode = (() => {
      if (!topCarc && !topRarc) {
        return 'UNKNOWN'
      }

      if (!topCarc) {
        return topRarc?.key ?? 'UNKNOWN'
      }

      if (!topRarc) {
        return topCarc.key ?? 'UNKNOWN'
      }

      return (topRarc.doc_count ?? 0) > (topCarc.doc_count ?? 0)
        ? (topRarc.key ?? 'UNKNOWN')
        : (topCarc.key ?? 'UNKNOWN')
    })()

    const totalDenials =
      typeof aggregations.total_denials?.value === 'number' &&
      Number.isFinite(aggregations.total_denials.value)
        ? aggregations.total_denials.value
        : 0

    return EmailDigestDomain.validators.EmailDigestWidgetKeyUpdatesTopDenialInsightsResponseSchema.parse(
      {
        data: {
          total_denials: totalDenials,
          payer_with_most_denied_claims: payerWithMostDeniedClaims,
          code_with_most_denied_claims: {
            code: topCode
          }
        }
      }
    )
  }

  /**
   * Returns key updates policies changes widget data.
   * TODO: implementation to come
   */
  getWidgetKeyUpdatesPoliciesChanges(
    _body: EmailDigestDomain.EmailDigestWidgetKeyUpdatesPoliciesChangesRequest
  ): EmailDigestDomain.EmailDigestWidgetKeyUpdatesPoliciesChangesResponse {
    return EmailDigestDomain.validators.EmailDigestWidgetKeyUpdatesPoliciesChangesResponseSchema.parse(
      {
        data: null
      }
    )
  }

  /**
   * Retrieve reports with pagination, filtering, and sorting.
   */
  async getReports(
    listParams: EmailDigestDomain.EmailDigestReportsGetListParams,
    userContext: UserDomain.UserContext
  ): Promise<EmailDigestDomain.EmailDigestReportsGetResponse> {
    const results =
      await this.environment.dataService.searchDocumentsByListParams(
        this.appConfigEntity.getEsIndex('email_digest_reports'),
        listParams,
        userContext
      )

    return results.parseHitsWithMetadata<EmailDigestDomain.EmailDigestReportsGetResponse>(
      EmailDigestDomain.validators.EmailDigestReportsSchema,
      { strategy: 'filter' }
    )
  }

  /**
   * Retrieve a public report by ID and access token.
   * Does not require user authentication — validates via report's stored access_token.
   */
  async getPublicReport(
    reportId: EmailDigestDomain.EmailDigestReportsPublicParams['reportId'],
    accessToken: EmailDigestDomain.EmailDigestReportsPublicQuery['access_token'],
    userContext: UserDomain.UserContext
  ): Promise<EmailDigestDomain.EmailDigestReportsPublicReportDetails> {
    const doc = await this.environment.dataService
      .getDocument(
        this.appConfigEntity.getEsIndex('email_digest_reports'),
        reportId,
        userContext.requestId,
        userContext.userId
      )
      .catch(error => {
        if (error instanceof NotFoundError) {
          throw new NotFoundError(`Report with ID ${reportId} not found`)
        }
        throw error
      })

    if (!doc?.properties) {
      throw new NotFoundError(`Report with ID ${reportId} not found`)
    }

    const report = EmailDigestDomain.validators.EmailDigestReportsSchema.parse(
      doc.properties
    )

    // Use constant-time comparison to prevent timing-based token enumeration.
    const storedBuf = Buffer.from(report.access_token)
    const providedBuf = Buffer.from(accessToken)
    const tokensMatch =
      storedBuf.length === providedBuf.length &&
      crypto.timingSafeEqual(storedBuf, providedBuf)
    if (!tokensMatch) {
      throw new ValidationError('Invalid access token')
    }

    return report
  }

  /**
   * Validates the public report access token then fetches the PNG image buffer
   * from the report-generator service over internal cluster HTTP.
   */
  async getPublicReportImage(
    reportId: EmailDigestDomain.EmailDigestReportsPublicParams['reportId'],
    accessToken: EmailDigestDomain.EmailDigestReportsPublicQuery['access_token'],
    userContext: UserDomain.UserContext
  ): Promise<Buffer> {
    // Validate reportId exists and access token is correct before serving the image.
    await this.getPublicReport(reportId, accessToken, userContext)

    const response = await this.environment.fetchClient.get<ArrayBuffer>(
      `${this.appConfig.pdfGeneratorURL}/email-digest-reports/${reportId}/image`,
      { responseType: 'arraybuffer' }
    )

    return Buffer.from(response.data)
  }

  /**
   * Validates the public report access token then fetches the PDF buffer
   * from the report-generator service over internal cluster HTTP.
   */
  async getPublicReportPdf(
    reportId: EmailDigestDomain.EmailDigestReportsPublicParams['reportId'],
    accessToken: EmailDigestDomain.EmailDigestReportsPublicQuery['access_token'],
    userContext: UserDomain.UserContext
  ): Promise<Buffer> {
    await this.getPublicReport(reportId, accessToken, userContext)

    const response = await this.environment.fetchClient.get<ArrayBuffer>(
      `${this.appConfig.pdfGeneratorURL}/email-digest-reports/${reportId}/pdf`,
      { responseType: 'arraybuffer' }
    )

    return Buffer.from(response.data)
  }

  /**
   * Validate a public report access token without requiring image metadata.
   * Used by pre-render validation flows where only token correctness is needed.
   */
  async validatePublicReportAccessToken(
    reportId: EmailDigestDomain.EmailDigestReportsPublicParams['reportId'],
    accessToken: EmailDigestDomain.EmailDigestReportsPublicQuery['access_token'],
    userContext: UserDomain.UserContext
  ): Promise<void> {
    const doc = await this.environment.dataService
      .getDocument(
        this.appConfigEntity.getEsIndex('email_digest_reports'),
        reportId,
        userContext.requestId,
        userContext.userId
      )
      .catch(error => {
        if (error instanceof NotFoundError) {
          throw new NotFoundError(`Report with ID ${reportId} not found`)
        }
        throw error
      })

    if (!doc?.properties) {
      throw new NotFoundError(`Report with ID ${reportId} not found`)
    }

    const tokenRecord =
      EmailDigestDomain.validators.EmailDigestReportsSchema.pick({
        access_token: true
      }).parse(doc.properties)

    const storedBuf = Buffer.from(tokenRecord.access_token)
    const providedBuf = Buffer.from(accessToken)
    const tokensMatch =
      storedBuf.length === providedBuf.length &&
      crypto.timingSafeEqual(storedBuf, providedBuf)
    if (!tokensMatch) {
      throw new ValidationError('Invalid access token')
    }
  }

  /**
   * Send public email digest report emails through api-webapp.
   */
  async sendPublicReportEmails(
    body: EmailDigestDomain.EmailDigestReportsSendEmailRequest,
    userContext: UserDomain.UserContext
  ): Promise<EmailDigestDomain.EmailDigestReportsSendEmailResponse> {
    this.logger.info({
      message: 'EmailDigestController: sending public report emails',
      requestId: userContext.requestId,
      userId: userContext.userId,
      metadata: {
        reportId: body.reportId,
        recipientsCount: body.recipients.length
      }
    })

    return sendEmailDigestReport(this.environment, body, userContext)
  }

  /**
   * Protected Utility Methods
   */

  // No protected utility methods currently.

  /**
   * Private Implementation
   */

  private _getReportGeneratorRequestHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json'
    }

    if (this.appConfig.apiWebappKey) {
      headers['x-api-webapp-key'] = this.appConfig.apiWebappKey
    }

    return headers
  }

  private _withPreviewPrefix(value: string): string {
    const previewPrefix = 'PREVIEW - '

    return value.startsWith(previewPrefix) ? value : `${previewPrefix}${value}`
  }

  private _getWidgetDateFieldName(): Promise<string> {
    this._widgetDateFieldNamePromise ??=
      this.environment.kpiHelperService.featureFlagDateFieldUsed()

    return this._widgetDateFieldNamePromise
  }

  /**
   * Normalize custom scheduling fields during partial updates.
   *
   * When switching between custom units (`week` <-> `month`), update payloads
   * may include only the new unit-specific field while merged data still
   * contains the previous one from the stored scheduler. This clears stale,
   * mutually-exclusive fields before validation.
   */
  private _normalizeCustomFrequencyFieldsForUpdate(
    schedulerData: EmailDigestDomain.EmailDigestSchedulers,
    updateBody: EmailDigestDomain.EmailDigestSchedulersUpdateRequest
  ): void {
    if (schedulerData.frequency !== 'custom') {
      schedulerData.custom_days = undefined
      schedulerData.custom_monthly_pattern = undefined
      schedulerData.custom_interval = undefined
      schedulerData.custom_unit = undefined
      return
    }

    const hasWeeklySignal =
      updateBody.custom_unit === 'week' || isDefined(updateBody.custom_days)
    const hasMonthlySignal =
      updateBody.custom_unit === 'month' ||
      isDefined(updateBody.custom_monthly_pattern)

    if (hasWeeklySignal && !hasMonthlySignal) {
      schedulerData.custom_monthly_pattern = undefined
    }

    if (hasMonthlySignal && !hasWeeklySignal) {
      schedulerData.custom_days = undefined
    }
  }

  /**
   * Return custom fields that existed previously but were removed by update normalization.
   * These must be explicitly removed from ES _source because partial update semantics
   * preserve omitted keys.
   */
  private _getRemovedCustomFields(
    existingScheduler: EmailDigestDomain.EmailDigestSchedulers,
    updatedSchedulerData: EmailDigestDomain.EmailDigestSchedulers
  ): Array<EmailDigestDomain.EmailDigestCustomSchedulerFieldKey> {
    const customFields = EmailDigestDomain.EmailDigestCustomSchedulerFieldKeys

    return customFields.filter(
      field =>
        isDefined(existingScheduler[field]) &&
        !isDefined(updatedSchedulerData[field])
    )
  }

  /**
   * Remove fields from persisted scheduler document using ES update-by-query script.
   */
  private async _removeFieldsFromStoredScheduler(
    schedulerId: string,
    fieldsToRemove: string[],
    userContext: UserDomain.UserContext
  ): Promise<void> {
    await this.environment.dataService.updateByQueryDocuments(
      this.appConfigEntity.getEsIndex('email_digest_schedulers'),
      {
        query: {
          ids: {
            values: [schedulerId]
          }
        },
        script: {
          source: 'for (field in params.fields) { ctx._source.remove(field); }',
          params: {
            fields: fieldsToRemove
          }
        }
      },
      userContext.requestId,
      userContext.userId
    )
  }

  private async _getLastPeriodAtAGlanceMetrics(
    organizationIds: string[],
    period: { start: string; end: string },
    dateFieldName: string,
    includeByDayPoints: boolean,
    interval: 'day' | 'hour' = 'day'
  ): Promise<{
    totalHits: number | null
    claimsResolved: number
    deniedClaims: number
    revenueRecovered: number
    points: Array<{ date: string; value: number }>
  }> {
    const query = {
      size: 0,
      query: {
        bool: {
          filter: [
            {
              terms: {
                organization_id: organizationIds
              }
            },
            {
              range: {
                [dateFieldName]: {
                  gte: period.start,
                  lte: period.end
                }
              }
            }
          ]
        }
      },
      aggs: {
        claims_resolved: {
          filter: {
            term: {
              status: 'complete'
            }
          }
        },
        denied_claims: {
          filter: {
            range: {
              'service_totals.denied_amount': {
                gt: 0
              }
            }
          }
        },
        revenue_recovered: {
          sum: {
            field: 'service_totals.paid_amount'
          }
        },
        ...(includeByDayPoints
          ? {
              by_day: {
                date_histogram: {
                  field: dateFieldName,
                  ...(interval === 'hour'
                    ? { fixed_interval: '1h' }
                    : { calendar_interval: 'day' }),
                  min_doc_count: 0,
                  extended_bounds: {
                    min: period.start,
                    max: period.end
                  }
                },
                aggs: {
                  revenue_recovered: {
                    sum: {
                      field: 'service_totals.paid_amount'
                    }
                  }
                }
              }
            }
          : {})
      }
    }

    const results = await this.environment.dataService.searchRawDocuments(
      this.appConfigEntity.getEsIndex('claims'),
      query
    )

    const aggregations = LastPeriodAtAGlanceAggregationsSchema.parse(
      results.aggregations ?? {}
    )
    const totalHits = this._getTotalHits(results.hits?.total)

    const points = (aggregations.by_day?.buckets ?? []).map(bucket => {
      const dateValue =
        bucket.key_as_string ?? new Date(bucket.key ?? 0).toISOString()
      const value = bucket.revenue_recovered?.value

      return {
        date: new Date(dateValue).toISOString(),
        value: typeof value === 'number' && Number.isFinite(value) ? value : 0
      }
    })

    return {
      totalHits,
      claimsResolved:
        typeof aggregations.claims_resolved?.doc_count === 'number'
          ? aggregations.claims_resolved.doc_count
          : 0,
      deniedClaims:
        typeof aggregations.denied_claims?.doc_count === 'number'
          ? aggregations.denied_claims.doc_count
          : 0,
      revenueRecovered:
        typeof aggregations.revenue_recovered?.value === 'number' &&
        Number.isFinite(aggregations.revenue_recovered.value)
          ? aggregations.revenue_recovered.value
          : 0,
      points
    }
  }

  private _getTotalHits(
    total: { value?: unknown } | number | undefined
  ): number | null {
    if (typeof total === 'number' && Number.isFinite(total)) {
      return total
    }

    if (
      total &&
      typeof total === 'object' &&
      typeof total.value === 'number' &&
      Number.isFinite(total.value)
    ) {
      return total.value
    }

    return null
  }

  private _countInclusiveDays(start: string, end: string): number {
    const startDay = new Date(`${start.slice(0, 10)}T00:00:00Z`).getTime()
    const endDay = new Date(`${end.slice(0, 10)}T00:00:00Z`).getTime()
    const dayMs = 24 * 60 * 60 * 1000

    return Math.floor((endDay - startDay) / dayMs) + 1
  }

  private _computeTrend(
    currentValue: number,
    previousValue: number
  ): {
    value: number
    percent: number
  } {
    const diffValue = currentValue - previousValue
    const percent =
      previousValue === 0
        ? currentValue === 0
          ? 0
          : 100
        : (diffValue / Math.abs(previousValue)) * 100

    return {
      value: this._round(diffValue),
      percent: this._round(percent)
    }
  }

  private async _getUserActivityCounts(
    organizationIds: string[],
    dateRange: { start: string; end: string }
  ): Promise<{
    totalHits: number | null
    user_login: number
    claims_viewed: number
    file_837_downloaded: number
  }> {
    const baseFilters: Array<Record<string, unknown>> = [
      {
        range: {
          occurred_at: {
            gte: dateRange.start,
            lte: dateRange.end
          }
        }
      }
    ]

    // TODO: Reintroduce organization_ids filtering once user_activity org
    // assignments/mapping are finalized and validated in production.
    void organizationIds

    const query = {
      size: 0,
      query: {
        bool: {
          filter: baseFilters
        }
      },
      aggs: {
        user_login: {
          filter: {
            term: {
              event_type: 'user_login'
            }
          }
        },
        claims_viewed: {
          filter: {
            term: {
              event_type: 'claims_viewed'
            }
          }
        },
        file_837_downloaded: {
          filter: {
            term: {
              event_type: 'file_837_downloaded'
            }
          }
        }
      }
    }

    const results = await this.environment.dataService.searchRawDocuments(
      this.appConfigEntity.getEsIndex('user_activity'),
      query
    )

    const aggregations = results.aggregations as {
      user_login?: { doc_count?: unknown }
      claims_viewed?: { doc_count?: unknown }
      file_837_downloaded?: { doc_count?: unknown }
    }

    const toCount = (value: unknown): number =>
      typeof value === 'number' && Number.isFinite(value) ? value : 0

    return {
      totalHits: this._getTotalHits(results.hits?.total),
      user_login: toCount(aggregations.user_login?.doc_count),
      claims_viewed: toCount(aggregations.claims_viewed?.doc_count),
      file_837_downloaded: toCount(aggregations.file_837_downloaded?.doc_count)
    }
  }

  private _round(value: number, precision = 2): number {
    const factor = 10 ** precision
    return Math.round(value * factor) / factor
  }

  /**
   * Compute crontab expression from frequency and start_on datetime.
   *
   * The frontend converts the user's local time to UTC before sending
   * (via Luxon's toUTC().toISO()), so start_on arrives as a UTC ISO string.
   * We must convert it back to local time in the scheduler's IANA timezone
   * before extracting hour/minute/day; only then can cron-parser evaluate
   * the expression correctly in that timezone (DST-safe).
   *
   * Example:
   *   start_on = "2026-02-26T09:15:00.000Z", timezone = "America/Los_Angeles"
   *   → local time = 01:15 PST → crontab = "15 1 * * *"
   *   → _computeNextSendDate with tz=America/Los_Angeles → 2026-02-27T09:15:00Z ✓
   *
   * Note: For monthly/quarterly/yearly schedules, days > 28 are set to the 1st to ensure
   * the cron runs in all months (avoiding issues with months having fewer days).
   * For custom frequencies, computes crontab based on custom_days or custom_monthly_pattern fields.
   */
  private _computeCrontab(
    frequency: EmailDigestDomain.EmailDigestSchedulerFrequencyEnum,
    startOn: string,
    timezone: string,
    customDays?: number[],
    customMonthlyPattern?: EmailDigestDomain.EmailDigestCustomMonthlyPattern
  ): string {
    const date = new Date(startOn)

    if (Number.isNaN(date.getTime())) {
      throw new ValidationError(`Invalid date format for start_on: ${startOn}`)
    }

    // Validate the IANA timezone before use — Intl.DateTimeFormat throws a
    // RangeError for unknown identifiers, which would surface as a 500.
    try {
      Intl.DateTimeFormat(undefined, { timeZone: timezone })
    } catch {
      throw new ValidationError(`Invalid IANA timezone: ${timezone}`)
    }

    // Convert the UTC timestamp to local date/time components in the
    // scheduler's timezone using the built-in Intl API (no extra library).
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
      weekday: 'short',
      hour12: false
    }).formatToParts(date)

    const getPart = (type: string) =>
      parts.find(p => p.type === type)?.value ?? '0'

    // hour12: false returns '24' for midnight on some platforms; normalise to 0
    const hour = parseInt(getPart('hour'), 10) % 24
    const minute = parseInt(getPart('minute'), 10)
    const dayOfMonth = parseInt(getPart('day'), 10)
    const month = parseInt(getPart('month'), 10)
    const weekdayMap: Record<string, number> = {
      Sun: 0,
      Mon: 1,
      Tue: 2,
      Wed: 3,
      Thu: 4,
      Fri: 5,
      Sat: 6
    }
    const dayOfWeek = weekdayMap[getPart('weekday')] ?? 0

    switch (frequency) {
      case 'daily':
        // Run daily at the specified time
        return `${minute} ${hour} * * *`

      case 'weekly':
        // Run weekly on the same day of week at the specified time
        return `${minute} ${hour} * * ${dayOfWeek}`

      case 'monthly': {
        // If day > 28, use 1st of month to ensure cron runs every month
        // This avoids skipping months with fewer days (e.g., February)
        const safeDayOfMonth = dayOfMonth > 28 ? 1 : dayOfMonth
        return `${minute} ${hour} ${safeDayOfMonth} * *`
      }

      case 'quarterly': {
        // If day > 28, use 1st of month to avoid missing quarters
        // Run quarterly (Jan, Apr, Jul, Oct) on the specified day at the specified time
        const safeQuarterlyDay = dayOfMonth > 28 ? 1 : dayOfMonth
        return `${minute} ${hour} ${safeQuarterlyDay} 1,4,7,10 *`
      }

      case 'yearly': {
        // If day > 28, use 1st of month to ensure cron runs every year
        // Run yearly on the same month and day at the specified time
        const safeYearlyDay = dayOfMonth > 28 ? 1 : dayOfMonth
        return `${minute} ${hour} ${safeYearlyDay} ${month} *`
      }

      case 'custom': {
        // Custom frequency based on custom_days or custom_monthly_pattern
        if (customDays && customDays.length > 0) {
          // Weekly custom: run on specific days of the week
          // Sort and deduplicate days for consistent crontab format
          const uniqueSortedDays = [...new Set(customDays)].sort(
            (a, b) => a - b
          )
          const daysString = uniqueSortedDays.join(',')
          return `${minute} ${hour} * * ${daysString}`
        } else if (customMonthlyPattern === 'dayOfMonth') {
          // Monthly custom: run on the same day of month
          // Apply same safety logic as regular monthly
          const safeDayOfMonth = dayOfMonth > 28 ? 1 : dayOfMonth
          return `${minute} ${hour} ${safeDayOfMonth} * *`
        } else if (customMonthlyPattern === 'dayOfWeek') {
          // Monthly custom: run on nth occurrence of a specific weekday
          // Calculate which week of the month (1-5) based on the day
          // Week 1: days 1-7, Week 2: days 8-14, Week 3: 15-21, Week 4: 22-28, Week 5: 29-31 (last)
          const weekOfMonth = Math.ceil(dayOfMonth / 7)
          const dayOfWeekNum = date.getUTCDay() // 0 = Sunday, 6 = Saturday

          // Calculate day range for the week
          let dayRangeStart: number
          let dayRangeEnd: number

          if (weekOfMonth === 5 || dayOfMonth > 28) {
            // Last week of month — use 29-31 (not 22-31) so the cron fires at
            // most once per month. Using 22-31 would match two Sundays in a
            // long month (e.g., the 22nd and the 29th) causing a double send.
            dayRangeStart = 29
            dayRangeEnd = 31
          } else {
            // Specific week (1-4): calculate exact day range
            dayRangeStart = (weekOfMonth - 1) * 7 + 1
            dayRangeEnd = weekOfMonth * 7
          }

          return `${minute} ${hour} ${dayRangeStart}-${dayRangeEnd} * ${dayOfWeekNum}`
        } else {
          // This should be prevented by validation
          throw new ValidationError(
            'Custom frequency requires either custom_days or custom_monthly_pattern'
          )
        }
      }

      default:
        throw new ValidationError(`Unsupported frequency: ${frequency}`)
    }
  }

  /**
   * Compute the next send date from a crontab expression.
   * Uses cron-parser to calculate the next execution time in the scheduler's
   * IANA timezone so DST transitions are handled correctly.
   */
  private _computeNextSendDate(crontab: string, timezone: string): string {
    try {
      const cronIterator = CronExpressionParser.parse(crontab, {
        currentDate: new Date(),
        tz: timezone
      })

      const nextDate = cronIterator.next()

      if (!nextDate) {
        throw new Error('Failed to calculate next send date from crontab')
      }

      const isoString = nextDate.toISOString()

      if (!isoString) {
        throw new Error('Failed to convert next send date to ISO string')
      }

      return isoString
    } catch (error) {
      throw new ValidationError(
        `Failed to compute next send date from crontab: ${getExceptionMessage(error)}`
      )
    }
  }

  /**
   * Validate email addresses in recipients array.
   * Uses centralized validateEmail utility for consistency.
   */
  private _validateEmailAddresses(recipients: string[]): void {
    // Check for empty array first (fail-fast)
    if (recipients.length === 0) {
      throw new ValidationError('At least one recipient email is required')
    }

    // Validate each email address
    for (const email of recipients) {
      try {
        if (!validateEmail(email)) {
          throw new ValidationError(`Invalid email address: ${email}`)
        }
      } catch (error) {
        // Re-throw with context if it's from validateEmail (e.g., email too long)
        if (error instanceof Error) {
          throw new ValidationError(
            `Invalid email address "${email}": ${error.message}`
          )
        }

        throw error
      }
    }
  }

  /**
   * Validate custom frequency fields.
   * Ensures that custom frequency has appropriate fields set and they are mutually exclusive.
   */
  private _validateCustomFrequencyFields(
    frequency: string,
    customDays?: number[],
    customMonthlyPattern?: EmailDigestDomain.EmailDigestCustomMonthlyPattern,
    customInterval?: number,
    customUnit?: EmailDigestDomain.EmailDigestCustomUnit
  ): void {
    // Only validate when frequency is custom
    if (frequency !== 'custom') {
      return
    }

    // Check for explicitly provided empty array (different from undefined)
    if (Array.isArray(customDays) && customDays.length === 0) {
      throw new ValidationError(
        'custom_days must contain at least one day of the week (0-6)'
      )
    }

    const hasCustomDays = customDays && customDays.length > 0
    const hasCustomMonthly = isDefined(customMonthlyPattern)

    // Must have exactly one custom field (mutually exclusive)
    if (!hasCustomDays && !hasCustomMonthly) {
      throw new ValidationError(
        'Custom frequency requires either custom_days or custom_monthly_pattern'
      )
    }

    if (hasCustomDays && hasCustomMonthly) {
      throw new ValidationError(
        'Cannot use both custom_days and custom_monthly_pattern - they are mutually exclusive'
      )
    }

    // Validate custom_days if provided
    if (hasCustomDays) {
      if (!Array.isArray(customDays)) {
        throw new ValidationError('custom_days must be an array')
      }

      // Validate each day value
      for (const day of customDays) {
        if (!Number.isInteger(day) || day < 0 || day > 6) {
          throw new ValidationError(
            `Invalid day value in custom_days: ${day}. Must be an integer between 0 (Sunday) and 6 (Saturday)`
          )
        }
      }
    }

    // Validate custom_monthly_pattern if provided
    if (hasCustomMonthly) {
      if (
        customMonthlyPattern !== 'dayOfMonth' &&
        customMonthlyPattern !== 'dayOfWeek'
      ) {
        throw new ValidationError(
          `Invalid custom_monthly_pattern: ${customMonthlyPattern}. Must be "dayOfMonth" or "dayOfWeek"`
        )
      }
    }

    // Validate custom_interval if provided
    if (isDefined(customInterval)) {
      if (!Number.isInteger(customInterval) || customInterval < 1) {
        throw new ValidationError(
          `Invalid custom_interval: ${customInterval}. Must be an integer >= 1`
        )
      }
    }

    // Validate custom_unit if provided
    if (isDefined(customUnit)) {
      if (customUnit !== 'week' && customUnit !== 'month') {
        throw new ValidationError(
          `Invalid custom_unit: ${customUnit}. Must be "week" or "month"`
        )
      }

      // Ensure custom_unit aligns with the custom field being used
      if (customUnit === 'week' && !hasCustomDays) {
        throw new ValidationError(
          'custom_unit "week" requires custom_days to be specified'
        )
      }

      if (customUnit === 'month' && !hasCustomMonthly) {
        throw new ValidationError(
          'custom_unit "month" requires custom_monthly_pattern to be specified'
        )
      }
    }
  }
}
