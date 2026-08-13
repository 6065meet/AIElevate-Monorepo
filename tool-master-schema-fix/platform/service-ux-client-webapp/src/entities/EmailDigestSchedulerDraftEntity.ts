import { EmailDigestDomain } from '@/library-common-resources/validators/domains/EmailDigest'

export interface EmailDigestSchedulerDraftInput {
  description: string
  emailTitle: string
  recipients: string[]
  startOn: string
  timezone: string
  frequency: EmailDigestDomain.EmailDigestSchedulers['frequency']
  status: 'active' | 'inactive'
  organizationIds: string[]
  customDays: number[]
  customInterval: number
  customUnit: EmailDigestDomain.EmailDigestCustomUnit
  customMonthlyPattern: EmailDigestDomain.EmailDigestCustomMonthlyPattern
}

/**
 * Entity wrapper that maps drawer form values to backend payload shape and
 * validates the payload against backend-owned Zod contracts.
 */
export class EmailDigestSchedulerDraftEntity {
  private readonly input: EmailDigestSchedulerDraftInput

  constructor(input: EmailDigestSchedulerDraftInput) {
    this.input = input
  }

  get createPayload(): EmailDigestDomain.EmailDigestSchedulersCreateRequest {
    return EmailDigestDomain.validators.EmailDigestSchedulersCreateRequestSchema.parse(
      this._buildPayload()
    )
  }

  get updatePayload(): EmailDigestDomain.EmailDigestSchedulersUpdateRequest {
    return EmailDigestDomain.validators.EmailDigestSchedulersUpdateRequestSchema.parse(
      this._buildPayload()
    )
  }

  private _buildPayload() {
    const payload: EmailDigestDomain.EmailDigestSchedulersCreateRequest = {
      description: this.input.description.trim(),
      email_title: this.input.emailTitle.trim(),
      recipients: this.input.recipients,
      start_on: this.input.startOn,
      timezone: this.input.timezone,
      frequency: this.input.frequency,
      status: this.input.status,
      organization_ids: this.input.organizationIds
    }

    if (this.input.frequency === 'custom') {
      payload.custom_interval = this.input.customInterval
      payload.custom_unit = this.input.customUnit

      if (this.input.customUnit === 'week') {
        payload.custom_days = this.input.customDays
      }

      if (this.input.customUnit === 'month') {
        payload.custom_monthly_pattern = this.input.customMonthlyPattern
      }
    }

    return payload
  }
}
