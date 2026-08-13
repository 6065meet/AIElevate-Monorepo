import type { EmailDigestDomain } from '@/library-common-resources/validators/domains/EmailDigest'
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
   * Gets the scheduler title
   */
  get title() {
    return this.data.title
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
    const { last_delivery_status } = this.data
    if (
      last_delivery_status === 'failure' ||
      last_delivery_status === 'partial_success'
    ) {
      return 'error'
    }
    return this.data.status
  }

  /**
   * Gets the outcome of the most recent delivery attempt.
   * 'failure' means all recipients failed; 'partial_success' means at least one failed.
   */
  get lastDeliveryStatus() {
    return this.data.last_delivery_status ?? null
  }

  /**
   * Gets the delivery error details from the last delivery attempt.
   * Contains a comma-separated list of failed recipient addresses, or null if no error.
   */
  get lastDeliveryError() {
    return this.data.last_delivery_error ?? null
  }

  /**
   * Gets the count of recipients
   */
  get recipientsCount() {
    return this.data.recipients_count
  }

  /**
   * Gets the next send date
   */
  get nextSendDate() {
    return this.data.next_send_date
  }

  /**
   * Gets the formatted next send date for display (MM/dd/yyyy)
   */
  get nextSendDateDisplay() {
    return dateFormatter(this.data.next_send_date).display('MM/dd/yyyy')
  }

  /**
   * Gets the raw data
   */
  get raw() {
    return this.data
  }

  /**
   * Formats the frequency display label including custom days if applicable
   * @param t - Translation function
   * @returns Formatted frequency label (e.g., "Custom (Mon, Wed, Fri)")
   */
  formatFrequencyLabel(t: (key: string) => string): string {
    const baseLabel = t(`routes.emailDigest.frequency.${this.frequency}`)

    if (
      this.frequency === 'custom' &&
      this.customDays &&
      this.customDays.length > 0
    ) {
      // Translate each day abbreviation
      const weekdayShortKeys = [
        'routes.emailDigest.weekdays.short.sun',
        'routes.emailDigest.weekdays.short.mon',
        'routes.emailDigest.weekdays.short.tue',
        'routes.emailDigest.weekdays.short.wed',
        'routes.emailDigest.weekdays.short.thu',
        'routes.emailDigest.weekdays.short.fri',
        'routes.emailDigest.weekdays.short.sat'
      ] as const

      const dayLabels = this.customDays
        .slice()
        .sort((a, b) => a - b)
        .map(day => {
          const dayKey = weekdayShortKeys[day]
          return t(dayKey)
        })
        .join(', ')
      return `${baseLabel} (${dayLabels})`
    }

    return baseLabel
  }
}
