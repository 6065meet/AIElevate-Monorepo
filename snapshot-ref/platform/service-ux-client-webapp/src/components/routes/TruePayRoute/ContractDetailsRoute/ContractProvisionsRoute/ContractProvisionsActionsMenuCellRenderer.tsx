import type { ICellRendererParams } from 'ag-grid-community'
import { useContext } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import type { ActionsMenuItem } from '@/src/components/ui/ActionsMenuCellRenderer'
import { ActionsMenuCellRenderer } from '@/src/components/ui/ActionsMenuCellRenderer'
import { StandardIcons } from '@/src/components/ui/StandardIcon'
import type { ContractProvisionEntity } from '@/src/entities/ContractProvisionEntity'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { ContractProvisionsDrawerContext } from '@/src/routes/true-pay/contract-details/$contractId/provisions/route.lazy'
import type { ContractProvisionsStore } from '@/src/stores/ContractProvisionsStore'
import {
  handleProvisionDeletion,
  handleProvisionEdition
} from './ContractProvisionsRoute.handlers'

const ContractProvisionsRouteSelectors =
  TestSelectors.webapp.ContractProvisionsRouteSelectors

interface ContractProvisionsActionsMenuCellRendererProps {
  params: ICellRendererParams<ContractProvisionEntity>
  store: ContractProvisionsStore
}

const TRANS_BASE =
  'routes.truePay.contractDetails.contractId.provisions.rowActionsMenu' as const

/**
 * Cell renderer for the contract provisions actions menu
 */
export const ContractProvisionsActionsMenuCellRenderer = ({
  params,
  store
}: ContractProvisionsActionsMenuCellRendererProps) => {
  const { t } = useTypedI18n()
  const drawerStore = useContext(ContractProvisionsDrawerContext)

  if (!params?.data || !drawerStore) return null

  const menuItems: ActionsMenuItem<ContractProvisionEntity>[] = [
    {
      id: 'edit',
      label: t(`${TRANS_BASE}.edit`),
      icon: StandardIcons.edit,
      onAction: handleProvisionEdition(store)
    },
    {
      id: 'delete',
      label: t(`${TRANS_BASE}.delete`),
      icon: StandardIcons.delete,
      onAction: handleProvisionDeletion(store)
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
