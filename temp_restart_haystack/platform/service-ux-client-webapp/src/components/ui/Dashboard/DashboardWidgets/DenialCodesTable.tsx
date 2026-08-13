import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import DenialCode from '@/src/components/routes/ClaimFlowRoute/DenialCode'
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

    return (
      <div
        className="w-full overflow-x-auto"
        data-testid={TestSelectors.webapp.DenialCodesTableSelectors.container}
      >
        <table
          className="w-full border-collapse text-sm"
          data-testid={TestSelectors.webapp.DenialCodesTableSelectors.table}
        >
          <thead
            data-testid={TestSelectors.webapp.DenialCodesTableSelectors.header}
          >
            <tr
              className="border-b-2 border-[var(--tokens-base-border)]"
              data-testid={
                TestSelectors.webapp.DenialCodesTableSelectors.headerRow
              }
            >
              <th
                className="text-center p-2 font-semibold w-12"
                data-testid={
                  TestSelectors.webapp.DenialCodesTableSelectors.numberHeader
                }
              >
                #
              </th>
              <th
                className="text-left p-2 font-semibold w-40"
                data-testid={
                  TestSelectors.webapp.DenialCodesTableSelectors.codeHeader
                }
              >
                {t('routes.dashboardPrint.denialCodes.table.code')}
              </th>
              <th
                className="text-right p-2 font-semibold"
                data-testid={
                  TestSelectors.webapp.DenialCodesTableSelectors.amountHeader
                }
              >
                {t('routes.dashboardPrint.denialCodes.table.amount')}
              </th>
              <th
                className="text-right p-2 font-semibold"
                data-testid={
                  TestSelectors.webapp.DenialCodesTableSelectors
                    .deniedClaimsHeader
                }
              >
                {t('routes.dashboardPrint.denialCodes.table.deniedClaims')}
              </th>
            </tr>
          </thead>
          <tbody
            data-testid={TestSelectors.webapp.DenialCodesTableSelectors.body}
          >
            {denialCodesData.map((item, index) => (
              <tr
                key={item.code}
                className="border-b border-[var(--tokens-base-border)]"
                data-testid={
                  TestSelectors.webapp.DenialCodesTableSelectors.dataRow
                }
                data-testid-key={item.code}
              >
                <td
                  className="text-center p-2 text-[var(--tokens-nav-head)]"
                  data-testid={
                    TestSelectors.webapp.DenialCodesTableSelectors.numberCell
                  }
                  data-testid-key={item.code}
                >
                  {index + 1}
                </td>
                <td
                  className="p-2"
                  data-testid={
                    TestSelectors.webapp.DenialCodesTableSelectors.codeCell
                  }
                  data-testid-key={item.code}
                >
                  <DenialCode value={item.code} size="sm" />
                </td>
                <td
                  className="text-right p-2"
                  data-testid={
                    TestSelectors.webapp.DenialCodesTableSelectors.amountCell
                  }
                  data-testid-key={item.code}
                >
                  {t('common.currency', { amount: item.amount })}
                </td>
                <td
                  className="text-right p-2"
                  data-testid={
                    TestSelectors.webapp.DenialCodesTableSelectors.countCell
                  }
                  data-testid-key={item.code}
                >
                  {t('common.number', { value: item.count })}
                </td>
              </tr>
            ))}

            {/* Totals row */}
            <tr
              className="border-t-2 border-[var(--tokens-base-border)] bg-[var(--tokens-base-text-invert)]"
              data-testid={
                TestSelectors.webapp.DenialCodesTableSelectors.totalsRow
              }
            >
              <td className="p-2"></td>
              <td
                className="p-2"
                data-testid={
                  TestSelectors.webapp.DenialCodesTableSelectors.totalsLabelCell
                }
              >
                <div className="font-semibold">
                  {t('routes.dashboardPrint.denialCodes.table.totals')}
                </div>
              </td>
              <td
                className="text-right p-2 font-semibold"
                data-testid={
                  TestSelectors.webapp.DenialCodesTableSelectors.totalAmountCell
                }
              >
                {widgetStore.getTotalAmountFormatted()}
              </td>
              <td
                className="text-right p-2 font-semibold"
                data-testid={
                  TestSelectors.webapp.DenialCodesTableSelectors.totalCountCell
                }
              >
                {widgetStore.getTotalCountFormatted()}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    )
  }
)
