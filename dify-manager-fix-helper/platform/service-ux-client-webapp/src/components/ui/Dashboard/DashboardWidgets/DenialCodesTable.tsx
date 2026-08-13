import { observer } from 'mobx-react-lite'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { BarChartWidgetStore } from '@/src/stores/DashboardStore/BarChartWidgetStore'

interface DenialCodesTableProps {
  widgetStore: BarChartWidgetStore
}

interface DenialCodeData {
  code: string
  amount: number
  count: number
}

/**
 * Table component showing denial codes data for print view.
 * Displays top 12 denial codes with amount and count data.
 */
export const DenialCodesTable = observer(
  ({ widgetStore }: DenialCodesTableProps) => {
    const { t } = useTypedI18n()

    const chartData = widgetStore.chartData
    const countData = widgetStore.countData

    if (!chartData || chartData.length === 0) {
      return null
    }

    // Build denial codes data with amounts and counts
    const denialCodesData: DenialCodeData[] = chartData.map(dataPoint => {
      const code = dataPoint.key
      const amount = (dataPoint.value as number) || 0
      const count = countData[code] || 0

      return {
        code,
        amount,
        count
      }
    })

    // Calculate totals
    const totalAmount = denialCodesData.reduce(
      (sum, item) => sum + item.amount,
      0
    )
    const totalCount = denialCodesData.reduce(
      (sum, item) => sum + item.count,
      0
    )

    return (
      <div className="w-full overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b-2 border-gray-300">
              <th className="text-center p-2 font-semibold w-12">#</th>
              <th className="text-left p-2 font-semibold w-40">
                {t('routes.dashboardPrint.denialCodes.table.code')}
              </th>
              <th className="text-right p-2 font-semibold">
                {t('routes.dashboardPrint.denialCodes.table.amount')}
              </th>
              <th className="text-right p-2 font-semibold">
                {t('routes.dashboardPrint.denialCodes.table.deniedClaims')}
              </th>
            </tr>
          </thead>
          <tbody>
            {denialCodesData.map((item, index) => (
              <tr key={item.code} className="border-b border-gray-200">
                <td className="text-center p-2 text-gray-600">{index + 1}</td>
                <td className="p-2">
                  <div className="font-medium">{item.code}</div>
                </td>
                <td className="text-right p-2">
                  {t('common.currency', { amount: item.amount })}
                </td>
                <td className="text-right p-2">
                  {t('common.number', { value: item.count })}
                </td>
              </tr>
            ))}

            {/* Totals row */}
            <tr className="border-t-2 border-gray-300 bg-[var(--tokens-base-text-invert)]">
              <td className="p-2"></td>
              <td className="p-2">
                <div className="font-semibold">
                  {t('routes.dashboardPrint.denialCodes.table.totals')}
                </div>
              </td>
              <td className="text-right p-2 font-semibold">
                {t('common.currency', { amount: totalAmount })}
              </td>
              <td className="text-right p-2 font-semibold">
                {t('common.number', { value: totalCount })}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    )
  }
)
