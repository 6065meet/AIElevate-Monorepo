import type { NavigateOptions } from '@tanstack/react-router'
import type { ICellRendererParams } from 'ag-grid-community'
import { BasicMenu, MenuItem } from '@/service-design-system'
import { StandardIcon } from '@/src/components/ui/StandardIcon'
import { ROUTES } from '@/src/config/routeConstants'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { DrawerStore } from '@/src/stores/DrawerStore'

interface ContractChargeActionsMenuProps {
  params: ICellRendererParams<ContractChargeEntity>
  onEdit: (charge: ContractChargeEntity) => void
  onDuplicate: (charge: ContractChargeEntity) => void
  drawerStore: DrawerStore<ContractChargeEntity>
  navigate: (options: NavigateOptions) => void
  contractId: string
}

const TRANS_BASE =
  'routes.truePay.contractDetails.contractId.standardCharges.rowActionsMenu' as const

export const ContractChargeActionsMenu = ({
  params,
  onEdit,
  onDuplicate,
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
    onDuplicate(charge)
  }

  const handleDelete = () => {
    // TODO: Implement delete functionality (currently disabled)
    console.log('Delete charge:', charge)
  }

  const iconClass = 'mr-1'
  const menuItemClass = 'mb-2'

  return (
    <BasicMenu
      icon={<StandardIcon type="more" />}
      variant="ghost"
      size="sm"
      autoFocus={false}
    >
      <MenuItem onAction={handleView} className={menuItemClass}>
        <StandardIcon type="view" className={iconClass} />
        {t(`${TRANS_BASE}.view`)}
      </MenuItem>
      <MenuItem onAction={handleEdit} className={menuItemClass}>
        <StandardIcon type="edit" className={iconClass} />
        {t(`${TRANS_BASE}.edit`)}
      </MenuItem>
      <MenuItem onAction={handleDuplicate} className={menuItemClass}>
        <StandardIcon type="copy" className={iconClass} />
        {t(`${TRANS_BASE}.duplicate`)}
      </MenuItem>
      <MenuItem onAction={handleDelete} isDisabled className={menuItemClass}>
        <StandardIcon type="delete" className={iconClass} />
        {t(`${TRANS_BASE}.delete`)}
      </MenuItem>
    </BasicMenu>
  )
}
