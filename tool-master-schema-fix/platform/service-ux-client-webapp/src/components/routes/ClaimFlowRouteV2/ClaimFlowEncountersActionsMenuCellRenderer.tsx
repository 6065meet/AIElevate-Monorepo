import type { ICellRendererParams } from 'ag-grid-community'
import { useState } from 'react'
import {
  ActionMenuCellRenderer,
  type ActionsMenuItem
} from '@/service-design-system'
import { StandardIcons } from '@/src/components/ui/StandardIcon'
import type { ClaimFlowV2EncounterEntity } from '@/src/entities/ClaimFlowV2EncounterEntity'
import { useStores } from '@/src/hooks/useStores'
import {
  handleDownloadEdiFiles,
  handleShareLink,
  handleViewDetails
} from './ClaimFlowEncountersTab.handlers'

const TRANS_BASE = 'routes.claimFlow.2.tabs.encounters' as const
const TRANS_BASE_ACTIONS = `${TRANS_BASE}.rowActionsMenu` as const

export function ClaimFlowEncountersActionsMenuCellRenderer(
  params: ICellRendererParams<ClaimFlowV2EncounterEntity>
) {
  const { claimFlowEncountersV2Store } = useStores()
  const { t } = claimFlowEncountersV2Store
  const [isDownloading, setIsDownloading] = useState(false)
  const encounter = params.data

  if (!encounter) {
    return null
  }

  const viewDetailsHandler = handleViewDetails(claimFlowEncountersV2Store)
  const shareLinkHandler = handleShareLink(claimFlowEncountersV2Store)
  const downloadEdiFilesHandler = handleDownloadEdiFiles(
    claimFlowEncountersV2Store,
    {
      isDownloading,
      setIsDownloading
    }
  )

  const menuItems: ActionsMenuItem<ClaimFlowV2EncounterEntity>[] = [
    {
      id: 'view-details',
      label: t(`${TRANS_BASE_ACTIONS}.viewDetails`),
      icon: StandardIcons.maximize,
      onAction: viewDetailsHandler
    },
    {
      id: 'share-link',
      label: t(`${TRANS_BASE_ACTIONS}.shareLink`),
      icon: StandardIcons.link,
      onAction: shareLinkHandler
    },
    {
      id: 'download-edi',
      label: t(`${TRANS_BASE_ACTIONS}.downloadEDI`),
      icon: StandardIcons.download,
      onAction: downloadEdiFilesHandler,
      isDisabled: isDownloading
    }
  ]

  return <ActionMenuCellRenderer params={params} menuItems={menuItems} />
}
