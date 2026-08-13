import type { ICellRendererParams } from 'ag-grid-community'
import { Download, Link, Maximize2Icon, MoreVertical } from 'lucide-react'
import { BasicMenu, MenuItem } from '@/service-design-system'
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
        icon={<MoreVertical size={16} />}
        variant="ghost"
        size="sm"
        tooltip={{
          content: t('routes.claimFlow.rowActionsMenu.tooltip'),
          trigger: { isDisabled: true }
        }}
      >
        <MenuItem onAction={handleViewDetailsClick}>
          <Maximize2Icon size={16} className="mr-2" />
          {t('routes.claimFlow.rowActionsMenu.viewDetails')}
        </MenuItem>
        <MenuItem onAction={handleShareLinkClick}>
          <Link size={16} className="mr-2" />
          {t('routes.claimFlow.rowActionsMenu.shareLink')}
        </MenuItem>
        <MenuItem
          onAction={handleDownloadEDIClick}
          isDisabled={!claimSummaryEntity.has837}
        >
          <Download size={16} className="mr-2" />
          {t('routes.claimFlow.rowActionsMenu.downloadEDI')}
        </MenuItem>
      </BasicMenu>
    </div>
  )
}
