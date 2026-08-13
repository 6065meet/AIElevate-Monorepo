import type { ICellRendererParams } from 'ag-grid-community'
import { ContractPayerNameAndIcon } from '@/src/components/ui/ContractPayers/ContractPayerNameAndIcon'
import { UndefinedValueDisplay } from '@/src/components/ui/UndefinedValueDisplay'

/**
 * Type constraint for entities that have a payer ID property.
 * This ensures type safety when using the ContractPayerNameAndIconCellRenderer.
 */
export type EntityWithPayerId = {
  payerId?: string | null
}

/**
 * Generic cell renderer for displaying payer with icon and name.
 * Used across multiple grids: Contracts, Contract Provisions, Contract Modifiers.
 *
 * Type Parameters:
 * @template T - The entity type, constrained to have a 'payerId' property
 *
 * @example
 * // Usage in column definitions:
 * {
 *   field: 'payerId',
 *   cellRenderer: ContractPayerNameAndIconCellRenderer<ContractEntity>
 * }
 */
export const ContractPayerNameAndIconCellRenderer = <
  T extends EntityWithPayerId
>({
  data
}: ICellRendererParams<T>) => {
  if (!data?.payerId) {
    return <UndefinedValueDisplay />
  }

  return <ContractPayerNameAndIcon payerId={data.payerId} />
}
