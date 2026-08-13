import type { Nullish } from '@/library-common-resources/types/helpers'
import type { EmailDigestDomain } from '@/library-common-resources/validators/domains/EmailDigest'
import type { ParentPayer } from '@/src/enums/ParentPayer'
import { dateStringToCalendarDate } from '@/src/libs/helpers/dates'
import { PayerEntity } from './PayerEntity'

const POLICY_CHANGE_DATE_FORMATTER = new Intl.DateTimeFormat('en-US', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  timeZone: 'UTC'
})

type RawPolicyChange = NonNullable<
  NonNullable<
    NonNullable<
      EmailDigestDomain.EmailDigestReportsPublicReportDetails['report_data']
    >['key_updates_policies_changes']
  >['data']
>['policies'][number]

/**
 * Entity for a single policy change row in the email digest report.
 * Centralises row-level formatting so TSX stays focused on layout and selectors.
 */
export class PolicyChangeEntity {
  private readonly _data: RawPolicyChange

  constructor(data: RawPolicyChange) {
    this._data = data
  }

  /*
   * Public API Methods
   */

  /* Returns the normalized policy identifier. */
  get policyId(): number {
    return this._data.policy_id
  }

  /* Returns whether the policy is new or updated. */
  get type(): RawPolicyChange['type'] {
    return this._data.type
  }

  /* Returns the policy title. */
  get name(): string {
    return this._data.name
  }

  /* Returns the policy description. */
  get description(): string {
    return this._data.description
  }

  /* Returns the associated plan name when available. */
  get planName(): string | null {
    return this._normalizeOptionalString(this._data.plan_name)
  }

  /* Returns the associated payer name when available. */
  get payerName(): string | null {
    return this._normalizeOptionalString(this._data.payer_name)
  }

  /* Returns the combined payer and plan label used by the policy row. */
  get payerPlanLabel(): string | null {
    const payerName = this.payerName
    const planName = this.planName

    if (payerName && planName && payerName !== planName) {
      return `${payerName} · ${planName}`
    }

    return payerName ?? planName
  }

  /* Returns the policy document URL when available. */
  get fileUrl(): string | null {
    return this._normalizeOptionalString(this._data.file_url)
  }

  /* Returns the effective date formatted for display. */
  get formattedEffectiveDate(): string | null {
    return this._formatDate(this._data.date_effective)
  }

  /* Returns the updated date formatted for display. */
  get formattedUpdatedDate(): string | null {
    return this._formatDate(this._data.updated_at)
  }

  /* Indicates whether the policy has effective or updated date metadata. */
  get hasDateMetadata(): boolean {
    return (
      this.formattedEffectiveDate !== null || this.formattedUpdatedDate !== null
    )
  }

  /* Returns the normalized parent-payer identity used for the payer logo. */
  get parentPayer(): ParentPayer | undefined {
    const payerName = this.payerName ?? this.planName

    if (!payerName) {
      return undefined
    }

    return PayerEntity.getParentPayerFromName(payerName)
  }

  /*
   * Private Implementation
   */

  private _formatDate(value: Nullish<string>): string | null {
    const normalizedValue = this._normalizeOptionalString(value)

    if (!normalizedValue) {
      return null
    }

    try {
      return POLICY_CHANGE_DATE_FORMATTER.format(
        dateStringToCalendarDate(normalizedValue).toDate('UTC')
      )
    } catch {
      return null
    }
  }

  private _normalizeOptionalString(value: Nullish<string>): string | null {
    if (typeof value !== 'string') {
      return null
    }

    const trimmedValue = value.trim()

    return trimmedValue.length > 0 ? trimmedValue : null
  }
}
