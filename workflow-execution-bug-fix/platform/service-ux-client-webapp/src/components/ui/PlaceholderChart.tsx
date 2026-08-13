import { AreaChart } from '@ailevate/design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

const FAKE_AREA_CHART_DATA = [
  { key: '1', upper: 186, lower: 80 },
  { key: '7', upper: 305, lower: 200 },
  { key: '13', upper: 237, lower: 120 },
  { key: '19', upper: 73, lower: 190 },
  { key: '25', upper: 209, lower: 130 },
  { key: '31', upper: 214, lower: 140 }
]
const FAKE_AREA_CHART_DATA_NO_LOWER = [
  { key: '1', upper: 186 },
  { key: '7', upper: 305 },
  { key: '13', upper: 237 },
  { key: '19', upper: 73 },
  { key: '25', upper: 209 },
  { key: '31', upper: 214 }
]
export default function PlaceholderChart({
  variant
}: {
  variant?: undefined | 'aiVsManual'
}) {
  const { t } = useTypedI18n()
  switch (variant) {
    case 'aiVsManual':
      return (
        <AreaChart
          upperLabel={t('common.labels.ai')}
          lowerLabel={t('common.labels.manual')}
          isLegendReversed
          data={FAKE_AREA_CHART_DATA}
        />
      )
  }
  return (
    <AreaChart
      upperLabel={t('common.labels.ai')}
      isLegendReversed
      data={FAKE_AREA_CHART_DATA_NO_LOWER}
    />
  )
}
