import type { ICellRendererParams } from 'ag-grid-community'
import {
  ActionMenuCellRenderer,
  type ActionsMenuItem
} from '@/service-design-system'
import { StandardIcons } from '@/src/components/ui/StandardIcon'
import type { ClaimFlowV2ServiceEntity } from '@/src/entities/ClaimFlowV2ServiceEntity'
import { useStores } from '@/src/hooks/useStores'
import {
  handleDownloadEDI,
  handleShareLink,
  handleViewDetails
} from './ClaimFlowServicesTab.handlers'

const TRANS_BASE = 'routes.claimFlow.2.tabs.services' as const
const TRANS_BASE_ACTIONS = `${TRANS_BASE}.rowActionsMenu` as const

export function ClaimFlowServicesActionsMenuCellRenderer(
  params: ICellRendererParams<ClaimFlowV2ServiceEntity>
) {
  const { claimFlowServicesV2Store } = useStores()
  const { t } = claimFlowServicesV2Store
  const service = params.data

  if (!service) {
    return null
  }

  const viewDetailsHandler = handleViewDetails(claimFlowServicesV2Store)
  const shareLinkHandler = handleShareLink(claimFlowServicesV2Store)
  const downloadEDIHandler = handleDownloadEDI(claimFlowServicesV2Store)

  const menuItems: ActionsMenuItem<ClaimFlowV2ServiceEntity>[] = [
    {
      id: 'view-details',
      label: t(`${TRANS_BASE_ACTIONS}.viewDetails`),
      icon: StandardIcons.viewDetails,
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
      onAction: downloadEDIHandler,
      // The API normally resolves this for every service row. If a stale
      // denormalized service has no parent claim, do not present an action that
      // cannot issue a download request.
      isDisabled: rowData => !rowData.claimDocumentId
    }
  ]

  return <ActionMenuCellRenderer params={params} menuItems={menuItems} />
}
