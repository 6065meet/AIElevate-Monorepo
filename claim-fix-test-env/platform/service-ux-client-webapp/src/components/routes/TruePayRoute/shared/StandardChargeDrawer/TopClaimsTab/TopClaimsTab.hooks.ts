import { useEffect } from 'react'
import { useStores } from '@/src/hooks/useStores'
import type { TopClaim } from './TopClaimsTab.types'

// Custom hook to fetch and map claims data using TopClaimsStore
export const useTopClaimsData = (
  codeType?: string,
  code?: string,
  payerId?: string, // Should be the external_payer_id to match claim.payer.id
  payerName?: string
) => {
  const { topClaimsStore, organizationFilterStore } = useStores()

  // Get organization IDs from filter store - needs to be observed
  const organizationIds = organizationFilterStore.ids || []

  // Serialize organizationIds for stable dependency comparison
  const organizationIdsKey = organizationIds.join(',')

  // Fetch data when parameters change
  useEffect(() => {
    // Only fetch if we have the required parameters
    if (!codeType || !code) {
      // Clear any previously loaded claims to avoid showing stale data
      topClaimsStore.clear()
      return
    }

    // Note: Empty organizationIds array means ALL organizations are selected
    // Build request - include both payerId and payerName when available
    const request = {
      organizationIds,
      topN: 10,
      codeType,
      code,
      ...(payerId && { payerId }),
      ...(payerName && { payerName })
    }

    topClaimsStore.fetchTopClaims(request)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [codeType, code, payerId, payerName, organizationIdsKey])

  // Map entities to UI format - access the observable directly for reactivity
  const claims: TopClaim[] = topClaimsStore.claims.map(entity => ({
    potentialRevenue: entity.potentialRevenue,
    encounterId: entity.encounterId,
    uniqueId: entity.uniqueId,
    claimId: entity.claimId,
    lastProcessed: entity.lastProcessed
  }))

  return {
    claims,
    isLoading: topClaimsStore.loader.isLoading
  }
}
