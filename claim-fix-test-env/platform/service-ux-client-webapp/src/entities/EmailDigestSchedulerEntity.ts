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
   */
  get id() {
    return this.data.id ?? JSON.stringify(this.data)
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
   * Gets the list of recipient email addresses
   */
  get recipients() {
    return this.data.recipients
  }

  /**
   * Gets the scheduler status
   */
  get status() {
    return this.data.status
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
}
