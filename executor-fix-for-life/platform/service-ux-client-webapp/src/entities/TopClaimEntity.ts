import type { ClaimDomain } from '@/library-common-resources/validators/domains/Claim'
import { dateFormatter } from '../libs/helpers/dates'

/**
 * Entity class that wraps top claim data from the backend.
 * Provides accessors to map backend fields to front-end requirements.
 */
export class TopClaimEntity {
  private data: ClaimDomain.ClaimSummary

  constructor(data: ClaimDomain.ClaimSummary) {
    this.data = data
  }

  /**
   * Gets the Elasticsearch document ID used for API lookups
   */
  get uniqueId(): string {
    return this.data.uniqueId
  }

  /**
   * Gets the claim ID
   */
  get claimId(): string {
    return this.data.id
  }

  /**
   * Gets the encounter ID
   */
  get encounterId(): string {
    return this.data.encounter.id
  }

  /**
   * Gets the potential revenue/amount
   */
  get potentialRevenue(): number {
    return this.data.potentialAmount || 0
  }

  /**
   * Gets the last processed timestamp
   */
  get lastProcessed(): string {
    return dateFormatter(this.data.source_modified_at).display()
  }

  /**
   * Gets the raw data (for debugging or advanced use cases)
   */
  get rawData(): ClaimDomain.ClaimSummary {
    return this.data
  }
}
