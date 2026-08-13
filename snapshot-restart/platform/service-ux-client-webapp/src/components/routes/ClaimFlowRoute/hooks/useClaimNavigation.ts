import { useCallback, useState } from 'react'
import type {
  ClaimSummaryEntitiesResponse,
  ClaimSummaryEntity
} from '@/src/entities/ClaimSummaryEntity'
import { getDebugLogger } from '@/src/libs/logger'
import type { ClaimFlowStore } from '@/src/stores/ClaimFlowStore'

export interface UseClaimNavigationProps {
  claimFlowStore: ClaimFlowStore
  claimsData: ClaimSummaryEntitiesResponse | undefined
  onViewDetails: (claim: ClaimSummaryEntity) => void
}

export const useClaimNavigation = ({
  claimFlowStore,
  claimsData,
  onViewDetails
}: UseClaimNavigationProps) => {
  const logger = getDebugLogger(true)

  const [pendingNavigation, setPendingNavigation] = useState<{
    direction: 1 | -1
    targetPage: number
  } | null>(null)

  // Helper function to calculate total pages
  const getTotalPages = useCallback(() => {
    return Math.ceil((claimsData?.totalCount || 0) / claimFlowStore.pageSize)
  }, [claimsData?.totalCount, claimFlowStore.pageSize])

  // Helper function to find the next different claim by ID
  const findNextDifferentClaimIndex = useCallback(
    (
      claims: ClaimSummaryEntity[],
      startIdx: number,
      direction: 1 | -1
    ): number => {
      if (claims.length === 0) return -1

      const currentClaimId = claims[startIdx]?.id
      if (!currentClaimId) return -1

      let idx = startIdx + direction
      let stepsChecked = 0

      // Check all claims in the direction, wrapping around if needed
      while (stepsChecked < claims.length) {
        // Wrap around within current page
        if (idx < 0) idx = claims.length - 1
        if (idx >= claims.length) idx = 0

        // If we found a different claim, return its index
        if (claims[idx]?.id !== currentClaimId) {
          return idx
        }

        idx += direction
        stepsChecked++
      }

      // All claims have the same ID
      return -1
    },
    []
  )

  // Function for claim navigation
  const handleCycleClaim = useCallback(
    ({
      claims,
      selectedClaim,
      direction
    }: {
      claims: ClaimSummaryEntity[]
      selectedClaim: ClaimSummaryEntity | null
      direction: 1 | -1
    }) => {
      if (!claims.length) return

      // Calculate total pages once to avoid duplicate computation
      const totalPages = getTotalPages()
      const hasMultipleClaims = claims.length > 1

      // Helper function to handle single page wrap-around navigation
      const handleSinglePageWrap = () => {
        if (hasMultipleClaims && selectedClaim) {
          const currentIdx = claims.findIndex(
            claim => claim.uniqueId === selectedClaim.uniqueId
          )
          if (currentIdx !== -1) {
            const nextDifferentIdx = findNextDifferentClaimIndex(
              claims,
              currentIdx,
              direction
            )
            if (nextDifferentIdx !== -1) {
              onViewDetails(claims[nextDifferentIdx])
            }
          }
        }
      }

      // If no selectedClaim (e.g., when loaded via direct URL), navigate to first/last claim on current page
      if (!selectedClaim) {
        const targetClaim =
          direction === 1 ? claims[0] : claims[claims.length - 1]
        onViewDetails(targetClaim)
        return
      }

      const idx = claims.findIndex(
        claim => claim.uniqueId === selectedClaim.uniqueId
      )
      if (idx === -1) {
        // Selected claim not found in current page, navigate to first/last claim
        logger.warn(
          `[ClaimFlowRoute] Selected claim not found in claims list: ${selectedClaim.uniqueId}. Navigating to ${direction === 1 ? 'first' : 'last'} claim on current page.`
        )
        const targetClaim =
          direction === 1 ? claims[0] : claims[claims.length - 1]
        onViewDetails(targetClaim)
        return
      }

      // Try to find the next different claim on the current page
      const nextDifferentIdx = findNextDifferentClaimIndex(
        claims,
        idx,
        direction
      )

      // If we found a different claim on the current page, navigate to it
      if (nextDifferentIdx !== -1) {
        onViewDetails(claims[nextDifferentIdx])
        return
      }

      // No different claim found on current page, try to navigate to another page
      const nextIdx = idx + direction

      // Handle going to previous page
      if (nextIdx < 0) {
        if (claimFlowStore.currentPage > 1) {
          // Go to previous page and select the last claim
          const previousPage = claimFlowStore.currentPage - 1
          setPendingNavigation({ direction: -1, targetPage: previousPage })
          claimFlowStore.handleNextOrBackClick(previousPage, claimsData)
          // Note: The actual claim selection will happen in the useEffect when data loads
          return
        }

        // Wrap around to last page (circular navigation) or last claim on current page
        if (totalPages > 1) {
          setPendingNavigation({ direction: -1, targetPage: totalPages })
          claimFlowStore.handleNextOrBackClick(totalPages, claimsData)
          return
        }

        handleSinglePageWrap()
        return
      }

      // Handle going to next page
      if (nextIdx > claims.length - 1) {
        if (claimFlowStore.currentPage < totalPages) {
          // Go to next page and select the first claim
          const nextPage = claimFlowStore.currentPage + 1
          setPendingNavigation({ direction: 1, targetPage: nextPage })
          claimFlowStore.handleNextOrBackClick(nextPage, claimsData)
          // Note: The actual claim selection will happen in the useEffect when data loads
          return
        }

        // Wrap around to first page (circular navigation) or first claim on current page
        if (totalPages > 1) {
          setPendingNavigation({ direction: 1, targetPage: 1 })
          claimFlowStore.handleNextOrBackClick(1, claimsData)
          return
        }

        handleSinglePageWrap()
        return
      }

      const nextClaim = claims[nextIdx]
      onViewDetails(nextClaim)
    },
    [
      claimFlowStore,
      claimsData,
      onViewDetails,
      logger,
      getTotalPages,
      findNextDifferentClaimIndex
    ]
  )

  // Utility to check if previous/next navigation is allowed
  const canCycleClaim = useCallback(
    ({
      claims,
      selectedClaim,
      direction
    }: {
      claims: ClaimSummaryEntity[]
      selectedClaim: ClaimSummaryEntity | null
      direction: 1 | -1
    }) => {
      if (!claims?.length) return false

      // If selectedClaim is null (e.g., when loading via direct URL),
      // disable navigation as the claim is not part of the current page results
      if (!selectedClaim) {
        return false
      }

      const idx = claims.findIndex(
        claim => claim.uniqueId === selectedClaim.uniqueId
      )
      if (idx === -1) {
        // Selected claim not found in current page claims, disable navigation
        return false
      }

      const totalPages = getTotalPages()

      // If there are multiple pages, we can navigate (assume other pages have different claims)
      if (totalPages > 1) {
        return true
      }

      // For single page, check if there's at least one different claim
      const currentClaimId = selectedClaim.uniqueId
      const hasAnyDifferentClaim = claims.some(
        claim => claim.uniqueId !== currentClaimId
      )

      return hasAnyDifferentClaim
    },
    [getTotalPages]
  )

  return {
    pendingNavigation,
    setPendingNavigation,
    handleCycleClaim,
    canCycleClaim
  }
}
