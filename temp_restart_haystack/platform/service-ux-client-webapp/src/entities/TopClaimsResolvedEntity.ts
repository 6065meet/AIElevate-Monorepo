import type { EmailDigestDomain } from '@/library-common-resources/validators/domains/EmailDigest'
import type { I18nHelpers } from '@/src/libs/i18n/i18nHelpers'
import {
  buildConsolidatedDenialCodes,
  type ConsolidatedDenialCode
} from './consolidatedDenialCode'

type RawClaim = NonNullable<
  NonNullable<
    NonNullable<EmailDigestDomain.EmailDigestWidgetKeyUpdatesTopClaimsResolvedResponse>['data']
  >['top_claims_resolved']
>[number]

/**
 * Entity for a single "top claims resolved" row within the Key Updates widget.
 * Centralises formatting (currency, claim ID) so components stay logic-free.
 */
export class TopClaimsResolvedEntity {
  private readonly _data: RawClaim
  private readonly _i18n: I18nHelpers

  constructor(data: RawClaim, i18nHelpers: I18nHelpers) {
    this._data = data
    this._i18n = i18nHelpers
  }

  get claimId(): number {
    return this._data.claim_id
  }

  /** Formatted revenue string, e.g. "$40,000.00" */
  get revenueFormatted(): string {
    return this._i18n.t('common.unitsFull.currency', {
      count: this._data.revenue
    })
  }

  /**
   * Deduplicated denial codes sorted alphanumerically ascending, each with an
   * occurrence count. Used to render consolidated badges in the Key Updates widget.
   */
  get consolidatedDenialCodes(): readonly ConsolidatedDenialCode[] {
    return buildConsolidatedDenialCodes(this._data.denial_codes)
  }
}
