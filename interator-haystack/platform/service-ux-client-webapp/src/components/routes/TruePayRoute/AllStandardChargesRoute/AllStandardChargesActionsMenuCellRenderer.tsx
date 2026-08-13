import type { ICellRendererParams } from 'ag-grid-community'
import { Edit2, FileSearch, Share2, Trash2 } from 'lucide-react'
import type { ActionsMenuItem } from '@/src/components/ui/ActionsMenuCellRenderer'
import { ActionsMenuCellRenderer } from '@/src/components/ui/ActionsMenuCellRenderer'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import { useToast } from '@/src/hooks/useToast'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { AllStandardChargesStore } from '@/src/stores/AllStandardChargesStore'
import type { DrawerStore } from '@/src/stores/DrawerStore'
import {
  handleDelete,
  handleEdit,
  handleShare,
  handleView
} from './AllStandardChargesRoute.handlers'

interface AllStandardChargesActionsMenuCellRendererProps {
  params: ICellRendererParams<ContractChargeEntity>
  store: AllStandardChargesStore
  drawerStore: DrawerStore<ContractChargeEntity>
}

/**
 * Cell renderer for the all standard charges actions menu
 */
export const AllStandardChargesActionsMenuCellRenderer = ({
  params,
  store,
  drawerStore
}: AllStandardChargesActionsMenuCellRendererProps) => {
  const { t } = useTypedI18n()
  const { toast } = useToast()

  if (!params.data) return null

  const menuItems: ActionsMenuItem<ContractChargeEntity>[] = [
    {
      id: 'view',
      label: t('routes.truePay.allStandardCharges.rowActionsMenu.viewDetails'),
      icon: FileSearch,
      onAction: handleView(store, drawerStore)
    },
    {
      id: 'edit',
      label: t('routes.truePay.allStandardCharges.rowActionsMenu.edit'),
      icon: Edit2,
      onAction: handleEdit(store, drawerStore)
    },
    {
      id: 'share',
      label: t('routes.truePay.allStandardCharges.rowActionsMenu.share'),
      icon: Share2,
      onAction: handleShare(store),
      show: false // Currently disabled
    },
    {
      id: 'delete',
      label: t('routes.truePay.allStandardCharges.rowActionsMenu.delete'),
      icon: Trash2,
      onAction: handleDelete(store, toast),
      show: true
    }
  ]

  return <ActionsMenuCellRenderer params={params} menuItems={menuItems} />
}
