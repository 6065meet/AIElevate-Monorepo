import {
  type EmailDigestDomain,
  getEmailDigestSchedulerDisplayStatus
} from '@/library-common-resources/validators/domains/EmailDigest'
import {
  FREQUENCY_OPTIONS,
  WEEKDAY_SHORT_KEYS
} from '@/src/libs/emailDigest/constants'
import type { I18nHelpers } from '@/src/libs/i18n/i18nHelpers'
import { formatDateTimeWithTimezone } from '@/src/utils/timeFormatting'
import { dateFormatter } from '../libs/helpers/dates'

/**
 * Entity class that wraps email digest scheduler data.
 * Uses EmailDigest schema directly from the backend (snake_case fields).
 * Provides public accessors to scheduler properties, acting as a buffer
 * between the raw schema and the front-end code to prevent breaking changes.
 */
export class EmailDigestSchedulerEntity {
  private data: EmailDigestDomain.EmailDigestSchedulers

  constructor(data: EmailDigestDomain.EmailDigestSchedulers) {
    this.data = data
  }

  /**
   * Gets the scheduler ID
   * @throws {Error} If data.id is missing, indicating a data integrity issue
   */
  get id(): string {
    if (!this.data.id) {
      throw new Error(
        'EmailDigestSchedulerEntity: Missing required id field. This indicates a data integrity issue that must be resolved.'
      )
    }
    return this.data.id
  }

  /**
   * Gets the scheduler description
   */
  get description() {
    return this.data.description
  }

  /**
   * Gets the scheduler frequency
   */
  get frequency() {
    return this.data.frequency
  }

  /**
   * Gets the custom days for custom frequency schedules
   */
  get customDays() {
    return this.data.custom_days
  }

  /**
   * Gets the custom monthly pattern for custom monthly frequency schedules
   */
  get customMonthlyPattern() {
    return this.data.custom_monthly_pattern
  }

  /**
   * Gets the custom interval for custom frequency schedules
   */
  get customInterval() {
    return this.data.custom_interval
  }

  /**
   * Gets the custom unit for custom frequency schedules
   */
  get customUnit() {
    return this.data.custom_unit
  }

  /**
   * Gets the list of recipient email addresses
   */
  get recipients() {
    return this.data.recipients
  }

  /**
   * Gets the list of organization IDs associated with this schedule.
   * An empty array means the schedule applies to no organizations (which should not be valid)
   */
  get organizationIds(): string[] {
    return this.data.organization_ids ?? []
  }

  /**
   * Gets the scheduler status
   */
  get status() {
    return this.data.status
  }

  /**
   * Gets the effective display status for the UI.
   * When the last delivery attempt failed (fully or partially), surfaces 'error'
   * regardless of the scheduler's lifecycle status, so users can immediately see
   * something went wrong without digging into delivery details.
   */
  get displayStatus(): EmailDigestDomain.EmailDigestSchedulerStatusEnum {
    return getEmailDigestSchedulerDisplayStatus(this.data)
  }

  /**
   * Gets the outcome of the most recent delivery attempt.
   * 'failure' means all recipients failed; 'partial_success' means at least one failed.
   */
  get lastDeliveryStatus() {
    return this.data.last_report_results?.status ?? null
  }

  /**
   * Gets the delivery error details from the last delivery attempt.
   * Contains a comma-separated list of failed recipient addresses, or null if no error.
   */
  get lastDeliveryError() {
    const failedEmails = this.data.last_report_results?.failed_email
    return failedEmails?.length ? failedEmails.join(', ') : null
  }

  /**
   * Gets the count of recipients
   */
  get recipientsCount() {
    return this.data.recipients_count
  }

  /**
   * Gets the scheduler timezone (IANA identifier)
   */
  get timezone() {
    return this.data.timezone
  }

  /**
   * Gets the next send date
   */
  get nextSendDate() {
    return this.data.next_send_date
  }

  /**
   * Gets the formatted next send date for display (MM/dd/yyyy).
   * Calendar-date semantics: `next_send_date` is a date-only field, so the
   * displayed day must not shift by the viewer's timezone.
   */
  get nextSendDateDisplay() {
    return dateFormatter(this.data.next_send_date).displayCalendarDate(
      'MM/dd/yyyy'
    )
  }

  /**
   * Gets the full formatted next send datetime with timezone for display
   * Format: "Mon, Jan 15, 2024 at 9:00 AM PT"
   * Returns null if next_send_date is missing.
   * Falls back to UTC when timezone is missing for legacy schedulers.
   */
  get nextSendDateTimeDisplay(): string | null {
    if (!this.data.next_send_date) {
      return null
    }

    const date = new Date(this.data.next_send_date)
    const timezone = this.data.timezone ?? 'UTC'

    return formatDateTimeWithTimezone(date, timezone)
  }

  /**
   * Gets the raw data
   */
  get raw() {
    return this.data
  }

  /**
   * Returns the localized generic schedule error message for status tooltip
   * and drawer error alert consistency.
   * Returns null when displayStatus is not 'error'.
   */
  getErrorTooltipMessage(t: I18nHelpers['t']): string | null {
    if (this.displayStatus !== 'error') return null

    return t('routes.emailDigest.drawer.fields.errorAlert.description')
  }

  /**
   * Formats the frequency display label including custom days if applicable.
   * Uses FREQUENCY_OPTIONS for a type-safe key lookup and WEEKDAY_SHORT_KEYS
   * from constants to avoid re-declaring the weekday key array.
   * @returns Formatted frequency label (e.g., "Custom (Mon, Wed, Fri)")
   */
  formatFrequencyLabel(t: I18nHelpers['t']): string {
    const option = FREQUENCY_OPTIONS.find(o => o.value === this.frequency)
    const baseLabel = option ? t(option.labelKey) : this.frequency

    if (
      this.frequency === 'custom' &&
      this.customDays &&
      this.customDays.length > 0
    ) {
      const dayLabels = this.customDays
        .slice()
        .sort((a, b) => a - b)
        .map(day => t(WEEKDAY_SHORT_KEYS[day]))
        .join(', ')
      return `${baseLabel} (${dayLabels})`
    }

    return baseLabel
  }
}
