import { CronExpressionParser } from 'cron-parser'
import * as cron from 'node-cron'
import { v4 as uuidv4 } from 'uuid'
import {
  getExceptionMessage,
  NotFoundError,
  ValidationError
} from '@/library-common-resources/errors/exceptions'
import { EmailDigestDomain } from '@/library-common-resources/validators/domains/EmailDigest'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import { validateEmail } from '@/src/lib/emailValidation'

export class EmailDigestController extends BaseEnvironment {
  /**
   * Retrieve schedulers with pagination, filtering, and sorting.
   */
  async getSchedulers(
    listParams: EmailDigestDomain.EmailDigestSchedulersGetListParams,
    userContext: UserDomain.UserContext
  ): Promise<EmailDigestDomain.EmailDigestSchedulersGetResponse> {
    const results =
      await this.environment.dataService.searchDocumentsByListParams(
        this.appConfigEntity.getEsIndex('email_digest_schedulers'),
        listParams,
        userContext
      )

    const schedulers =
      results.parseHitsWithMetadata<EmailDigestDomain.EmailDigestSchedulersGetResponse>(
        EmailDigestDomain.validators.EmailDigestSchedulersSchema,
        {
          strategy: 'filter'
        }
      )

    return schedulers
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
    userContext: UserDomain.UserContext
  ): Promise<EmailDigestDomain.EmailDigestSchedulers> {
    // Validate email addresses
    this._validateEmailAddresses(body.recipients)

    // Generate UUID for the new scheduler
    const schedulerId = uuidv4()

    // Compute crontab expression from frequency and start_on
    const crontab = this._computeCrontab(body.frequency, body.start_on)

    // Validate the computed crontab
    if (!cron.validate(crontab)) {
      throw new ValidationError(
        `Invalid crontab expression computed: ${crontab}`
      )
    }

    // Compute recipients count
    const recipientsCount = body.recipients.length

    // Compute next send date from crontab
    const nextSendDate = this._computeNextSendDate(crontab)

    // Build complete scheduler entity
    const schedulerData: EmailDigestDomain.EmailDigestSchedulers = {
      ...body,
      id: schedulerId,
      crontab,
      recipients_count: recipientsCount,
      next_send_date: nextSendDate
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
          error: error instanceof Error ? error.message : String(error)
        }
      })
      throw error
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

    // Merge partial updates with existing data
    const updatedSchedulerData = {
      ...existingScheduler,
      ...body,
      id: schedulerId // Ensure ID cannot be changed
    }

    // Recompute crontab if EITHER frequency OR start_on changed
    // (crontab depends on both values, so changing either requires recomputation)
    const frequencyChanged =
      body.frequency && body.frequency !== existingScheduler.frequency
    const startOnChanged =
      body.start_on && body.start_on !== existingScheduler.start_on

    if (frequencyChanged || startOnChanged) {
      updatedSchedulerData.crontab = this._computeCrontab(
        updatedSchedulerData.frequency,
        updatedSchedulerData.start_on
      )

      // Validate the computed crontab
      if (!cron.validate(updatedSchedulerData.crontab)) {
        throw new ValidationError(
          `Invalid crontab expression computed: ${updatedSchedulerData.crontab}`
        )
      }

      // Recompute next send date when crontab changes
      updatedSchedulerData.next_send_date = this._computeNextSendDate(
        updatedSchedulerData.crontab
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
   * Compute crontab expression from frequency and start_on datetime.
   * Extracts hour and minute from start_on for scheduling time.
   * Uses UTC timezone to ensure consistent behavior across environments.
   *
   * Note: For monthly/quarterly/yearly schedules, days > 28 are set to the 1st to ensure
   * the cron runs in all months (avoiding issues with months having fewer days).
   * For custom frequencies, returns a placeholder crontab that will need to be computed
   * based on custom_days or custom_monthly_pattern fields.
   */
  private _computeCrontab(
    frequency:
      | 'daily'
      | 'weekly'
      | 'monthly'
      | 'quarterly'
      | 'yearly'
      | 'custom',
    startOn: string
  ): string {
    // Parse start_on to extract hour and minute
    const date = new Date(startOn)

    if (!Number.isNaN(date.getTime())) {
      // Use UTC methods to ensure consistent behavior across timezones
      const minute = date.getUTCMinutes()
      const hour = date.getUTCHours()
      const dayOfMonth = date.getUTCDate()
      const dayOfWeek = date.getUTCDay() // 0-6, Sunday is 0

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
          const month = date.getUTCMonth() + 1 // JavaScript months are 0-based, cron is 1-based
          return `${minute} ${hour} ${safeYearlyDay} ${month} *`
        }

        case 'custom':
          // For custom frequencies, return a placeholder that indicates
          // this needs to be computed based on custom_days or custom_monthly_pattern
          // The actual implementation will need to be added when custom frequency is fully supported
          throw new ValidationError(
            'Custom frequency crontab computation is not yet implemented. Please use daily, weekly, monthly, quarterly, or yearly.'
          )

        default:
          throw new ValidationError(`Unsupported frequency: ${frequency}`)
      }
    } else {
      throw new ValidationError(`Invalid date format for start_on: ${startOn}`)
    }
  }

  /**
   * Compute the next send date from a crontab expression.
   * Uses cron-parser to calculate the next execution time.
   */
  private _computeNextSendDate(crontab: string): string {
    try {
      const cronIterator = CronExpressionParser.parse(crontab, {
        currentDate: new Date(),
        tz: 'UTC'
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
}
