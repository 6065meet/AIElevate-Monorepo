import type { ICellRendererParams } from 'ag-grid-community'
import {
  FileCheck2Icon,
  MoreVertical,
  PowerOffIcon,
  Trash2Icon
} from 'lucide-react'
import { BasicMenu, MenuItem } from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { ContractsRowData } from '@/src/stores/ContractsStore'

export const ContractsActionsMenu = (
  params: ICellRendererParams<ContractsRowData>
) => {
  const { t } = useTypedI18n()
  const rowData = params.data

  if (!rowData) return null

  const handleViewRelatedClaims = () => {
    // TODO: Implement view related claims functionality
    console.log('View Related Claims for:', rowData.contractName)
  }

  const handleDeactivate = () => {
    // TODO: Implement deactivate functionality
    console.log('Deactivate:', rowData.contractName)
  }

  const handleDelete = () => {
    // TODO: Implement delete functionality
    console.log('Delete:', rowData.contractName)
  }

  const iconSize = 16
  const iconClass = 'mr-1'
  const menuItemClass = 'mb-2'
  return (
    <div className="w-full text-end pt-1">
      <BasicMenu icon={<MoreVertical size={16} />} variant="ghost" size="sm">
        <MenuItem onAction={handleViewRelatedClaims} className={menuItemClass}>
          <FileCheck2Icon size={iconSize} className={iconClass} />
          {t('routes.truePay.contracts.rowActionsMenu.viewRelatedClaims')}
        </MenuItem>
        <MenuItem onAction={handleDeactivate} className={menuItemClass}>
          <PowerOffIcon size={iconSize} className={iconClass} />
          {t('routes.truePay.contracts.rowActionsMenu.deactivate')}
        </MenuItem>
        <MenuItem onAction={handleDelete} className={menuItemClass}>
          <Trash2Icon size={iconSize} className={iconClass} />
          {t('routes.truePay.contracts.rowActionsMenu.delete')}
        </MenuItem>
      </BasicMenu>
    </div>
  )
}
