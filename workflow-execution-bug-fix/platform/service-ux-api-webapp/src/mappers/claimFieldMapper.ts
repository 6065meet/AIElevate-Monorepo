import type { Schemas } from '@/library-common-resources/schemas'
import { ClaimDomain } from '@/library-common-resources/validators/domains/Claim'
import { CLAIM_FIELDS, type ClaimApiField } from '../config/claimFields'

/**
 * Convert API field name to Elasticsearch field name
 */
export function apiToEsField(apiField: ClaimApiField): string {
  return CLAIM_FIELDS[apiField]?.esField || apiField
}

/**
 * Transform Elasticsearch hit data to API format
 */
export function transformEsToApi(hit: any): ClaimDomain.ClaimSummary {
  const source = hit._source || hit

  const result = {
    id: source.id,
    patient: source.patient,
    encounter: source.encounter,
    payer: source.payer,
    organization_id: source.organization_id,
    status: source.status,
    // NOTE: Need to convert to ISO string to match the format expected, since
    // data is inconsistent in the ISO format from the source. We can
    // potentially remove this in the future.
    // - @tomeara (2025-09-05)
    source_modified_at: new Date(source.source_modified_at).toISOString(),
    has837: !!source.recommendation?.x12_837,
    allowedAmount: source.service_totals?.allowed_amount || 0,
    billedAmount: source.service_totals?.billed_amount || 0,
    paidAmount: source.service_totals?.paid_amount || 0,
    deniedAmount: source.service_totals?.denied_amount || 0,
    potentialAmount: source.service_totals?.potential_amount || 0
  } satisfies ClaimDomain.ClaimSummary

  return ClaimDomain.validators.ClaimSummarySchema.parse(result)
}

export function mapClaimToDetails(
  claim: Schemas.Claim
): ClaimDomain.ClaimDetail {
  return {
    ...claim,
    has837: !!claim.recommendation?.x12_837
  }
}
