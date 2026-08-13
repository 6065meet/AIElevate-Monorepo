import type { CalendarDate } from '@internationalized/date'
import type { RangeValue } from '@react-types/shared'
import { observer } from 'mobx-react-lite'
import {
  BasicDateRangePicker,
  type StandardRangeId
} from '@/service-design-system'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { getTranslatedRanges } from '@/src/libs/helpers/dates'

export const DashboardDateRangePicker = observer(() => {
  const { dashboardStore } = useStores()
  const { t, i18nHelpers } = useTypedI18n()

  return (
    <BasicDateRangePicker<StandardRangeId>
      groupByYear
      aria-label={t('common.daterangepicker.label')}
      buttonAriaLabel={t('common.daterangepicker.triggerLabel')}
      value={dashboardStore.dateRangeOrNull}
      defaultValue={null}
      onSelectedRangeChange={range => {
        dashboardStore.setStandardDateRangeId(range.id ? range.id : null)
      }}
      defaultRangeId={dashboardStore.defaultDateRangeId}
      rangeId={dashboardStore.standardDateRangeId}
      onChange={(range: RangeValue<CalendarDate> | null) => {
        dashboardStore.setDateRange(range)
      }}
      ranges={getTranslatedRanges(i18nHelpers)}
      customRangeLabel={t(
        'common.daterangepicker.ranges.custom_no_range.label'
      )}
      onClear={() => {
        dashboardStore.clearDateRange()
        return false
      }}
      showClearButton={!dashboardStore.isShowingDefaultRange}
      showRangeSelectListOnClear
    />
  )
})
