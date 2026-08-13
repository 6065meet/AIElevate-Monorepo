import type { ClaimsV2Domain } from '@/library-common-resources/validators/domains/ClaimsV2'
import { dateFormatter } from '@/src/libs/helpers/dates'
import type { I18nHelpers } from '@/src/libs/i18n/i18nHelpers'

const TRANS_BASE = 'routes.claimFlow.2.claimDetails.tabs.files.types' as const

type ClaimFlowV2ClaimFileEntityI18n = Pick<I18nHelpers, 't'>

/**
 * Flat row entity used by the Claim Flow v2 claim-details Files tab.
 */
export class ClaimFlowV2ClaimFileEntity {
  private readonly _data: ClaimsV2Domain.ClaimsV2ClaimFile
  private readonly _i18n: ClaimFlowV2ClaimFileEntityI18n

  constructor(
    data: ClaimsV2Domain.ClaimsV2ClaimFile,
    i18n: ClaimFlowV2ClaimFileEntityI18n
  ) {
    this._data = data
    this._i18n = i18n
  }

  get id(): string {
    return this._data.id
  }

  get filename(): string {
    return this.name
  }

  get name(): string {
    return this._data.name
  }

  get type(): ClaimsV2Domain.ClaimsV2ClaimFileType {
    return this._data.type
  }

  get uploadedAt(): string {
    return this.dateUploaded
  }

  get dateUploaded(): string {
    return this._data.dateUploaded
  }

  get url(): string {
    return this._data.url
  }

  get content(): string | undefined {
    return this._data.content
  }

  get uploadedAtLabel(): string {
    return dateFormatter(this.dateUploaded).displayDateTime()
  }

  get uploadedAtSortValue(): number {
    const timestamp = Date.parse(this.dateUploaded)

    return Number.isNaN(timestamp) ? 0 : timestamp
  }

  get fileTypeLabel(): string {
    switch (this.type) {
      case 'EDI':
        return this._i18n.t(`${TRANS_BASE}.EDI`)
      case 'ERA':
        return this._i18n.t(`${TRANS_BASE}.ERA`)
      case 'PDF':
        return this._i18n.t(`${TRANS_BASE}.PDF`)
      case 'XML':
        return this._i18n.t(`${TRANS_BASE}.XML`)
      case 'CSV':
        return this._i18n.t(`${TRANS_BASE}.CSV`)
      case 'TXT':
        return this._i18n.t(`${TRANS_BASE}.TXT`)
      default:
        return this.type
    }
  }

  static createEntity(
    data: ClaimsV2Domain.ClaimsV2ClaimFile,
    i18n: ClaimFlowV2ClaimFileEntityI18n
  ): ClaimFlowV2ClaimFileEntity {
    return new ClaimFlowV2ClaimFileEntity(data, i18n)
  }
}
