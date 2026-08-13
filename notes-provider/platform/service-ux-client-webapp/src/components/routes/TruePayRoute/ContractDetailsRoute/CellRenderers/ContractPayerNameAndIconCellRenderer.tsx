import type { ICellRendererParams } from 'ag-grid-community'
import { ContractPayerNameAndIcon } from '@/src/components/ui/ContractPayers/ContractPayerNameAndIcon'
import { UndefinedValueDisplay } from '@/src/components/ui/UndefinedValueDisplay'

interface DataWithPayer {
  payer?: string
}

/**
 * Generic cell renderer for displaying payer with icon and name
 * Used across multiple grids: Contracts, Contract Provisions, Contract Modifiers
 */
export const ContractPayerNameAndIconCellRenderer = ({
  data
}: ICellRendererParams<DataWithPayer>) => {
  if (!data?.payer) {
    return <UndefinedValueDisplay />
  }

  return <ContractPayerNameAndIcon payerId={data.payer} />
}
