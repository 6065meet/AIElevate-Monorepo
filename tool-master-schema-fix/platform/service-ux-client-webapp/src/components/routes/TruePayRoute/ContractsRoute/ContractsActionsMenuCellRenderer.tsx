import type { ICellRendererParams } from 'ag-grid-community'
import { FileCheck2Icon } from 'lucide-react'
import {
  ActionMenuCellRenderer,
  type ActionsMenuItem
} from '@/service-design-system'
import { StandardIcons } from '@/src/components/ui/StandardIcon'
import type { ContractEntity } from '@/src/entities/ContractEntity'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import {
  handleDeactivate,
  handleDelete,
  handleEditContract,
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

  if (!params.data) return null

  const menuItems: ActionsMenuItem<ContractEntity>[] = [
    {
      id: 'view-related-claims',
      label: t('routes.truePay.contracts.rowActionsMenu.viewRelatedClaims'),
      icon: FileCheck2Icon,
      onAction: handleViewRelatedClaims(contractsStore),
      show: contractsStore.allow(params.data, 'viewRelatedClaims')
    },
    {
      id: 'edit',
      label: t('routes.truePay.contracts.rowActionsMenu.edit'),
      icon: StandardIcons.edit,
      onAction: handleEditContract(contractsStore),
      show: contractsStore.allow(params.data, 'edit')
    },
    {
      id: 'deactivate',
      label: t('routes.truePay.contracts.rowActionsMenu.deactivate'),
      icon: StandardIcons.deactivate,
      onAction: handleDeactivate(contractsStore),
      show: contractsStore.allow(params.data, 'deactivate')
    },
    {
      id: 'delete',
      label: t('routes.truePay.contracts.rowActionsMenu.delete'),
      icon: StandardIcons.delete,
      onAction: handleDelete(contractsStore),
      show: contractsStore.allow(params.data, 'delete')
    }
  ]

  return <ActionMenuCellRenderer params={params} menuItems={menuItems} />
}
