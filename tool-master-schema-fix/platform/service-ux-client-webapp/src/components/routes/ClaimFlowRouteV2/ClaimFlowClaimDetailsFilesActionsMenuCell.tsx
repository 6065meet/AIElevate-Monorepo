import type { ICellRendererParams } from 'ag-grid-community'
import { TestSelectors } from '@/library-common-resources/testing'
import { BasicMenu, MenuItem } from '@/service-design-system'
import { StandardIcon } from '@/src/components/ui/StandardIcon'
import type { ClaimFlowV2ClaimFileEntity } from '@/src/entities/ClaimFlowV2ClaimFileEntity'
import type { ClaimFlowClaimDetailsFilesTabStore } from '@/src/stores/ClaimFlowClaimDetailsFilesTabStore'
import {
  handleDownloadFile,
  handleOpenFileInNewTab
} from './ClaimFlowClaimDetailsFilesTab.handlers'

const TRANS_BASE = 'routes.claimFlow.2.claimDetails.tabs.files.actions' as const
const Selectors = TestSelectors.webapp.ClaimFlowClaimDetailsFilesTabSelectors

interface ClaimFlowClaimDetailsFilesActionsMenuCellProps {
  params: ICellRendererParams<ClaimFlowV2ClaimFileEntity>
  store: ClaimFlowClaimDetailsFilesTabStore
}

/**
 * Row actions menu for claim-details files.
 */
export function ClaimFlowClaimDetailsFilesActionsMenuCell({
  params,
  store
}: ClaimFlowClaimDetailsFilesActionsMenuCellProps) {
  const file = params.data

  if (!file) {
    return null
  }

  const isProcessing = store.isProcessingFile(file.id)
  const openFileInNewTabHandler = handleOpenFileInNewTab(store)
  const downloadFileHandler = handleDownloadFile(store)

  return (
    <BasicMenu
      ariaLabel={store.t(`${TRANS_BASE}.moreOptions`)}
      variant="ghost"
      size="icon"
      icon={<StandardIcon type="more" />}
      tooltip={{
        content: store.t(`${TRANS_BASE}.moreOptions`)
      }}
      testIdKey={Selectors.rowActionsMenuKey}
    >
      <MenuItem
        id={Selectors.rowActionsOpenInNewTab}
        textValue={store.t(`${TRANS_BASE}.openInNewTab`)}
        onAction={() => openFileInNewTabHandler(file)}
        isDisabled={isProcessing}
      >
        <StandardIcon type="maximize" />
        {store.t(`${TRANS_BASE}.openInNewTab`)}
      </MenuItem>
      <MenuItem
        id={Selectors.rowActionsDownload}
        textValue={store.t(`${TRANS_BASE}.download`)}
        onAction={() => downloadFileHandler(file)}
        isDisabled={isProcessing}
      >
        <StandardIcon type="download" />
        {store.t(`${TRANS_BASE}.download`)}
      </MenuItem>
    </BasicMenu>
  )
}
