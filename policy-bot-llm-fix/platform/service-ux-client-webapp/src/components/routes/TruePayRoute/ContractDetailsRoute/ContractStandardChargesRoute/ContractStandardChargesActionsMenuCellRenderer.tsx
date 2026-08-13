import type { ICellRendererParams } from 'ag-grid-community'
import { Copy, Edit2, Eye, Trash2 } from 'lucide-react'
import type { ActionsMenuItem } from '@/src/components/ui/ActionsMenuCellRenderer'
import { ActionsMenuCellRenderer } from '@/src/components/ui/ActionsMenuCellRenderer'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import { useToast } from '@/src/hooks/useToast'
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

/**
 * Cell renderer for the contract standard charges actions menu
 */
export const ContractStandardChargesActionsMenuCellRenderer = ({
  params,
  store,
  drawerStore
}: ContractStandardChargesActionsMenuCellRendererProps) => {
  const { t } = useTypedI18n()
  const { toast } = useToast()

  if (!params.data) return null

  const menuItems: ActionsMenuItem<ContractChargeEntity>[] = [
    {
      id: 'view',
      label: t(
        'routes.truePay.contractDetails.contractId.standardCharges.rowActionsMenu.view'
      ),
      icon: Eye,
      onAction: handleView(store, drawerStore)
    },
    {
      id: 'edit',
      label: t(
        'routes.truePay.contractDetails.contractId.standardCharges.rowActionsMenu.edit'
      ),
      icon: Edit2,
      onAction: handleEdit(store, drawerStore)
    },
    {
      id: 'duplicate',
      label: t(
        'routes.truePay.contractDetails.contractId.standardCharges.rowActionsMenu.duplicate'
      ),
      icon: Copy,
      onAction: handleDuplicate(store, drawerStore, toast),
      show: true // Now enabled
    },
    {
      id: 'delete',
      label: t(
        'routes.truePay.contractDetails.contractId.standardCharges.rowActionsMenu.delete'
      ),
      icon: Trash2,
      onAction: handleDelete(store, toast),
      show: true
    }
  ]

  return <ActionsMenuCellRenderer params={params} menuItems={menuItems} />
}
