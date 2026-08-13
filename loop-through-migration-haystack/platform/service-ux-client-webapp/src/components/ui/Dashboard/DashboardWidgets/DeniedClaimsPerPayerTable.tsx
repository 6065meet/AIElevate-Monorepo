import { observer } from 'mobx-react-lite'
import React from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { chartColors } from '@/src/components/ui/Charts/chartColors'
import { determineChartLabels } from '@/src/components/ui/Charts/chartLabelUtils'
import { isDataKey } from '@/src/components/ui/Charts/chartUtils'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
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
 * Displays top 5 payers as columns with amount and count data across date buckets as rows.
 */
export const DeniedClaimsPerPayerTable = observer(
  ({ widgetStore }: DeniedClaimsPerPayerTableProps) => {
    const { t } = useTypedI18n()

    const chartData = widgetStore.chartData
    const countData = widgetStore.countData
    const bucketType = widgetStore.bucketType

    if (!chartData || chartData.length === 0 || !bucketType) {
      return null
    }

    // Get all payer names from the first data point (excluding 'key' and 'tick')
    const firstPoint = chartData[0]
    const allPayerNames = Object.keys(firstPoint).filter(isDataKey)

    // Use top5Payers from rootStore for consistent color assignment with chart
    // If not available, fall back to alphabetical sorting
    const orderedPayers =
      widgetStore.rootStore.stores.dashboardStore.top5Payers || []
    const payerNames =
      orderedPayers.length > 0
        ? orderedPayers.filter(payer => allPayerNames.includes(payer))
        : allPayerNames.sort((a, b) => a.localeCompare(b))

    // Create a color map based on the same ordering used by the chart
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
        // Use dataPoint.key (bucket label) to look up in countData, not dataPoint.tick (formatted label)
        const payerCounts = countData.get(dataPoint.key)
        const count = payerCounts?.[payerName] || 0
        bucketCounts[bucket] = count
        totalCount += count
      })

      return {
        payerName,
        color: colorMap.get(payerName) || chartColors[0].line,
        bucketAmounts,
        bucketCounts,
        totalAmount,
        totalCount
      }
    })

    // Sort by total amount descending and take top 5 for display
    // Keep the order consistent with the chart legend (orderedPayers)
    const top5Payers = payersData
      .sort((a, b) => {
        // Use the original ordering from orderedPayers for consistency with chart
        const indexA = payerNames.indexOf(a.payerName)
        const indexB = payerNames.indexOf(b.payerName)
        return indexA - indexB
      })
      .slice(0, 5)

    // Get formatted date bucket labels using the same logic as the chart
    const bucketData = chartData
      .map(dataPoint => {
        const bucketLabelStartDate = (
          dataPoint as { bucketLabelStartDate?: string }
        ).bucketLabelStartDate
        const bucketLabelEndDate = (
          dataPoint as { bucketLabelEndDate?: string }
        ).bucketLabelEndDate

        // Only include if we have both start and end dates
        if (!bucketLabelStartDate || !bucketLabelEndDate) {
          return null
        }

        return {
          bucketLabel: dataPoint.key,
          bucketLabelStartDate,
          bucketLabelEndDate
        }
      })
      .filter((bucket): bucket is NonNullable<typeof bucket> => bucket !== null)

    const { labels: formattedBucketLabels } = determineChartLabels(
      bucketData,
      bucketType
    )

    // Build rows data structure
    const rows = chartData.map((dataPoint, index) => {
      const bucket = dataPoint.key
      const formattedLabel = formattedBucketLabels[index] || bucket

      const payerAmounts = top5Payers.map(
        payer => payer.bucketAmounts[bucket] || 0
      )
      const payerCounts = top5Payers.map(
        payer => payer.bucketCounts[bucket] || 0
      )

      const rowTotalAmount = payerAmounts.reduce((sum, amt) => sum + amt, 0)
      const rowTotalCount = payerCounts.reduce((sum, cnt) => sum + cnt, 0)

      return {
        bucket,
        formattedLabel,
        payerAmounts,
        payerCounts,
        rowTotalAmount,
        rowTotalCount
      }
    })

    const grandTotalAmount = top5Payers.reduce(
      (sum, p) => sum + p.totalAmount,
      0
    )
    const grandTotalCount = top5Payers.reduce((sum, p) => sum + p.totalCount, 0)

    return (
      <div
        className="w-full overflow-x-auto"
        data-testid={
          TestSelectors.webapp.DeniedClaimsPerPayerTableSelectors.container
        }
      >
        <table
          className="w-full border-collapse text-sm"
          data-testid={
            TestSelectors.webapp.DeniedClaimsPerPayerTableSelectors.table
          }
        >
          <thead
            data-testid={
              TestSelectors.webapp.DeniedClaimsPerPayerTableSelectors.header
            }
          >
            <tr className="border-b-2 border-[var(--tokens-base-border)]">
              <th className="text-left p-2 font-semibold w-40 border-r border-[var(--tokens-base-border)]">
                {/* Empty header for date bucket column */}
              </th>
              {top5Payers.map(payer => (
                <th
                  key={payer.payerName}
                  className="text-left p-2 font-semibold"
                  data-testid={
                    TestSelectors.webapp.DeniedClaimsPerPayerTableSelectors
                      .payerHeader
                  }
                  data-testid-key={payer.payerName}
                >
                  <div className="flex items-center gap-2">
                    <div
                      className="w-3 h-3 rounded-sm flex-shrink-0"
                      style={{ backgroundColor: payer.color }}
                    />
                    <div className="break-words">{payer.payerName}</div>
                  </div>
                </th>
              ))}
              <th
                className="text-left p-2 font-semibold bg-[var(--tokens-base-text-invert)]"
                data-testid={
                  TestSelectors.webapp.DeniedClaimsPerPayerTableSelectors
                    .totalsHeader
                }
              >
                {t('routes.dashboardPrint.deniedClaimsPerPayer.table.totals')}
              </th>
            </tr>
          </thead>
          <tbody
            data-testid={
              TestSelectors.webapp.DeniedClaimsPerPayerTableSelectors.body
            }
          >
            {rows.map(row => (
              <React.Fragment key={row.bucket}>
                {/* Amount row */}
                <tr
                  data-testid={
                    TestSelectors.webapp.DeniedClaimsPerPayerTableSelectors
                      .amountRow
                  }
                  data-testid-key={row.bucket}
                >
                  <td
                    className="pt-2 px-2 pb-1 font-medium border-r border-[var(--tokens-base-border)]"
                    data-testid={
                      TestSelectors.webapp.DeniedClaimsPerPayerTableSelectors
                        .bucketLabelCell
                    }
                    data-testid-key={row.bucket}
                  >
                    {row.formattedLabel}
                  </td>
                  {row.payerAmounts.map((amount, idx) => {
                    const payerName = top5Payers[idx]?.payerName || ''
                    return (
                      <td
                        key={`${row.bucket}-amount-${idx}`}
                        className="text-left pt-2 px-2 pb-1"
                        data-testid={
                          TestSelectors.webapp
                            .DeniedClaimsPerPayerTableSelectors.payerAmountCell
                        }
                        data-testid-key={`${payerName}--${row.bucket}`}
                      >
                        {t('common.currency', { amount })}
                      </td>
                    )
                  })}
                  <td
                    className="text-left pt-2 px-2 pb-1 font-semibold bg-[var(--tokens-base-text-invert)]"
                    data-testid={
                      TestSelectors.webapp.DeniedClaimsPerPayerTableSelectors
                        .rowTotalAmountCell
                    }
                    data-testid-key={row.bucket}
                  >
                    {t('common.currency', { amount: row.rowTotalAmount })}
                  </td>
                </tr>

                {/* Denied Claims count row */}
                <tr
                  className="border-b border-[var(--tokens-base-border)]"
                  data-testid={
                    TestSelectors.webapp.DeniedClaimsPerPayerTableSelectors
                      .countRow
                  }
                  data-testid-key={row.bucket}
                >
                  <td
                    className="pt-1 px-2 pb-2 pl-4 border-r border-[var(--tokens-base-border)]"
                    data-testid={
                      TestSelectors.webapp.DeniedClaimsPerPayerTableSelectors
                        .countLabelCell
                    }
                    data-testid-key={row.bucket}
                  >
                    <div className="text-xs text-[var(--tokens-nav-head)]">
                      {t(
                        'routes.dashboardPrint.deniedClaimsPerPayer.table.deniedClaims'
                      )}
                    </div>
                  </td>
                  {row.payerCounts.map((count, idx) => {
                    const payerName = top5Payers[idx]?.payerName || ''
                    return (
                      <td
                        key={`${row.bucket}-count-${idx}`}
                        className="text-left pt-1 px-2 pb-2"
                        data-testid={
                          TestSelectors.webapp
                            .DeniedClaimsPerPayerTableSelectors.payerCountCell
                        }
                        data-testid-key={`${payerName}--${row.bucket}`}
                      >
                        {t('common.number', { value: count })}
                      </td>
                    )
                  })}
                  <td
                    className="text-left pt-1 px-2 pb-2 font-semibold bg-[var(--tokens-base-text-invert)]"
                    data-testid={
                      TestSelectors.webapp.DeniedClaimsPerPayerTableSelectors
                        .rowTotalCountCell
                    }
                    data-testid-key={row.bucket}
                  >
                    {t('common.number', { value: row.rowTotalCount })}
                  </td>
                </tr>
              </React.Fragment>
            ))}

            {/* Totals rows */}
            <tr
              className="border-t-2 border-[var(--tokens-base-border)] bg-[var(--tokens-base-text-invert)]"
              data-testid={
                TestSelectors.webapp.DeniedClaimsPerPayerTableSelectors
                  .grandTotalsRow
              }
            >
              <td
                className="pt-2 px-2 pb-1 border-r border-[var(--tokens-base-border)]"
                data-testid={
                  TestSelectors.webapp.DeniedClaimsPerPayerTableSelectors
                    .grandTotalLabelCell
                }
              >
                <div className="font-semibold">
                  {t('routes.dashboardPrint.deniedClaimsPerPayer.table.totals')}
                </div>
              </td>
              {top5Payers.map(payer => (
                <td
                  key={`${payer.payerName}-total-amount`}
                  className="text-left pt-2 px-2 pb-1 font-semibold bg-[var(--tokens-base-text-invert)]"
                  data-testid={
                    TestSelectors.webapp.DeniedClaimsPerPayerTableSelectors
                      .grandTotalPayerAmountCell
                  }
                  data-testid-key={payer.payerName}
                >
                  {t('common.currency', { amount: payer.totalAmount })}
                </td>
              ))}
              <td
                className="text-left pt-2 px-2 pb-1 font-semibold bg-[var(--tokens-base-text-invert)]"
                data-testid={
                  TestSelectors.webapp.DeniedClaimsPerPayerTableSelectors
                    .grandTotalAmountCell
                }
              >
                {t('common.currency', { amount: grandTotalAmount })}
              </td>
            </tr>
            <tr className="border-b border-[var(--tokens-base-border)] bg-[var(--tokens-base-text-invert)]">
              <td
                className="pt-1 px-2 pb-2 pl-4 border-r border-[var(--tokens-base-border)]"
                data-testid={
                  TestSelectors.webapp.DeniedClaimsPerPayerTableSelectors
                    .grandTotalCountLabelCell
                }
              >
                <div className="text-xs text-[var(--tokens-nav-head)]">
                  {t(
                    'routes.dashboardPrint.deniedClaimsPerPayer.table.deniedClaims'
                  )}
                </div>
              </td>
              {top5Payers.map(payer => (
                <td
                  key={`${payer.payerName}-total-count`}
                  className="text-left pt-1 px-2 pb-2 font-semibold bg-[var(--tokens-base-text-invert)]"
                  data-testid={
                    TestSelectors.webapp.DeniedClaimsPerPayerTableSelectors
                      .grandTotalPayerCountCell
                  }
                  data-testid-key={payer.payerName}
                >
                  {t('common.number', { value: payer.totalCount })}
                </td>
              ))}
              <td
                className="text-left pt-1 px-2 pb-2 font-semibold bg-[var(--tokens-base-text-invert)]"
                data-testid={
                  TestSelectors.webapp.DeniedClaimsPerPayerTableSelectors
                    .grandTotalCountCell
                }
              >
                {t('common.number', { value: grandTotalCount })}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    )
  }
)
