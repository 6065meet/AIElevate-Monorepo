import type { ICellRendererParams } from 'ag-grid-community'
import { Edit2, Trash2 } from 'lucide-react'
import { TestSelectors } from '@/library-common-resources/testing'
import type { ActionsMenuItem } from '@/src/components/ui/ActionsMenuCellRenderer'
import { ActionsMenuCellRenderer } from '@/src/components/ui/ActionsMenuCellRenderer'
import type { ContractProvisionEntity } from '@/src/entities/ContractProvisionEntity'
import { useToast } from '@/src/hooks/useToast'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { useContractProvisionsDrawer } from '@/src/routes/true-pay/contract-details/$contractId/contract-provisions/route.lazy'
import type { ContractProvisionsStore } from '@/src/stores/ContractProvisionsStore'
import { handleDelete, handleEdit } from './ContractProvisionsRoute.handlers'

const ContractProvisionsRouteSelectors =
  TestSelectors.webapp.ContractProvisionsRouteSelectors

interface ContractProvisionsActionsMenuCellRendererProps {
  params: ICellRendererParams<ContractProvisionEntity>
  store: ContractProvisionsStore
}

/**
 * Cell renderer for the contract provisions actions menu
 */
export const ContractProvisionsActionsMenuCellRenderer = ({
  params,
  store
}: ContractProvisionsActionsMenuCellRendererProps) => {
  const { t } = useTypedI18n()
  const { toast } = useToast()
  const drawerStore = useContractProvisionsDrawer()

  if (!params?.data) return null

  const menuItems: ActionsMenuItem<ContractProvisionEntity>[] = [
    {
      id: 'edit',
      label: t(
        'routes.truePay.contractDetails.contractId.provisions.rowActionsMenu.edit'
      ),
      icon: Edit2,
      onAction: handleEdit(store, drawerStore)
    },
    {
      id: 'delete',
      label: t(
        'routes.truePay.contractDetails.contractId.provisions.rowActionsMenu.delete'
      ),
      icon: Trash2,
      onAction: handleDelete(store, toast)
    }
  ]

  return (
    <ActionsMenuCellRenderer
      params={params}
      menuItems={menuItems}
      menuTestIdKey={ContractProvisionsRouteSelectors.rowActionsMenuKey}
    />
  )
}
