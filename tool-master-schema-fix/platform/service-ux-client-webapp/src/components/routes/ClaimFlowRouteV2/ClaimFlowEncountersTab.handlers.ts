import type { RowClickedEvent } from 'ag-grid-community'
import { action } from 'mobx'
import type { ClaimFlowV2EncounterEntity } from '@/src/entities/ClaimFlowV2EncounterEntity'
import { downloadBlob } from '@/src/libs/utils'
import type { ClaimFlowEncountersV2Store } from '@/src/stores/ClaimFlowEncountersV2Store'
import { handleShareLink as createShareLinkHandler } from './ClaimFlowShareLink.handlers'
import { encounterDetailsLinkOptions } from './claimFlowV2RouteLinks'

const TRANS_BASE = 'routes.claimFlow.2.tabs.encounters' as const
const TRANS_BASE_DOWNLOAD = `${TRANS_BASE}.downloadEdiFile` as const

interface HandleDownloadEdiFilesOptions {
  isDownloading: boolean
  setIsDownloading: (isDownloading: boolean) => void
}

/**
 * Handles row click events on the Claim Flow v2 encounters grid.
 * Navigates to the encounter details route.
 */
export const handleRowClick = (store: ClaimFlowEncountersV2Store) => {
  const viewDetailsHandler = handleViewDetails(store)

  return action((event: RowClickedEvent<ClaimFlowV2EncounterEntity>) => {
    const encounter = event.data
    if (!encounter) return

    viewDetailsHandler(encounter)
  })
}

/**
 * Handler for viewing encounter details.
 */
export const handleViewDetails = (store: ClaimFlowEncountersV2Store) =>
  action((rowData: ClaimFlowV2EncounterEntity) => {
    // Carry the row's organization so the detail page resolves directly to
    // this record instead of disambiguating a business id that spans orgs.
    store.ui.navigate(
      encounterDetailsLinkOptions({
        encounterId: rowData.encounterId,
        organizationId: rowData.organizationId
      })
    )
  })

export const handleShareLink = (store: ClaimFlowEncountersV2Store) =>
  createShareLinkHandler(store, {
    getUrl: (rowData: ClaimFlowV2EncounterEntity) =>
      store.router.buildLocation(
        encounterDetailsLinkOptions({
          encounterId: rowData.encounterId,
          organizationId: rowData.organizationId
        })
      ).href
  })

export const handleDownloadEdiFiles = (
  store: ClaimFlowEncountersV2Store,
  { isDownloading, setIsDownloading }: HandleDownloadEdiFilesOptions
) =>
  action(async (rowData: ClaimFlowV2EncounterEntity) => {
    if (isDownloading) {
      return
    }

    // The download must be scoped to a single org because encounter ids are not
    // globally unique. A row without an org can't be scoped safely, so fail
    // rather than risk pulling another org's EDI files.
    const { organizationId } = rowData
    if (!organizationId) {
      store.ui.toast({
        title: store.t(`${TRANS_BASE_DOWNLOAD}.failure.title`),
        description: store.t(`${TRANS_BASE_DOWNLOAD}.failure.description`),
        variant: 'destructive'
      })
      return
    }

    setIsDownloading(true)

    try {
      const result =
        await store.environment.claimsV1RestService.getBulkClaimEdiArchiveByEncounter(
          { encounterId: rowData.encounterId },
          {
            // Encounter ids are not globally unique; scope the download to this
            // row's org so it can't pull EDI files from other orgs that share
            // the same encounter id.
            organizationId,
            includeManifest: true
          }
        )

      // 204 No Content: the encounter has no EDI files to download (an orphan
      // encounter, or one this user can't see). Inform rather than error.
      if (!result) {
        store.ui.toast({
          title: store.t(`${TRANS_BASE_DOWNLOAD}.empty.title`),
          description: store.t(`${TRANS_BASE_DOWNLOAD}.empty.description`),
          variant: 'default'
        })
        return
      }

      const { blob, filename } = result

      downloadBlob(blob, filename)

      store.ui.toast({
        title: store.t(`${TRANS_BASE_DOWNLOAD}.success.title`),
        description: store.t(`${TRANS_BASE_DOWNLOAD}.success.description`, {
          filename
        }),
        variant: 'success'
      })
    } catch {
      store.ui.toast({
        title: store.t(`${TRANS_BASE_DOWNLOAD}.failure.title`),
        description: store.t(`${TRANS_BASE_DOWNLOAD}.failure.description`),
        variant: 'destructive'
      })
    } finally {
      setIsDownloading(false)
    }
  })
