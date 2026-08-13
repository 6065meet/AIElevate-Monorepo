import type { ICellRendererParams } from 'ag-grid-community'
import { DisplayValue } from '@/service-design-system'
import { ContractPayerNameAndIcon } from '@/src/components/ui/ContractPayers/ContractPayerNameAndIcon'

/**
 * Type constraint for entities that expose payer information.
 * Either a denormalized payer name (preferred) and/or a payer ID may be present.
 */
export type EntityWithPayerId = {
  payerId?: string | null
  /**
   * Optional denormalized payer name. When present it is used directly for
   * display (no payers-store lookup); otherwise the renderer falls back to
   * resolving the icon/name from payerId.
   */
  payerName?: string | null
}

/**
 * Generic cell renderer for displaying payer with icon and name.
 * Used across multiple grids: Contracts, Contract Provisions, Contract Modifiers.
 *
 * Prefers the denormalized `payerName` (no per-row payers lookup) and falls back
 * to resolving from `payerId` for grids whose entity has no payer name.
 *
 * Type Parameters:
 * @template T - The entity type, constrained to expose payer name and/or id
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
  const payerName = data?.payerName ?? undefined
  const payerId = data?.payerId ?? undefined
  return (
    <DisplayValue
      value={payerName ?? payerId}
      render={() => (
        <ContractPayerNameAndIcon
          payerName={payerName}
          payerId={payerId}
          textVariant="body"
        />
      )}
    />
  )
}
