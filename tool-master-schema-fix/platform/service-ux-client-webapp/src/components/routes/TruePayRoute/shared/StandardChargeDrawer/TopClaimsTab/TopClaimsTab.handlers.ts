import type { UseNavigateResult } from '@tanstack/react-router'
import type { GridReadyEvent, RowClickedEvent } from 'ag-grid-community'
import {
  type FeatureFlagReader,
  getClaimDetailLocationByFlags,
  getClaimFlowClaimsByIdsLocation
} from '@/src/utils/claimFlowNavigation'
import type { TopClaim } from './TopClaimsTab.types'

// Handle row click to navigate to claim details
export const handleRowClick = (
  navigate: UseNavigateResult<string>,
  event: RowClickedEvent<TopClaim>,
  featureFlagReader: FeatureFlagReader
) => {
  const claim = event.data
  if (!claim) return

  navigate(getClaimDetailLocationByFlags(claim.uniqueId, featureFlagReader))
}

// Make rows appear clickable
export const getRowClass = () => {
  return 'cursor-pointer hover:bg-muted/50'
}

// Auto-size columns when grid is ready
export const onGridReady = (event: GridReadyEvent) => {
  // Auto-size all columns to fit their content
  event.api.autoSizeAllColumns()
}

// Handle "Go to Top Claims" button click
export const handleGoToTopClaims = (
  navigate: UseNavigateResult<string>,
  claims: TopClaim[],
  featureFlagReader: FeatureFlagReader
) => {
  // Extract all claim IDs from the top claims
  const claimIds = claims.map(claim => claim.claimId)

  // Navigate to the version-appropriate claims grid, pre-filtered to these claims and
  // sorted by Potential Revenue descending to match the order in the top claims table.
  navigate(getClaimFlowClaimsByIdsLocation(claimIds, featureFlagReader))
}
