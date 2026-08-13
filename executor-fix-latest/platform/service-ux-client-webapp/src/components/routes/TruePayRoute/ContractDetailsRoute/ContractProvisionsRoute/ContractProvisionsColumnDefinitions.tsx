import type { ColDef } from 'ag-grid-community'
import type { ContractProvisionEntity } from '@/src/entities/ContractProvisionEntity'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import type { BaseDataGridStore } from '@/src/stores/GridStore'
import { cellTextMode } from '@/src/utils/agGridCellTextMode'

/**
 * Creates column definitions for the contract provisions grid
 */
export const createColumnDefinitions = (
  t: UseTypedI18n['t'],
  _store: BaseDataGridStore<ContractProvisionEntity>
): ColDef<ContractProvisionEntity>[] => {
  return [
    {
      headerName: t(
        'routes.truePay.contractDetails.contractId.provisions.columns.payerName'
      ),
      field: 'payer',
      flex: 2
    },
    {
      headerName: t(
        'routes.truePay.contractDetails.contractId.provisions.columns.planName'
      ),
      field: 'plan',
      flex: 1
    },
    {
      headerName: t(
        'routes.truePay.contractDetails.contractId.provisions.columns.description'
      ),
      field: 'description',
      flex: 4,
      ...cellTextMode('wrap')
    }
  ]
}
