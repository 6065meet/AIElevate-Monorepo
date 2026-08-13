import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import { chartColors } from '@/src/components/ui/Charts/chartColors'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { TopPayersWidgetStore } from '@/src/stores/DashboardStore/TopPayersWidgetStore'

interface TopPayersTableProps {
  widgetStore: TopPayersWidgetStore
}

interface PayerData {
  payerName: string
  color: string
  amount: number
  count: number
}

/**
 * Table component showing top payers data for print view.
 * Displays top 5 payers with denied amount and count data.
 */
export const TopPayersTable = observer(
  ({ widgetStore }: TopPayersTableProps) => {
    const { t } = useTypedI18n()

    // Use standard chart data (top 5 payers)
    const chartData = widgetStore.chartData
    const countData = widgetStore.countData

    if (!chartData || chartData.length === 0) {
      return null
    }

    // Build payer data with amounts and counts, assign colors
    const payersData: PayerData[] = chartData.map((dataPoint, index) => {
      const payerName = dataPoint.key
      const amount = typeof dataPoint.value === 'number' ? dataPoint.value : 0
      const count = countData[payerName] || 0
      const colorSet = chartColors[index % chartColors.length]

      return {
        payerName,
        color: colorSet.line,
        amount,
        count
      }
    })

    // Calculate totals
    const totalAmount = payersData.reduce((sum, p) => sum + p.amount, 0)
    const totalCount = payersData.reduce((sum, p) => sum + p.count, 0)

    return (
      <div
        className="w-full overflow-x-auto"
        data-testid={TestSelectors.webapp.TopPayersTableSelectors.container}
      >
        <table
          className="w-full border-collapse text-sm"
          data-testid={TestSelectors.webapp.TopPayersTableSelectors.table}
        >
          <thead
            data-testid={TestSelectors.webapp.TopPayersTableSelectors.header}
          >
            <tr
              className="border-b-2 border-gray-300"
              data-testid={
                TestSelectors.webapp.TopPayersTableSelectors.headerRow
              }
            >
              <th
                className="text-left p-2 font-semibold w-80"
                data-testid={
                  TestSelectors.webapp.TopPayersTableSelectors.payerHeader
                }
              >
                {t('routes.dashboardPrint.topPayers.table.payer')}
              </th>
              <th
                className="text-right p-2 font-semibold"
                data-testid={
                  TestSelectors.webapp.TopPayersTableSelectors
                    .deniedAmountHeader
                }
              >
                {t('routes.dashboardPrint.topPayers.table.deniedAmount')}
              </th>
              <th
                className="text-right p-2 font-semibold"
                data-testid={
                  TestSelectors.webapp.TopPayersTableSelectors
                    .deniedClaimsHeader
                }
              >
                {t('routes.dashboardPrint.topPayers.table.deniedClaims')}
              </th>
            </tr>
          </thead>
          <tbody
            data-testid={TestSelectors.webapp.TopPayersTableSelectors.body}
          >
            {payersData.map((payer, index) => (
              <tr
                key={payer.payerName}
                className="border-b border-gray-200"
                data-testid={
                  TestSelectors.webapp.TopPayersTableSelectors.dataRow
                }
                data-testid-key={payer.payerName}
              >
                <td
                  className="p-2"
                  data-testid={
                    TestSelectors.webapp.TopPayersTableSelectors.payerCell
                  }
                  data-testid-key={payer.payerName}
                >
                  <div className="flex items-center gap-2">
                    <div
                      className="w-3 h-3 rounded-sm flex-shrink-0"
                      style={{ backgroundColor: payer.color }}
                      data-testid={
                        TestSelectors.webapp.TopPayersTableSelectors
                          .payerColorIndicator
                      }
                      data-testid-key={payer.payerName}
                    />
                    <div
                      className="font-medium"
                      data-testid={
                        TestSelectors.webapp.TopPayersTableSelectors.payerName
                      }
                      data-testid-key={payer.payerName}
                    >
                      {payer.payerName}
                    </div>
                  </div>
                </td>
                <td
                  className="text-right p-2"
                  data-testid={
                    TestSelectors.webapp.TopPayersTableSelectors.amountCell
                  }
                  data-testid-key={payer.payerName}
                >
                  {t('common.currency', { amount: payer.amount })}
                </td>
                <td
                  className="text-right p-2"
                  data-testid={
                    TestSelectors.webapp.TopPayersTableSelectors.countCell
                  }
                  data-testid-key={payer.payerName}
                >
                  {t('common.number', { value: payer.count })}
                </td>
              </tr>
            ))}

            {/* Totals row */}
            <tr
              className="border-t-2 border-gray-300 bg-token-base-text-invert"
              data-testid={
                TestSelectors.webapp.TopPayersTableSelectors.totalsRow
              }
            >
              <td
                className="p-2"
                data-testid={
                  TestSelectors.webapp.TopPayersTableSelectors.totalsLabelCell
                }
              >
                <div className="font-semibold">
                  {t('routes.dashboardPrint.topPayers.table.totals')}
                </div>
              </td>
              <td
                className="text-right p-2 font-semibold"
                data-testid={
                  TestSelectors.webapp.TopPayersTableSelectors.totalAmountCell
                }
              >
                {t('common.currency', { amount: totalAmount })}
              </td>
              <td
                className="text-right p-2 font-semibold"
                data-testid={
                  TestSelectors.webapp.TopPayersTableSelectors.totalCountCell
                }
              >
                {t('common.number', { value: totalCount })}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    )
  }
)
