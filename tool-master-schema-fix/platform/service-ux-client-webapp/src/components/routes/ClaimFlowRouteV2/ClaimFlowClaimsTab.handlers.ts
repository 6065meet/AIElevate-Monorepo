import type { RowClickedEvent } from 'ag-grid-community'
import { action } from 'mobx'
import type { ClaimFlowV2ClaimEntity } from '@/src/entities/ClaimFlowV2ClaimEntity'
import type { ClaimFlowClaimsV2Store } from '@/src/stores/ClaimFlowClaimsV2Store'
import { handleShareLink as createShareLinkHandler } from './ClaimFlowShareLink.handlers'

/**
 * Handles row click events on the Claim Flow v2 claims grid.
 * Navigates to the claim details route.
 */
export const handleRowClick = (store: ClaimFlowClaimsV2Store) => {
  const viewDetailsHandler = handleViewDetails(store)

  return action((event: RowClickedEvent<ClaimFlowV2ClaimEntity>) => {
    const claim = event.data
    if (!claim) return

    viewDetailsHandler(claim)
  })
}

/**
 * Handler for viewing claim details.
 */
export const handleViewDetails = (store: ClaimFlowClaimsV2Store) =>
  action((rowData: ClaimFlowV2ClaimEntity) => {
    store.ui.navigate({
      to: '/claim-flow/2/claims/$claimId/details',
      params: {
        claimId: rowData.id
      }
    })
  })

export const handleShareLink = (store: ClaimFlowClaimsV2Store) =>
  createShareLinkHandler(store, {
    getUrl: (rowData: ClaimFlowV2ClaimEntity) =>
      store.router.buildLocation({
        to: '/claim-flow/2/claims/$claimId/details',
        params: { claimId: rowData.id }
      }).href
  })

export const handleDownloadEDI = (store: ClaimFlowClaimsV2Store) =>
  action((rowData: ClaimFlowV2ClaimEntity) => {
    store.setEdiForDownload(rowData.ediFile)
  })
