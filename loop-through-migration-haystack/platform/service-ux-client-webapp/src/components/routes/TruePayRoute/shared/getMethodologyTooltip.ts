import type { CellStyleFunc, ITooltipParams } from 'ag-grid-community'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import type { BaseDataGridStore } from '@/src/stores/GridStore'
import { getMethodologyColor } from '../ContractDetailsRoute/CellRenderers'

/**
 * Tooltip value getter for methodology column.
 * Translates methodology enum values (e.g., "case rate") to display text.
 */
export function getMethodologyTooltip(
  params: ITooltipParams<ContractChargeEntity>,
  // biome-ignore lint/suspicious/noExplicitAny: Accept any store generics
  store: BaseDataGridStore<any, any, any, any, any>
): string {
  if (!params.data?.methodology) return ''

  const methodologyKey = params.data.methodology.replace(/ /g, '_')
  const { tUnsafe } = store.rootStore.i18nHelpers

  // Try to get specific tooltip first
  const tooltip = tUnsafe(`common.methodology.${methodologyKey}.tooltip`, {
    defaultValue: ''
  })

  if (tooltip) return tooltip

  // Fallback to name
  const name = tUnsafe(`common.methodology.${methodologyKey}.name`, {
    defaultValue: ''
  })

  if (name) return name

  // Final fallback to enum value
  return params.data.methodology
}

/**
 * Cell style for methodology column.
 * Adds a colored left border based on the methodology type.
 */
export const getMethodologyCellStyle: CellStyleFunc<
  ContractChargeEntity
> = params => {
  if (!params.data) return undefined
  return {
    borderLeft: `var(--border-thick-4, 4px) solid ${getMethodologyColor(params.data.methodology)}`
  }
}
