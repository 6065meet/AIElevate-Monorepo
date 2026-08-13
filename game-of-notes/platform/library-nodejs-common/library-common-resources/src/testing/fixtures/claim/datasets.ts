import { claim } from '../../../schemas/claims/claim'
import { ClaimDomain } from '../../../validators/domains/Claim'
import { createFixtures } from '../../utils'

/**
 * Dataset for claim documents.
 */
export const claimDatasets = {
  default: createFixtures(claim),
  summary: createFixtures(ClaimDomain.validators.ClaimSummarySchema),
  detail: createFixtures(ClaimDomain.validators.ClaimDetailSchema)
}
