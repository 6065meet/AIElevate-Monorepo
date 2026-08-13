import { BasicSelect, ListBoxItem } from '@/service-design-system'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'

interface PotentialRevenueFilterProps {
  selectedRange: string | null
  onRangeChange: (range: string | null) => void
  t: UseTypedI18n['t']
  isLoading?: boolean
}

export const PotentialRevenueFilter = ({
  selectedRange,
  onRangeChange,
  t,
  isLoading
}: PotentialRevenueFilterProps) => {
  return (
    <div className="relative">
      <BasicSelect
        size="sm"
        isClearable={!!selectedRange}
        isHighlighted={!!selectedRange}
        isLoading={isLoading}
        selectedKey={selectedRange ?? ''}
        onSelectionChange={value => {
          onRangeChange(value ? String(value) : null)
        }}
        placeholder={t('routes.claimFlow.1.filters.potentialRevenue.label')}
        className="w-fit"
        testIdKey="potential-revenue"
      >
        <ListBoxItem key="" id="">
          {t('routes.claimFlow.1.filters.potentialRevenue.clearOption')}
        </ListBoxItem>
        <ListBoxItem key="0-10k" id="0-10k">
          {t('routes.claimFlow.1.filters.potentialRevenue.ranges.0-10k')}
        </ListBoxItem>
        <ListBoxItem key="10k-50k" id="10k-50k">
          {t('routes.claimFlow.1.filters.potentialRevenue.ranges.10k-50k')}
        </ListBoxItem>
        <ListBoxItem key="50k-100k" id="50k-100k">
          {t('routes.claimFlow.1.filters.potentialRevenue.ranges.50k-100k')}
        </ListBoxItem>
        <ListBoxItem key="100k-500k" id="100k-500k">
          {t('routes.claimFlow.1.filters.potentialRevenue.ranges.100k-500k')}
        </ListBoxItem>
        <ListBoxItem key="500k+" id="500k+">
          {t('routes.claimFlow.1.filters.potentialRevenue.ranges.500k+')}
        </ListBoxItem>
      </BasicSelect>
    </div>
  )
}
