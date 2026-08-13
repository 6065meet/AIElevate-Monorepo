import type { ICellRendererParams } from 'ag-grid-community'
import { ClaimFlowRouteSelectors } from '@/library-common-resources/testing/selectors/webapp'
import { BasicMenu, MenuItem } from '@/service-design-system'
import { StandardIcon } from '@/src/components/ui/StandardIcon'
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
    <div className="w-full text-end">
      <BasicMenu
        icon={<StandardIcon type="more" />}
        variant="ghost"
        size="sm"
        tooltip={{
          content: t('routes.claimFlow.1.rowActionsMenu.tooltip'),
          trigger: { isDisabled: true }
        }}
        data-testid={ClaimFlowRouteSelectors.rowActionsMenu}
        data-testid-key={claimSummaryEntity.id}
      >
        <MenuItem
          onAction={handleViewDetailsClick}
          data-testid={ClaimFlowRouteSelectors.rowActionsMenuItem}
          data-testid-key="view-details"
        >
          <StandardIcon type="maximize" className="mr-2" />
          {t('routes.claimFlow.1.rowActionsMenu.viewDetails')}
        </MenuItem>
        <MenuItem
          onAction={handleShareLinkClick}
          data-testid={ClaimFlowRouteSelectors.rowActionsMenuItem}
          data-testid-key="share-link"
        >
          <StandardIcon type="link" className="mr-2" />
          {t('routes.claimFlow.1.rowActionsMenu.shareLink')}
        </MenuItem>
        <MenuItem
          onAction={handleDownloadEDIClick}
          isDisabled={!claimSummaryEntity.has837}
          data-testid={ClaimFlowRouteSelectors.rowActionsMenuItem}
          data-testid-key="download-edi"
        >
          <StandardIcon type="download" className="mr-2" />
          {t('routes.claimFlow.1.rowActionsMenu.downloadEDI')}
        </MenuItem>
      </BasicMenu>
    </div>
  )
}
