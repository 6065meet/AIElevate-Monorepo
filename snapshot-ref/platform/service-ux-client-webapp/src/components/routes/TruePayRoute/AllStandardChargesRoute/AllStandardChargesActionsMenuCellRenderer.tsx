import type { ICellRendererParams } from 'ag-grid-community'
import type { ActionsMenuItem } from '@/src/components/ui/ActionsMenuCellRenderer'
import { ActionsMenuCellRenderer } from '@/src/components/ui/ActionsMenuCellRenderer'
import { StandardIcons } from '@/src/components/ui/StandardIcon'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { AllStandardChargesStore } from '@/src/stores/AllStandardChargesStore'
import {
  handleDelete,
  handleEdit,
  handleShare,
  handleView
} from './AllStandardChargesRoute.handlers'

interface AllStandardChargesActionsMenuCellRendererProps {
  params: ICellRendererParams<ContractChargeEntity>
  store: AllStandardChargesStore
}
const TRANS_BASE = 'routes.truePay.allStandardCharges.rowActionsMenu' as const

/**
 * Cell renderer for the all standard charges actions menu
 */
export const AllStandardChargesActionsMenuCellRenderer = ({
  params,
  store
}: AllStandardChargesActionsMenuCellRendererProps) => {
  const { t } = useTypedI18n()

  if (!params.data) return null

  const menuItems: ActionsMenuItem<ContractChargeEntity>[] = [
    {
      id: 'view',
      label: t(`${TRANS_BASE}.viewDetails`),
      icon: StandardIcons.viewDetails,
      onAction: handleView(store)
    },
    {
      id: 'edit',
      label: t(`${TRANS_BASE}.edit`),
      icon: StandardIcons.edit,
      onAction: handleEdit(store)
    },
    {
      id: 'share',
      label: t(`${TRANS_BASE}.share`),
      icon: StandardIcons.share,
      onAction: handleShare(store),
      show: false // Currently disabled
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
