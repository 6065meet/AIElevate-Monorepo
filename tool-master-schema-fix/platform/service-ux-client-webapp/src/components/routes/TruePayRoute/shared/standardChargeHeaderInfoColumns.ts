import type { ColDef } from 'ag-grid-community'
import { TestSelectors } from '@/library-common-resources/testing'
import { formatTestIdKey } from '@/library-common-resources/testing/utils/formatTestIdKey'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import { headerWithInfoColumn } from '@/src/utils/agGridHeaderInfoColumn'

const TRANS_BASE = 'routes.truePay.standardCharges.columnInfo' as const

type StandardChargeInfoField =
  | 'contractedRate'
  | 'estimatedAmount'
  | 'standardChargePercentage'

/**
 * Builds the shared header info tooltip fragments for the standard charge
 * columns whose CMS meanings are easy to confuse (Contracted Rate vs Estimated
 * Amount vs Standard Charge %). Spread the matching fragment into the column's
 * ColDef in both the All Standard Charges and Contract Standard Charges grids
 * so the explanations stay identical.
 *
 * Sizing deliberately lives with the columns (see `columnSizing`), not here.
 * This fragment used to carry a `minWidth` sized to fit the label alongside the
 * info button and sort indicator, which had the side effect of stopping the
 * user from ever shrinking these long-labelled columns down to their content.
 */
export const createStandardChargeHeaderInfoProps = (
  t: UseTypedI18n['t']
): Record<
  StandardChargeInfoField,
  Pick<ColDef, 'headerComponentParams' | 'suppressHeaderKeyboardEvent'>
> => {
  const buildForField = (field: StandardChargeInfoField) => ({
    ...headerWithInfoColumn({
      infoContent: t(`${TRANS_BASE}.${field}`),
      infoTestIdKey: formatTestIdKey(
        TestSelectors.webapp.DataGridColumnHeaderInfoSelectors.tooltipKeyFormat,
        { field }
      )
    })
  })

  return {
    contractedRate: buildForField('contractedRate'),
    estimatedAmount: buildForField('estimatedAmount'),
    standardChargePercentage: buildForField('standardChargePercentage')
  }
}
