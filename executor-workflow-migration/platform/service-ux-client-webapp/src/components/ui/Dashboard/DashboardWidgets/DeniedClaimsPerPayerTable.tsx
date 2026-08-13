import { observer } from 'mobx-react-lite'
import React from 'react'
import { chartColors } from '@/src/components/ui/Charts/chartColors'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { dateStringToNativeDate } from '@/src/libs/helpers/dates'
import type { DeniedClaimsExpandedWidgetStore } from '@/src/stores/DashboardStore/DeniedClaimsExpandedWidgetStore'

interface DeniedClaimsPerPayerTableProps {
  widgetStore: DeniedClaimsExpandedWidgetStore
}

interface PayerData {
  payerName: string
  color: string
  bucketAmounts: Record<string, number>
  bucketCounts: Record<string, number>
  totalAmount: number
  totalCount: number
}

/**
 * Table component showing denied claims per payer data for print view.
 * Displays top 5 payers with amount and count data across date buckets.
 */
export const DeniedClaimsPerPayerTable = observer(
  ({ widgetStore }: DeniedClaimsPerPayerTableProps) => {
    const { t, i18nFormatters } = useTypedI18n()

    const chartData = widgetStore.chartData
    const countData = widgetStore.countData

    if (!chartData || chartData.length === 0) {
      return null
    }

    // Get all payer names from the first data point (excluding 'key' and 'tick')
    const firstPoint = chartData[0]
    const payerNames = Object.keys(firstPoint)
      .filter(key => key !== 'key' && key !== 'tick')
      .sort((a, b) => a.localeCompare(b)) // Sort alphabetically for consistent color assignment with chart

    // Extract date buckets (the 'key' property of each data point)
    const dateBuckets = chartData.map(point => point.key)

    // Create a color map based on alphabetical sorting (matching the chart)
    const colorMap = new Map<string, string>()
    payerNames.forEach((payerName, index) => {
      const colorSet = chartColors[index % chartColors.length]
      colorMap.set(payerName, colorSet.line)
    })

    // Build payer data with amounts and counts
    const payersData: PayerData[] = payerNames.map(payerName => {
      const bucketAmounts: Record<string, number> = {}
      const bucketCounts: Record<string, number> = {}
      let totalAmount = 0
      let totalCount = 0

      chartData.forEach(dataPoint => {
        const bucket = dataPoint.key
        const amount = (dataPoint[payerName] as number) || 0
        bucketAmounts[bucket] = amount
        totalAmount += amount

        // Get count data for this bucket and payer
        const payerCounts = countData.get(dataPoint.tick)
        const count = payerCounts?.[payerName] || 0
        bucketCounts[bucket] = count
        totalCount += count
      })

      return {
        payerName,
        color: colorMap.get(payerName) || chartColors[0].line, // Assign color based on alphabetical position
        bucketAmounts,
        bucketCounts,
        totalAmount,
        totalCount
      }
    })

    // Sort by total amount descending and take top 5 for display
    const top5Payers = payersData
      .sort((a, b) => b.totalAmount - a.totalAmount)
      .slice(0, 5)

    // Calculate totals for each date bucket (only for top 5 payers)
    const dateBucketTotals = dateBuckets.map(bucket => {
      let amountTotal = 0
      let countTotal = 0

      top5Payers.forEach(payer => {
        amountTotal += payer.bucketAmounts[bucket] || 0
        countTotal += payer.bucketCounts[bucket] || 0
      })

      return { bucket, amountTotal, countTotal }
    })

    const grandTotalAmount = top5Payers.reduce(
      (sum, p) => sum + p.totalAmount,
      0
    )
    const grandTotalCount = top5Payers.reduce((sum, p) => sum + p.totalCount, 0)

    return (
      <div className="w-full overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b-2 border-gray-300">
              <th className="text-left p-2 font-semibold w-40">
                {t('routes.dashboardPrint.deniedClaimsPerPayer.table.payer')} -{' '}
                {t('routes.dashboardPrint.deniedClaimsPerPayer.table.amount')}
              </th>
              {dateBuckets.map(bucket => (
                <th key={bucket} className="text-right p-2 font-semibold">
                  {i18nFormatters.DATE_SHORT(dateStringToNativeDate(bucket))}
                </th>
              ))}
              <th className="text-right p-2 font-semibold bg-[var(--tokens-base-text-invert)]">
                {t('routes.dashboardPrint.deniedClaimsPerPayer.table.total')}
              </th>
            </tr>
          </thead>
          <tbody>
            {top5Payers.map(payer => (
              <React.Fragment key={payer.payerName}>
                {/* Amount row */}
                <tr key={`${payer.payerName}-amount`}>
                  <td className="pt-2 px-2 pb-0">
                    <div className="flex items-start gap-2">
                      <div
                        className="w-3 h-3 rounded-sm flex-shrink-0 mt-0.5"
                        style={{ backgroundColor: payer.color }}
                      />
                      <div className="font-medium whitespace-nowrap">
                        {payer.payerName}
                      </div>
                    </div>
                  </td>
                  {dateBuckets.map(bucket => {
                    const value = payer.bucketAmounts[bucket] || 0
                    return (
                      <td key={bucket} className="text-right pt-2 px-2 pb-0">
                        {t('common.currency', { amount: value })}
                      </td>
                    )
                  })}
                  <td className="text-right pt-2 px-2 pb-0 font-semibold bg-[var(--tokens-base-text-invert)]">
                    {t('common.currency', { amount: payer.totalAmount })}
                  </td>
                </tr>

                {/* Denied Claims count row */}
                <tr
                  key={`${payer.payerName}-count`}
                  className="border-b border-gray-200"
                >
                  <td className="pt-0 px-2 pb-2 pl-7">
                    <div className="text-xs text-gray-600">
                      {t(
                        'routes.dashboardPrint.deniedClaimsPerPayer.table.deniedClaims'
                      )}
                    </div>
                  </td>
                  {dateBuckets.map(bucket => {
                    const value = payer.bucketCounts[bucket] || 0
                    return (
                      <td key={bucket} className="text-right pt-0 px-2 pb-2">
                        {t('common.number', { value })}
                      </td>
                    )
                  })}
                  <td className="text-right pt-0 px-2 pb-2 font-semibold bg-[var(--tokens-base-text-invert)]">
                    {t('common.number', { value: payer.totalCount })}
                  </td>
                </tr>
              </React.Fragment>
            ))}

            {/* Totals rows */}
            <tr className="border-t-2 border-gray-300 bg-[var(--tokens-base-text-invert)]">
              <td className="pt-2 px-2 pb-0">
                <div className="font-semibold">
                  {t('routes.dashboardPrint.deniedClaimsPerPayer.table.totals')}
                </div>
              </td>
              {dateBucketTotals.map(({ bucket, amountTotal }) => (
                <td
                  key={bucket}
                  className="text-right pt-2 px-2 pb-0 font-semibold bg-[var(--tokens-base-text-invert)]"
                >
                  {t('common.currency', { amount: amountTotal })}
                </td>
              ))}
              <td className="text-right pt-2 px-2 pb-0 font-semibold bg-[var(--tokens-base-text-invert)]">
                {t('common.currency', { amount: grandTotalAmount })}
              </td>
            </tr>
            <tr className="border-b border-gray-200 bg-[var(--tokens-base-text-invert)]">
              <td className="pt-0 px-2 pb-2 pl-4">
                <div className="text-xs text-gray-600">
                  {t(
                    'routes.dashboardPrint.deniedClaimsPerPayer.table.deniedClaims'
                  )}
                </div>
              </td>
              {dateBucketTotals.map(({ bucket, countTotal }) => (
                <td
                  key={bucket}
                  className="text-right pt-0 px-2 pb-2 font-semibold bg-[var(--tokens-base-text-invert)]"
                >
                  {t('common.number', { value: countTotal })}
                </td>
              ))}
              <td className="text-right pt-0 px-2 pb-2 font-semibold bg-[var(--tokens-base-text-invert)]">
                {t('common.number', { value: grandTotalCount })}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    )
  }
)
