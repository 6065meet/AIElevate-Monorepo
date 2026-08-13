import type { RowClickedEvent } from 'ag-grid-community'
import { action } from 'mobx'
import { getExceptionMessage } from '@/library-common-resources/errors/exceptions'
import type { ClaimFlowV2ClaimFileEntity } from '@/src/entities/ClaimFlowV2ClaimFileEntity'
import { downloadBlob } from '@/src/libs/utils'
import type { ClaimFlowClaimDetailsFilesTabStore } from '@/src/stores/ClaimFlowClaimDetailsFilesTabStore'

const TRANS_BASE = 'routes.claimFlow.2.claimDetails.tabs.files' as const
const DOWNLOAD_TOAST_KEYS = {
  successTitle: `${TRANS_BASE}.downloadSuccess.title`,
  successDescription: `${TRANS_BASE}.downloadSuccess.description`,
  errorTitle: `${TRANS_BASE}.downloadError.title`,
  errorDescription: `${TRANS_BASE}.downloadError.description`
} as const
const OPEN_IN_NEW_TAB_TOAST_KEYS = {
  blockedTitle: `${TRANS_BASE}.openInNewTabBlocked.title`,
  blockedDescription: `${TRANS_BASE}.openInNewTabBlocked.description`,
  errorTitle: `${TRANS_BASE}.openInNewTabError.title`,
  errorDescription: `${TRANS_BASE}.openInNewTabError.description`
} as const

/**
 * Loads the files tab data for the active claim.
 */
export const handleLoadTab = (store: ClaimFlowClaimDetailsFilesTabStore) =>
  action((claimId: string) => {
    void store.loadTab(claimId)
  })

/**
 * Opens the selected file in a new browser tab.
 */
export const handleOpenFileInNewTab = (
  store: ClaimFlowClaimDetailsFilesTabStore
) =>
  action((file: ClaimFlowV2ClaimFileEntity) => {
    const newTab = window.open('', '_blank')

    if (!newTab) {
      store.ui.toast({
        title: store.t(OPEN_IN_NEW_TAB_TOAST_KEYS.blockedTitle),
        description: store.t(OPEN_IN_NEW_TAB_TOAST_KEYS.blockedDescription),
        variant: 'destructive'
      })
      return
    }

    try {
      newTab.opener = null
    } catch {
      // Some test and browser window implementations expose opener as read-only.
    }

    void store.fetchFile(file.id).then(
      action(async result => {
        if (result.status === 'skipped') {
          newTab.close()
          return
        }

        if (result.status === 'error') {
          newTab.close()
          store.ui.toast({
            title: store.t(OPEN_IN_NEW_TAB_TOAST_KEYS.errorTitle),
            description: store.t(OPEN_IN_NEW_TAB_TOAST_KEYS.errorDescription),
            variant: 'destructive'
          })
          return
        }

        try {
          const fileText = await result.blob.text()

          newTab.document.title = file.filename
          newTab.document.body.innerHTML = ''

          const pre = newTab.document.createElement('pre')
          pre.textContent = fileText
          pre.style.margin = '0'
          pre.style.whiteSpace = 'pre-wrap'
          pre.style.wordBreak = 'break-word'

          newTab.document.body.appendChild(pre)
          newTab.focus()
        } catch (error) {
          newTab.close()
          store.logger.error('Failed to open claim details file preview', {
            fileId: file.id,
            error: getExceptionMessage(error)
          })
          store.ui.toast({
            title: store.t(OPEN_IN_NEW_TAB_TOAST_KEYS.errorTitle),
            description: store.t(OPEN_IN_NEW_TAB_TOAST_KEYS.errorDescription),
            variant: 'destructive'
          })
        }
      })
    )
  })

/**
 * Opens the clicked file row in a new browser tab.
 */
export const handleRowClick = (store: ClaimFlowClaimDetailsFilesTabStore) => {
  const openFileInNewTabHandler = handleOpenFileInNewTab(store)

  return action((event: RowClickedEvent<ClaimFlowV2ClaimFileEntity>) => {
    const file = event.data

    if (!file) {
      return
    }

    openFileInNewTabHandler(file)
  })
}

/**
 * Downloads the selected file.
 */
export const handleDownloadFile = (store: ClaimFlowClaimDetailsFilesTabStore) =>
  action((file: ClaimFlowV2ClaimFileEntity) => {
    void store.fetchFile(file.id).then(
      action(result => {
        if (result.status === 'skipped') {
          return
        }

        if (result.status === 'error') {
          store.ui.toast({
            title: store.t(DOWNLOAD_TOAST_KEYS.errorTitle),
            description: store.t(DOWNLOAD_TOAST_KEYS.errorDescription),
            variant: 'destructive'
          })
          return
        }

        try {
          downloadBlob(result.blob, result.filename)
          store.ui.toast({
            title: store.t(DOWNLOAD_TOAST_KEYS.successTitle),
            description: store.t(DOWNLOAD_TOAST_KEYS.successDescription, {
              filename: result.filename
            }),
            variant: 'success'
          })
        } catch (error) {
          store.logger.error('Failed to trigger claim details file download', {
            fileId: file.id,
            error: getExceptionMessage(error)
          })
          store.ui.toast({
            title: store.t(DOWNLOAD_TOAST_KEYS.errorTitle),
            description: store.t(DOWNLOAD_TOAST_KEYS.errorDescription),
            variant: 'destructive'
          })
        }
      })
    )
  })
