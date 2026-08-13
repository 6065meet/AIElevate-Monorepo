import type { EmailDigestDomain } from '@/library-common-resources/validators/domains/EmailDigest'
import type { I18nHelpers } from '@/src/libs/i18n/i18nHelpers'
import {
  buildConsolidatedDenialCodes,
  type ConsolidatedDenialCode
} from './consolidatedDenialCode'

export type { ConsolidatedDenialCode }

type RawClaim = NonNullable<
  NonNullable<EmailDigestDomain.EmailDigestWidgetTopNewDenialClaimsResponse>['data']
>[number]

/**
 * Entity for a single "top new denial claim" row within the Action Items widget.
 * Centralises formatting (currency, claim ID string) so components stay logic-free.
 */
export class TopNewDenialClaimEntity {
  private readonly _data: RawClaim
  private readonly _i18n: I18nHelpers

  constructor(data: RawClaim, i18nHelpers: I18nHelpers) {
    this._data = data
    this._i18n = i18nHelpers
  }

  get claimId(): number {
    return this._data.claim_id
  }

  /** Compact currency string, e.g. "$150K" */
  get potentialRevenueFormatted(): string {
    return this._i18n.t('common.unitsShort.currency', {
      count: this._data.potential_revenue
    })
  }

  /**
   * Deduplicated denial codes sorted alphanumerically ascending, each with an
   * occurrence count. Used to render consolidated badges in the Action Items widget.
   */
  get consolidatedDenialCodes(): readonly ConsolidatedDenialCode[] {
    return buildConsolidatedDenialCodes(
      this._data.denial_codes.map(d => d.code)
    )
  }
}
