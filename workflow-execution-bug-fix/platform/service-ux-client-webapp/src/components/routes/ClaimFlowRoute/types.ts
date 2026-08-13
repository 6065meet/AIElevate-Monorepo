export type ClaimTermsFilter =
  | 'patientName'
  | 'id'
  | 'patientId'
  | 'payer'
  | 'claimStatus'
  | 'encounterId'

export type ClaimRangeFilter = 'potentialRevenue'

export type ClaimFlowsFilter = ClaimTermsFilter | ClaimRangeFilter
