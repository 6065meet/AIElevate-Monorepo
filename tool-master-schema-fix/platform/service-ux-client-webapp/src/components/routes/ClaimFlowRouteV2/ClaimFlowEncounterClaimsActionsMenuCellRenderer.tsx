import type { ICellRendererParams } from 'ag-grid-community'
import {
  ActionMenuCellRenderer,
  type ActionsMenuItem
} from '@/service-design-system'
import { StandardIcons } from '@/src/components/ui/StandardIcon'
import type { ClaimFlowV2ClaimEntity } from '@/src/entities/ClaimFlowV2ClaimEntity'
import type { ClaimFlowEncounterClaimsV2Store } from '@/src/stores/ClaimFlowEncounterClaimsV2Store'
import {
  handleDownloadEDI,
  handleShareLink,
  handleViewDetails
} from './ClaimFlowEncounterClaimsList.handlers'

const TRANS_BASE = 'routes.claimFlow.2.tabs.claims' as const
const TRANS_BASE_ACTIONS = `${TRANS_BASE}.rowActionsMenu` as const

interface ClaimFlowEncounterClaimsActionsMenuCellRendererProps
  extends ICellRendererParams<ClaimFlowV2ClaimEntity> {
  store: ClaimFlowEncounterClaimsV2Store
}

export function ClaimFlowEncounterClaimsActionsMenuCellRenderer({
  store,
  ...params
}: ClaimFlowEncounterClaimsActionsMenuCellRendererProps) {
  const claim = params.data
  const { t } = store

  if (!claim) {
    return null
  }

  const viewDetailsHandler = handleViewDetails(store)
  const shareLinkHandler = handleShareLink(store)
  const downloadEDIHandler = handleDownloadEDI(store)

  const menuItems: ActionsMenuItem<ClaimFlowV2ClaimEntity>[] = [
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
      onAction: downloadEDIHandler
    }
  ]

  return <ActionMenuCellRenderer params={params} menuItems={menuItems} />
}
