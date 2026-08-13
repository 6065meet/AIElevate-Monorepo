import type { ICellRendererParams } from 'ag-grid-community'
import { FileCheck2Icon, PowerOffIcon, Trash2Icon } from 'lucide-react'
import type { ActionsMenuItem } from '@/src/components/ui/ActionsMenuCellRenderer'
import { ActionsMenuCellRenderer } from '@/src/components/ui/ActionsMenuCellRenderer'
import type { ContractEntity } from '@/src/entities/ContractEntity'
import { useStores } from '@/src/hooks/useStores'
import { useToast } from '@/src/hooks/useToast'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import {
  handleDeactivate,
  handleDelete,
  handleViewRelatedClaims
} from './ContractsRoute.handlers'

/**
 * Cell renderer for the contracts actions menu
 */
export const ContractsActionsMenuCellRenderer = (
  params: ICellRendererParams<ContractEntity>
) => {
  const { t } = useTypedI18n()
  const { contractsStore } = useStores()
  const { toast } = useToast()

  if (!params.data) return null

  const menuItems: ActionsMenuItem<ContractEntity>[] = [
    {
      id: 'view-related-claims',
      label: t('routes.truePay.contracts.rowActionsMenu.viewRelatedClaims'),
      icon: FileCheck2Icon,
      onAction: handleViewRelatedClaims(contractsStore)
    },
    {
      id: 'deactivate',
      label: t('routes.truePay.contracts.rowActionsMenu.deactivate'),
      icon: PowerOffIcon,
      onAction: handleDeactivate(contractsStore, toast),
      show: contractsStore.allow(params.data, 'deactivate')
    },
    {
      id: 'delete',
      label: t('routes.truePay.contracts.rowActionsMenu.delete'),
      icon: Trash2Icon,
      onAction: handleDelete(contractsStore, toast),
      show: contractsStore.allow(params.data, 'delete')
    }
  ]

  return <ActionsMenuCellRenderer params={params} menuItems={menuItems} />
}
