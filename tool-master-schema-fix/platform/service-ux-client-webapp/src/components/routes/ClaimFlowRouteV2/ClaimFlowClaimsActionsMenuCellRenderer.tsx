import type { ICellRendererParams } from 'ag-grid-community'
import {
  ActionMenuCellRenderer,
  type ActionsMenuItem
} from '@/service-design-system'
import { StandardIcons } from '@/src/components/ui/StandardIcon'
import type { ClaimFlowV2ClaimEntity } from '@/src/entities/ClaimFlowV2ClaimEntity'
import { useStores } from '@/src/hooks/useStores'
import {
  handleDownloadEDI,
  handleShareLink,
  handleViewDetails
} from './ClaimFlowClaimsTab.handlers'

const TRANS_BASE = 'routes.claimFlow.2.tabs.claims' as const
const TRANS_BASE_ACTIONS = `${TRANS_BASE}.rowActionsMenu` as const

export function ClaimFlowClaimsActionsMenuCellRenderer(
  params: ICellRendererParams<ClaimFlowV2ClaimEntity>
) {
  const { claimFlowClaimsV2Store } = useStores()
  const { t } = claimFlowClaimsV2Store
  const claim = params.data

  if (!claim) {
    return null
  }

  const viewDetailsHandler = handleViewDetails(claimFlowClaimsV2Store)
  const shareLinkHandler = handleShareLink(claimFlowClaimsV2Store)
  const downloadEDIHandler = handleDownloadEDI(claimFlowClaimsV2Store)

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
