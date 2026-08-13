import type { EmailDigestDomain } from '@/library-common-resources/validators/domains/EmailDigest'

/**
 * Entity wrapping a raw email digest report record with computed accessors.
 */
export class EmailDigestReportEntity {
  private readonly _data: EmailDigestDomain.EmailDigestReports

  constructor(data: EmailDigestDomain.EmailDigestReports) {
    this._data = data
  }

  get id(): string {
    return this._data.id
  }

  get schedulerId(): string {
    return this._data.scheduler_id
  }

  get description(): string {
    return this._data.description
  }

  get emailTitle(): string {
    return this._data.email_title ?? this._data.description
  }

  get emailSentAt(): string | undefined {
    return this._data.report_results?.date_sent
  }

  get accessToken(): string {
    return this._data.access_token
  }

  get recipientsSentTo(): readonly string[] {
    return this._data.recipients_sent_to
  }

  /**
   * Delivery status from the backend report_results field.
   * - 'success'         — email sent to all recipients
   * - 'partial_success' — email sent to some recipients only
   * - 'failure'         — send attempted but no recipients received it
   * - undefined         — report not yet sent (preview or still generating)
   */
  get status(): 'success' | 'partial_success' | 'failure' | undefined {
    return this._data.report_results?.status
  }
}
