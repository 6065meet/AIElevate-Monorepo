import type { ClaimsV2Domain } from '@/library-common-resources/validators/domains/ClaimsV2'
import type { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import {
  UNKNOWN_DENIAL_CODE,
  UNKNOWN_DENIAL_CODE_LABEL_KEY
} from '@/src/components/routes/ClaimFlowRoute/constants'
import type { GeneratedFileItem } from '@/src/entities/types'
import { resolveDaysUntilDueFromAppealDeadline } from '@/src/libs/helpers/appealDeadline'
import type { I18nHelpers } from '@/src/libs/i18n/i18nHelpers'

type ClaimFlowV2ClaimEntityI18n = Pick<I18nHelpers, 't'>

/**
 * Flat row entity used by the Claim Flow v2 claims DataGrid.
 * Maps nested API fields (payer/patient) to column-friendly properties.
 */
export class ClaimFlowV2ClaimEntity {
  private readonly _data: ClaimsV2Domain.ClaimsV2ListItem
  private readonly _i18n: ClaimFlowV2ClaimEntityI18n

  constructor(
    data: ClaimsV2Domain.ClaimsV2ListItem,
    i18n: ClaimFlowV2ClaimEntityI18n
  ) {
    this._data = data
    this._i18n = i18n
  }

  get id(): string {
    return this._data.id
  }

  get claimDisplayId(): string {
    return this._data.claimId
  }

  /** Denial codes with counts and (when the API provides them) descriptions. */
  get denialCodeItems(): CommonDomain.DenialCodeItem[] {
    const unknownLabel = this._i18n.t(UNKNOWN_DENIAL_CODE_LABEL_KEY)
    return (this._data.denialCodeItems ?? []).map(item => {
      // Normalise blank/whitespace codes (backend safety net: some adjustments
      // arrive with an empty string rather than the explicit sentinel).
      const code = item.code.trim() || UNKNOWN_DENIAL_CODE
      if (code === UNKNOWN_DENIAL_CODE) {
        return { ...item, code: unknownLabel }
      }
      return { ...item, code }
    })
  }

  /** Flat codes derived from `denialCodeItems` (column field / quick filter). */
  get denialCodes(): string[] {
    return this.denialCodeItems.map(item => item.code)
  }

  get encounterId(): string | undefined {
    return this._data.encounter?.id
  }

  /** Owning organization display name — backs the "Organization" column. */
  get organizationName(): string | undefined {
    return this._data.organizationName
  }

  get payerId(): string {
    return this._data.payer.id
  }

  get payerName(): string {
    return this._data.payer.name
  }

  get contractId(): string | null {
    const contractId = this._data.contractId

    if (typeof contractId !== 'string' || contractId.trim().length === 0) {
      return null
    }

    return contractId.trim()
  }

  get contractName(): string | null {
    const contractName = this._data.contractName

    if (typeof contractName !== 'string' || contractName.trim().length === 0) {
      return null
    }

    return contractName.trim()
  }

  get dateOfService(): string | undefined {
    return this._data.dateOfService
  }

  // null (→ "—") when there's no appeal deadline, rather than a fabricated 0.
  // The appeal_deadline_computed runtime field likewise has no value for these
  // rows, so display, filter, sort and "X days" search all agree.
  get daysUntilDue(): number | null {
    return resolveDaysUntilDueFromAppealDeadline(this._data.appealDeadline)
  }

  get appealDeadline(): string | null {
    const appealDeadline = this._data.appealDeadline

    if (
      typeof appealDeadline !== 'string' ||
      appealDeadline.trim().length === 0
    ) {
      return null
    }

    return appealDeadline.trim()
  }

  get potentialAmount(): number {
    return this._data.potentialAmount
  }

  get appealStatus(): ClaimsV2Domain.ClaimsV2AppealStatus {
    return this._data.appealStatus
  }

  get deniedServicesCount(): number {
    return this._data.deniedServicesCount
  }

  get servicesCount(): number {
    return this._data.servicesCount
  }

  get lastUpdated(): string {
    return this._data.lastUpdated
  }

  get sourceModifiedAt(): string | undefined {
    return this._data.sourceModifiedAt
  }

  get patientId(): string {
    return this._data.patient.id
  }

  get patientName(): string {
    return this._data.patient.name
  }

  get ediFile(): GeneratedFileItem {
    return {
      claimId: this.id,
      type: 'EDI',
      name: `Claim_${this.claimDisplayId}.edi`,
      filename: `Claim_${this.claimDisplayId}.edi`,
      url: '',
      dateUploaded: this.lastUpdated,
      uploadedAt: this.lastUpdated,
      content: null,
      x12_837: null
    }
  }

  static createEntity(
    data: ClaimsV2Domain.ClaimsV2ListItem,
    i18n: ClaimFlowV2ClaimEntityI18n
  ) {
    return new ClaimFlowV2ClaimEntity(data, i18n)
  }
}
