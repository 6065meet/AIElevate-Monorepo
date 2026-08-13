import type { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import type { EncounterDomain } from '@/library-common-resources/validators/domains/Encounter'
import {
  UNKNOWN_DENIAL_CODE,
  UNKNOWN_DENIAL_CODE_LABEL_KEY
} from '@/src/components/routes/ClaimFlowRoute/constants'
import { resolveDaysUntilDueFromAppealDeadline } from '@/src/libs/helpers/appealDeadline'
import type { I18nHelpers } from '@/src/libs/i18n/i18nHelpers'

type ClaimFlowV2EncounterEntityI18n = Pick<I18nHelpers, 't'>

/**
 * Flat row entity used by the Claim Flow v2 encounters DataGrid.
 * Maps nested API fields (payer) to column-friendly properties.
 */
export class ClaimFlowV2EncounterEntity {
  private readonly _data: EncounterDomain.EncounterListItem
  private readonly _i18n: ClaimFlowV2EncounterEntityI18n

  constructor(
    data: EncounterDomain.EncounterListItem,
    i18n: ClaimFlowV2EncounterEntityI18n
  ) {
    this._data = data
    this._i18n = i18n
  }

  get encounterId(): string {
    return this._data.id
  }

  /** Owning organization id — used to navigate to the org-scoped detail page. */
  get organizationId(): string | undefined {
    return this._data.organizationId
  }

  /** Owning organization display name — backs the "Organization" column. */
  get organizationName(): string | undefined {
    return this._data.organizationName
  }

  /** Denial codes with counts and (when the API provides them) descriptions. */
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

  /** Flat codes derived from `denialCodeItems` (column field / quick filter). */
  get denialCodes(): string[] {
    return this.denialCodeItems.map(item => item.code)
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

  get payerId(): string {
    return this._data.payer.id
  }

  get payerName(): string {
    return this._data.payer.name
  }

  get dateOfService(): string | undefined {
    return this._data.dateOfService
  }

  // null (→ "—") when there's no appeal deadline, rather than a fabricated 0,
  // so display, filter, sort and "X days" search all agree.
  get daysUntilDue(): number | null {
    return resolveDaysUntilDueFromAppealDeadline(this._data.appealDeadline)
  }

  get potentialAmount(): number {
    return this._data.potentialAmount
  }

  get billedAmount(): number {
    return this._data.billedAmount
  }

  get paidAmount(): number {
    return this._data.paidAmount
  }

  get deniedAmount(): number {
    return this._data.deniedAmount
  }

  get lastUpdated(): string {
    return this._data.lastUpdated
  }

  get deniedServicesCount(): number {
    return this._data.deniedServicesCount
  }

  get servicesCount(): number {
    return this._data.servicesCount
  }

  get status(): EncounterDomain.EncounterStatus {
    return this._data.status
  }

  get patientId(): string {
    return this._data.patientId
  }

  get patientName(): string {
    return this._data.patientName ?? ''
  }

  static createEntity(
    data: EncounterDomain.EncounterListItem,
    i18n: ClaimFlowV2EncounterEntityI18n
  ) {
    return new ClaimFlowV2EncounterEntity(data, i18n)
  }
}
