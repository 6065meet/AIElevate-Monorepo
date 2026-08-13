import type { NavigateOptions } from '@tanstack/react-router'
import type { ICellRendererParams } from 'ag-grid-community'
import { Copy, Edit2, Eye, MoreVertical, Trash2 } from 'lucide-react'
import { BasicMenu, MenuItem } from '@/service-design-system'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { ROUTES } from '@/src/routes/config/routeConstants'
import type { DrawerStore } from '@/src/stores/DrawerStore'

interface ContractChargeActionsMenuProps {
  params: ICellRendererParams<ContractChargeEntity>
  onEdit: (charge: ContractChargeEntity) => void
  drawerStore: DrawerStore<ContractChargeEntity>
  navigate: (options: NavigateOptions) => void
  contractId: string
}

export const ContractChargeActionsMenu = ({
  params,
  onEdit,
  drawerStore,
  navigate,
  contractId
}: ContractChargeActionsMenuProps) => {
  const { t } = useTypedI18n()
  const charge = params.data

  if (!charge) return null

  const handleView = () => {
    // Store the selected charge in the drawer
    drawerStore.setData(charge)

    // Navigate to the drawer route (summary tab by default)
    navigate({
      to: ROUTES.TRUE_PAY_STANDARD_CHARGE_SUMMARY,
      params: {
        contractId,
        standardChargeId: charge.id
      }
    })
  }

  const handleEdit = () => {
    onEdit(charge)
  }

  const handleDuplicate = () => {
    // TODO: Implement duplicate functionality (currently disabled)
    console.log('Duplicate charge:', charge)
  }

  const handleDelete = () => {
    // TODO: Implement delete functionality (currently disabled)
    console.log('Delete charge:', charge)
  }

  const iconSize = 16
  const iconClass = 'mr-1'
  const menuItemClass = 'mb-2'

  return (
    <BasicMenu
      icon={<MoreVertical size={16} />}
      variant="ghost"
      size="sm"
      autoFocus={false}
    >
      <MenuItem onAction={handleView} className={menuItemClass}>
        <Eye size={iconSize} className={iconClass} />
        {t(
          'routes.truePay.contractDetails.contractId.standardCharges.rowActionsMenu.view'
        )}
      </MenuItem>
      <MenuItem onAction={handleEdit} className={menuItemClass}>
        <Edit2 size={iconSize} className={iconClass} />
        {t(
          'routes.truePay.contractDetails.contractId.standardCharges.rowActionsMenu.edit'
        )}
      </MenuItem>
      <MenuItem onAction={handleDuplicate} isDisabled className={menuItemClass}>
        <Copy size={iconSize} className={iconClass} />
        {t(
          'routes.truePay.contractDetails.contractId.standardCharges.rowActionsMenu.duplicate'
        )}
      </MenuItem>
      <MenuItem onAction={handleDelete} isDisabled className={menuItemClass}>
        <Trash2 size={iconSize} className={iconClass} />
        {t(
          'routes.truePay.contractDetails.contractId.standardCharges.rowActionsMenu.delete'
        )}
      </MenuItem>
    </BasicMenu>
  )
}
