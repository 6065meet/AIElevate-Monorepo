import type { ICellRendererParams } from 'ag-grid-community'
import type { ActionsMenuItem } from '@/src/components/ui/ActionsMenuCellRenderer'
import { ActionsMenuCellRenderer } from '@/src/components/ui/ActionsMenuCellRenderer'
import { StandardIcons } from '@/src/components/ui/StandardIcon'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { ContractChargesStore } from '@/src/stores/ContractChargesStore'
import type { DrawerStore } from '@/src/stores/DrawerStore'
import {
  handleDelete,
  handleDuplicate,
  handleEdit,
  handleView
} from './ContractStandardChargesRoute.handlers'

interface ContractStandardChargesActionsMenuCellRendererProps {
  params: ICellRendererParams<ContractChargeEntity>
  store: ContractChargesStore
  drawerStore: DrawerStore<ContractChargeEntity>
}
const TRANS_BASE =
  'routes.truePay.contractDetails.contractId.standardCharges.rowActionsMenu' as const
/**
 * Cell renderer for the contract standard charges actions menu
 */
export const ContractStandardChargesActionsMenuCellRenderer = ({
  params,
  store,
  drawerStore
}: ContractStandardChargesActionsMenuCellRendererProps) => {
  const { t } = useTypedI18n()

  if (!params.data) return null

  const menuItems: ActionsMenuItem<ContractChargeEntity>[] = [
    {
      id: 'view',
      label: t(`${TRANS_BASE}.view`),
      icon: StandardIcons.view,
      onAction: handleView(store)
    },
    {
      id: 'edit',
      label: t(`${TRANS_BASE}.edit`),
      icon: StandardIcons.edit,
      onAction: handleEdit(store)
    },
    {
      id: 'duplicate',
      label: t(`${TRANS_BASE}.duplicate`),
      icon: StandardIcons.copy,
      onAction: handleDuplicate(store),
      show: true // Now enabled
    },
    {
      id: 'delete',
      label: t(`${TRANS_BASE}.delete`),
      icon: StandardIcons.delete,
      onAction: handleDelete(store),
      show: true
    }
  ]

  return <ActionsMenuCellRenderer params={params} menuItems={menuItems} />
}
