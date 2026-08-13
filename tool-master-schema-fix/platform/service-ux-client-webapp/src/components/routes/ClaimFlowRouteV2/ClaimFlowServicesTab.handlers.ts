import type { RowClickedEvent } from 'ag-grid-community'
import { action } from 'mobx'
import type { ClaimFlowV2ServiceEntity } from '@/src/entities/ClaimFlowV2ServiceEntity'
import type { ClaimFlowServicesV2Store } from '@/src/stores/ClaimFlowServicesV2Store'
import { handleShareLink as createShareLinkHandler } from './ClaimFlowShareLink.handlers'
import { serviceDetailsLinkOptions } from './claimFlowV2RouteLinks'

/**
 * Handles row click events on the Claim Flow v2 services grid.
 * Navigates to the service details route.
 */
export const handleRowClick = (store: ClaimFlowServicesV2Store) => {
  const viewDetailsHandler = handleViewDetails(store)

  return action((event: RowClickedEvent<ClaimFlowV2ServiceEntity>) => {
    const service = event.data
    if (!service) return

    viewDetailsHandler(service)
  })
}

/**
 * Handler for viewing service details.
 */
export const handleViewDetails = (store: ClaimFlowServicesV2Store) =>
  action((rowData: ClaimFlowV2ServiceEntity) => {
    // Carry the row's organization so the detail page resolves directly to
    // this record instead of disambiguating a business id that spans orgs.
    store.ui.navigate(
      serviceDetailsLinkOptions({
        serviceId: rowData.id,
        organizationId: rowData.organizationId
      })
    )
  })

export const handleShareLink = (store: ClaimFlowServicesV2Store) =>
  createShareLinkHandler(store, {
    getUrl: (rowData: ClaimFlowV2ServiceEntity) =>
      store.router.buildLocation(
        serviceDetailsLinkOptions({
          serviceId: rowData.id,
          organizationId: rowData.organizationId
        })
      ).href
  })

/**
 * A service maps to a single claim, and each claim has a single EDI file, so the
 * download mirrors the claims list: hand the claim's EDI file to the store and let
 * the shared EdiDownload component fetch and download it as a single .edi file.
 */
export const handleDownloadEDI = (store: ClaimFlowServicesV2Store) =>
  action((rowData: ClaimFlowV2ServiceEntity) => {
    // A service row can only use the single-claim download endpoint after the
    // API has resolved its parent claim's Elasticsearch document id. Keep a
    // stale/malformed row from leaving EdiDownload mounted in a silent no-op
    // state with an undefined claim id.
    if (!rowData.claimDocumentId) {
      store.setEdiForDownload(null)
      return
    }

    store.setEdiForDownload(rowData.ediFile)
  })
