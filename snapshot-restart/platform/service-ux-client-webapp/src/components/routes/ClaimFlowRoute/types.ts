export type ClaimTermsFilter =
  | 'patientName'
  | 'id'
  | 'patientId'
  | 'payer'
  | 'claimStatus'
  | 'encounterId'
  | 'denialCodes'

export type ClaimRangeFilter = 'potentialRevenue'

export type ClaimFlowsFilter = ClaimTermsFilter | ClaimRangeFilter
