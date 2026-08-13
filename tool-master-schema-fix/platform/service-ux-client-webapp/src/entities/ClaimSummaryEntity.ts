import type { Schemas } from '@/library-common-resources/schemas'
import type { ClaimDomain } from '@/library-common-resources/validators/domains/Claim'
import type { I18nHelpers } from '@/src/libs/i18n/i18nHelpers'
import { dateFormatter } from '../libs/helpers/dates'
import type { GeneratedFileItem } from './types'
import { isValidPatientId } from './utils'

/**
 * Encapsulate claim summary data and logic.
 * It allows having a single source of truth for claim summary operations and display.
 */
export class ClaimSummaryEntity {
  private data: ClaimDomain.ClaimSummary
  private t: I18nHelpers['t']

  constructor(data: ClaimDomain.ClaimSummary, t: I18nHelpers['t']) {
    this.data = data
    this.t = t
  }

  /**
   * The Elasticsearch document ID used for API lookups.
   */
  get uniqueId(): string {
    return this.data.uniqueId
  }

  /**
   * Alias to claimId.
   */
  get id(): string {
    return this.data.id
  }

  get encounterId(): string {
    return this.data.encounter.id
  }

  get patientName(): string | undefined {
    return `${this.data.patient.firstname} ${this.data.patient.lastname}`
  }

  get patientId(): string | null {
    const id = this.data.patient?.id
    return isValidPatientId(id) ? id : null
  }

  get payer(): string {
    return this.data.payer.name
  }

  get potentialAmount(): number | undefined {
    return this.data.service_totals?.potential_amount
  }

  get potentialAmountDisplay(): string | undefined {
    const amount = this.potentialAmount
    if (typeof amount !== 'number' || Number.isNaN(amount)) return undefined
    return this.t('common.unitsFull.currency', { count: amount })
  }

  get lastUpdated(): Date | undefined {
    if (!this.data.source_modified_at) return undefined
    return new Date(this.data.source_modified_at)
  }

  get lastUpdatedDisplay(): string {
    return dateFormatter(this.data.source_modified_at).display()
  }

  get claimStatus(): ClaimDomain.ClaimStatus {
    return this.data.status satisfies ClaimDomain.ClaimStatus
  }

  get claimStatusDisplay(): string {
    return this.t(`routes.claimFlow.1.claimStatus.${this.claimStatus}`)
  }

  get totals(): Schemas.PaymentBreakdown {
    return {
      billed_amount: this.data.service_totals?.billed_amount,
      allowed_amount: this.data.service_totals?.allowed_amount,
      paid_amount: this.data.service_totals?.paid_amount,
      denied_amount: this.data.service_totals?.denied_amount,
      potential_amount: this.data.service_totals?.potential_amount
    }
  }

  get allowedAmount(): number | undefined {
    return this.data.service_totals?.allowed_amount
  }

  get billedAmount(): number | undefined {
    return this.data.service_totals?.billed_amount
  }

  get paidAmount(): number | undefined {
    return this.data.service_totals?.paid_amount
  }

  get deniedAmount(): number | undefined {
    return this.data.service_totals?.denied_amount
  }

  get denialCodes(): string[] {
    return this.data.denialCodes || []
  }

  /** Only used for the ag-grid column definitions */
  get actions(): undefined {
    return undefined
  }

  get has837(): boolean {
    return this.data.has837
  }

  get ediFile(): GeneratedFileItem {
    return {
      claimId: this.uniqueId,
      type: 'EDI',
      name: `Claim_${this.id}.edi`,
      filename: `Claim_${this.id}.edi`,
      url: '',
      dateUploaded: this.data.recommendation?.created_at || 'N/A',
      uploadedAt: this.data.recommendation?.created_at || 'N/A',
      content: this.data.recommendation?.x12_837 || null,
      x12_837: this.data.recommendation?.x12_837 || null
    }
  }

  /**
   * Static
   */

  static createEntity(data: ClaimDomain.ClaimSummary, t: I18nHelpers['t']) {
    return new ClaimSummaryEntity(data, t)
  }
}

export type ClaimSummaryEntitiesResponse = {
  claims: ClaimSummaryEntity[]
  totalCount: number
  searchAfter?: (string | number)[]
}
