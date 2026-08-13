import type { ICellRendererParams } from 'ag-grid-community'
import { ClaimFlowRouteSelectors } from '@/library-common-resources/testing/selectors/webapp'
import { ActionMenu, ActionMenuItem } from '@/service-design-system'
import { StandardIcons } from '@/src/components/ui/StandardIcon'
import type { ClaimSummaryEntity } from '@/src/entities/ClaimSummaryEntity'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

interface ClaimActionsMenuProps {
  params: ICellRendererParams<ClaimSummaryEntity>
  onViewDetails: (claim: ClaimSummaryEntity) => void
  onShareLink: (claim: ClaimSummaryEntity) => void
  onDownloadEDI: (claim: ClaimSummaryEntity) => void
}

export const ClaimActionsMenu = ({
  params,
  onViewDetails,
  onShareLink,
  onDownloadEDI
}: ClaimActionsMenuProps) => {
  const { t } = useTypedI18n()
  const claimSummaryEntity = params.data

  if (!claimSummaryEntity) return null

  const handleViewDetailsClick = () => {
    onViewDetails(claimSummaryEntity)
  }

  const handleShareLinkClick = () => {
    onShareLink(claimSummaryEntity)
  }

  const handleDownloadEDIClick = () => {
    onDownloadEDI(claimSummaryEntity)
  }

  return (
    <ActionMenu
      align="flex-end"
      testId={ClaimFlowRouteSelectors.rowActionsMenu}
      testIdKey={claimSummaryEntity.id}
    >
      <ActionMenuItem
        id="view-details"
        label={t('routes.claimFlow.1.rowActionsMenu.viewDetails')}
        icon={StandardIcons.maximize}
        onAction={handleViewDetailsClick}
        testId={ClaimFlowRouteSelectors.rowActionsMenuItem}
        testIdKey="view-details"
      />
      <ActionMenuItem
        id="share-link"
        label={t('routes.claimFlow.1.rowActionsMenu.shareLink')}
        icon={StandardIcons.link}
        onAction={handleShareLinkClick}
        testId={ClaimFlowRouteSelectors.rowActionsMenuItem}
        testIdKey="share-link"
      />
      <ActionMenuItem
        id="download-edi"
        label={t('routes.claimFlow.1.rowActionsMenu.downloadEDI')}
        icon={StandardIcons.download}
        onAction={handleDownloadEDIClick}
        isDisabled={!claimSummaryEntity.has837}
        testId={ClaimFlowRouteSelectors.rowActionsMenuItem}
        testIdKey="download-edi"
      />
    </ActionMenu>
  )
}
