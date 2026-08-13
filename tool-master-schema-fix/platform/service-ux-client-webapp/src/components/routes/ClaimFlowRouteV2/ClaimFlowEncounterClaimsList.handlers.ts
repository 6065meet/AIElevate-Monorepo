import type { RowClickedEvent } from 'ag-grid-community'
import { action } from 'mobx'
import type { ClaimFlowV2ClaimEntity } from '@/src/entities/ClaimFlowV2ClaimEntity'
import type { ClaimFlowEncounterClaimsV2Store } from '@/src/stores/ClaimFlowEncounterClaimsV2Store'
import { handleShareLink as createShareLinkHandler } from './ClaimFlowShareLink.handlers'

export const handleRowClick = (store: ClaimFlowEncounterClaimsV2Store) => {
  const viewDetailsHandler = handleViewDetails(store)

  return action((event: RowClickedEvent<ClaimFlowV2ClaimEntity>) => {
    const claim = event.data
    if (!claim) return

    viewDetailsHandler(claim)
  })
}

export const handleViewDetails = (store: ClaimFlowEncounterClaimsV2Store) =>
  action((rowData: ClaimFlowV2ClaimEntity) => {
    store.ui.navigate({
      to: '/claim-flow/2/claims/$claimId/details',
      params: {
        claimId: rowData.id
      }
    })
  })

export const handleShareLink = (store: ClaimFlowEncounterClaimsV2Store) =>
  createShareLinkHandler(store, {
    getUrl: (rowData: ClaimFlowV2ClaimEntity) =>
      store.router.buildLocation({
        to: '/claim-flow/2/claims/$claimId/details',
        params: { claimId: rowData.id }
      }).href
  })

export const handleDownloadEDI = (store: ClaimFlowEncounterClaimsV2Store) =>
  action((rowData: ClaimFlowV2ClaimEntity) => {
    store.setEdiForDownload(rowData.ediFile)
  })
