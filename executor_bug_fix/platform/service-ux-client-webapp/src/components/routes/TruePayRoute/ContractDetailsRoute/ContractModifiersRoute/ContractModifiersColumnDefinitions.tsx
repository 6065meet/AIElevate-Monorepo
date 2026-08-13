import type { ColDef } from 'ag-grid-community'
import type { ContractModifierEntity } from '@/src/entities/ContractModifierEntity'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import type { BaseDataGridStore } from '@/src/stores/GridStore'
import { cellTextMode } from '@/src/utils/agGridCellTextMode'

/**
 * Creates column definitions for the contract modifiers grid
 */
export const createColumnDefinitions = (
  t: UseTypedI18n['t'],
  _store: BaseDataGridStore<ContractModifierEntity>
): ColDef<ContractModifierEntity>[] => {
  return [
    {
      headerName: t(
        'routes.truePay.contractDetails.contractId.modifiers.columns.modifier'
      ),
      field: 'modifier',
      flex: 3
    },
    {
      headerName: t(
        'routes.truePay.contractDetails.contractId.modifiers.columns.licenseNumber'
      ),
      field: 'licenseNumber',
      flex: 1.2
    },
    {
      headerName: t(
        'routes.truePay.contractDetails.contractId.modifiers.columns.payerName'
      ),
      field: 'payer',
      flex: 2
    },
    {
      headerName: t(
        'routes.truePay.contractDetails.contractId.modifiers.columns.planName'
      ),
      field: 'plan',
      flex: 1
    },
    {
      headerName: t(
        'routes.truePay.contractDetails.contractId.modifiers.columns.description'
      ),
      field: 'description',
      flex: 3,
      ...cellTextMode('wrap')
    }
  ]
}
