import type { ICellRendererParams } from 'ag-grid-community'
import { TestSelectors } from '@/library-common-resources/testing'
import type { ActionsMenuItem } from '@/src/components/ui/ActionsMenuCellRenderer'
import { ActionsMenuCellRenderer } from '@/src/components/ui/ActionsMenuCellRenderer'
import { StandardIcons } from '@/src/components/ui/StandardIcon'
import type { ContractModifierEntity } from '@/src/entities/ContractModifierEntity'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { ContractModifiersStore } from '@/src/stores/ContractModifiersStore'
import {
  handleModifierDeletion,
  handleModifierEdition
} from './ContractModifiersRoute.handlers'

const ContractModifiersRouteSelectors =
  TestSelectors.webapp.ContractModifiersRouteSelectors

interface ContractModifiersActionsMenuCellRendererProps {
  params: ICellRendererParams<ContractModifierEntity>
  store: ContractModifiersStore
}

const TRANS_BASE =
  'routes.truePay.contractDetails.contractId.modifiers.rowActionsMenu' as const
/**
 * Cell renderer for the contract modifiers actions menu
 */
export const ContractModifiersActionsMenuCellRenderer = ({
  params,
  store
}: ContractModifiersActionsMenuCellRendererProps) => {
  const { t } = useTypedI18n()

  if (!params?.data) return null

  const menuItems: ActionsMenuItem<ContractModifierEntity>[] = [
    {
      id: 'edit',
      label: t(`${TRANS_BASE}.edit`),
      icon: StandardIcons.edit,
      onAction: handleModifierEdition(store)
    },
    {
      id: 'delete',
      label: t(`${TRANS_BASE}.delete`),
      icon: StandardIcons.delete,
      onAction: handleModifierDeletion(store)
    }
  ]

  return (
    <ActionsMenuCellRenderer
      params={params}
      menuItems={menuItems}
      menuTestIdKey={ContractModifiersRouteSelectors.rowActionsMenuKey}
    />
  )
}
