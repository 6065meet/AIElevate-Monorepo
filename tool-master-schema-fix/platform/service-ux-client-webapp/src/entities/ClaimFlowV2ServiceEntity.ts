import type { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import {
  isServiceDenied,
  isServicePaid
} from '@/library-common-resources/validators/domains/Common/entities/serviceStatus'
import type { ServiceDomain } from '@/library-common-resources/validators/domains/Service'
import {
  UNKNOWN_DENIAL_CODE,
  UNKNOWN_DENIAL_CODE_LABEL_KEY
} from '@/src/components/routes/ClaimFlowRoute/constants'
import type { ServiceStatus } from '@/src/entities/ClaimEntity'
import type { GeneratedFileItem } from '@/src/entities/types'
import { resolveDaysUntilDueFromAppealDeadline } from '@/src/libs/helpers/appealDeadline'
import type { I18nHelpers } from '@/src/libs/i18n/i18nHelpers'

type ClaimFlowV2ServiceEntityI18n = Pick<I18nHelpers, 't'>

/**
 * Flat row entity used by the Claim Flow v2 services DataGrid.
 * Maps nested API fields (payer, procedure) to column-friendly properties.
 */
export class ClaimFlowV2ServiceEntity {
  private readonly _data: ServiceDomain.ServiceListItem
  private readonly _i18n: ClaimFlowV2ServiceEntityI18n

  constructor(
    data: ServiceDomain.ServiceListItem,
    i18n: ClaimFlowV2ServiceEntityI18n
  ) {
    this._data = data
    this._i18n = i18n
  }

  get id(): string {
    return this._data.id
  }

  get claimId(): string | undefined {
    return this._data.claimId
  }

  /** Owning organization id — used to navigate to the org-scoped detail page. */
  get organizationId(): string | undefined {
    return this._data.organizationId
  }

  /** Owning organization display name — backs the "Organization" column. */
  get organizationName(): string | undefined {
    return this._data.organizationName
  }

  /**
   * The parent claim's Elasticsearch document `_id` — the unique handle used to
   * fetch the claim's EDI file (the business `claimId` is not guaranteed unique).
   */
  get claimDocumentId(): string | undefined {
    return this._data.claimDocumentId
  }

  get encounterId(): string | undefined {
    return this._data.encounterId
  }

  get description(): string {
    return this._data.description
  }

  get procedureCode(): string | null | undefined {
    return this._data.procedureCode
  }

  get procedureType(): string | null | undefined {
    return this._data.procedureType
  }

  /**
   * Denial codes with counts and (when available) descriptions — the union of
   * the service's CARC and RARC codes.
   */
  get denialCodeItems(): CommonDomain.DenialCodeItem[] {
    const unknownLabel = this._i18n.t(UNKNOWN_DENIAL_CODE_LABEL_KEY)
    return (this._data.denialCodeItems ?? []).map(item => {
      const code = item.code.trim() || UNKNOWN_DENIAL_CODE
      if (code === UNKNOWN_DENIAL_CODE) {
        return { ...item, code: unknownLabel }
      }
      return { ...item, code }
    })
  }

  /** Flat codes derived from `denialCodeItems` (the "Denial Codes" column field). */
  get denialCodes(): string[] {
    return this.denialCodeItems.map(item => item.code)
  }

  /**
   * Business payment status of the service line (denied / paid / adjusted),
   * derived through the platform-wide predicates in the common library so
   * grids, detail views, and the API classify a service the same way.
   */
  get serviceStatus(): ServiceStatus {
    const paymentShape = {
      payment: {
        denied_amount: this.deniedAmount,
        paid_amount: this.paidAmount
      }
    }

    if (isServiceDenied(paymentShape)) {
      return 'denied'
    }

    if (isServicePaid(paymentShape)) {
      return 'paid'
    }

    return 'adjusted'
  }

  /**
   * First non-empty denial-code description, or null when none is available.
   * Used as descriptive body copy where the service's denial context is shown
   * (e.g. the claim-details Services tab cards).
   */
  get firstDenialCodeDescription(): string | null {
    const description = this.denialCodeItems
      .map(item => item.description?.trim())
      .find(itemDescription => Boolean(itemDescription))

    return description ?? null
  }

  // Days Until Due is now() − appeal_deadline — the same calculation as the
  // claims/encounters lists (and the days_until_due_date runtime field used for
  // sort/filter/search). null (→ "—") when appeal_deadline is absent, so display
  // and the blank Appeal Deadline agree (AI-14346).
  get daysUntilDue(): number | null {
    return resolveDaysUntilDueFromAppealDeadline(this._data.appealDeadline)
  }

  get billedAmount(): number | null | undefined {
    return this._data.billedAmount
  }

  get paidAmount(): number | null | undefined {
    return this._data.paidAmount
  }

  get deniedAmount(): number | null | undefined {
    return this._data.deniedAmount
  }

  get allowedAmount(): number | null | undefined {
    return this._data.allowedAmount
  }

  get potentialAmount(): number | null {
    return this._data.potentialAmount ?? null
  }

  get appealStatus(): ServiceDomain.ServiceAppealStatus {
    return this._data.appealStatus
  }

  get serviceStart(): string | undefined {
    return this._data.serviceStart
  }

  get serviceEnd(): string | undefined {
    return this._data.serviceEnd
  }

  get lastUpdated(): string | undefined {
    return this._data.lastUpdated
  }

  // Part 4 scaffold column — empty until the ingest pipeline lands the source.
  get providerNpi(): string | undefined {
    return this._data.providerNpi
  }

  get appealDeadline(): string | undefined {
    return this._data.appealDeadline
  }

  get patientId(): string {
    return this._data.patientId
  }

  get patientName(): string {
    return this._data.patientName
  }

  /** Payer name string — used by createPayerIconCellRenderer (expects `payerName`). */
  get payerName(): string {
    return this._data.payer.name
  }

  /** Mapped to the `payer` column field in the grid (backend columnId is 'payer'). */
  get payer(): string {
    return this.payerName
  }

  get payerId(): string {
    return this._data.payer.id
  }

  get ediFile(): GeneratedFileItem {
    return {
      // The claim's ES document _id — what the EDI endpoint fetches by, mirroring
      // the claims list (which keys its ediFile off the claim's `_id`).
      claimId: this.claimDocumentId,
      type: 'EDI',
      // Identical file to the claims list, so use the same name: Claim_<business
      // claim id>.edi (the claims list builds it from the same business claimId).
      name: `Claim_${this.claimId}.edi`,
      filename: `Claim_${this.claimId}.edi`,
      url: '',
      dateUploaded: '',
      uploadedAt: '',
      content: null,
      x12_837: null
    }
  }

  static createEntity(
    data: ServiceDomain.ServiceListItem,
    i18n: ClaimFlowV2ServiceEntityI18n
  ) {
    return new ClaimFlowV2ServiceEntity(data, i18n)
  }
}
