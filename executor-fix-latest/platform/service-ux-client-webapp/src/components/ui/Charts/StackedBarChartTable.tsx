import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import DenialCode from '@/src/components/routes/ClaimFlowRoute/DenialCode'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { chartColors } from './chartColors'
import type { ChartDataPoint } from './interfaces'

interface StackedBarChartTableProps {
  data: ChartDataPoint[]
  countData?: Map<string, Record<string, number>>
  sortedPayers: string[]
  sortedKeys: string[]
}

/**
 * Table component showing denial codes by payer with color-coded rows
 */
export const StackedBarChartTable = observer(
  ({
    data,
    countData,
    sortedPayers,
    sortedKeys
  }: StackedBarChartTableProps) => {
    const { t } = useTypedI18n()

    // Get top 5 denial codes for a specific payer, sorted by amount descending
    const getTop5DenialCodesForPayer = (payer: string) => {
      const payerData = data.find(d => d.tick === payer)
      if (!payerData) return []

      const denialCodeAmounts: Array<{ code: string; amount: number }> = []

      sortedKeys.forEach(denialCode => {
        const value = payerData[denialCode]
        if (typeof value === 'number' && value > 0) {
          denialCodeAmounts.push({ code: denialCode, amount: value })
        }
      })

      // Sort by amount descending and take top 5
      return denialCodeAmounts
        .sort((a, b) => b.amount - a.amount)
        .slice(0, 5)
        .map(item => item.code)
    }

    // Calculate totals for a specific payer
    const calculatePayerTotals = (payer: string, top5Codes: string[]) => {
      const payerData = data.find(d => d.tick === payer)
      if (!payerData) return { amount: 0, claims: 0 }

      let amount = 0
      let claims = 0

      top5Codes.forEach(denialCode => {
        const value = payerData[denialCode]
        if (typeof value === 'number') {
          amount += value
        }
        const count = countData?.get(payer)?.[denialCode] ?? 0
        claims += count
      })

      return { amount, claims }
    }

    // Calculate totals for each position (column)
    const calculatePositionTotals = () => {
      const totals: Array<{ amount: number; claims: number }> = [
        { amount: 0, claims: 0 }, // Position 1
        { amount: 0, claims: 0 }, // Position 2
        { amount: 0, claims: 0 }, // Position 3
        { amount: 0, claims: 0 }, // Position 4
        { amount: 0, claims: 0 } // Position 5
      ]

      sortedPayers.forEach(payer => {
        const payerData = data.find(d => d.tick === payer)
        if (!payerData) return

        const top5Codes = getTop5DenialCodesForPayer(payer)
        top5Codes.forEach((denialCode, index) => {
          const value = payerData[denialCode]
          if (typeof value === 'number') {
            totals[index].amount += value
          }
          const count = countData?.get(payer)?.[denialCode] ?? 0
          totals[index].claims += count
        })
      })

      return totals
    }

    const positionTotals = calculatePositionTotals()

    // Calculate grand totals
    const grandTotal = {
      amount: positionTotals.reduce((sum, col) => sum + col.amount, 0),
      claims: positionTotals.reduce((sum, col) => sum + col.claims, 0)
    }

    return (
      <div
        className="w-full overflow-x-auto"
        data-testid={
          TestSelectors.webapp.StackedBarChartTableSelectors.container
        }
      >
        <table
          className="w-full border-collapse text-sm border-[var(--tokens-base-border)]"
          data-testid={TestSelectors.webapp.StackedBarChartTableSelectors.table}
        >
          <tbody
            data-testid={
              TestSelectors.webapp.StackedBarChartTableSelectors.body
            }
          >
            {sortedPayers.map((payer, payerIndex) => {
              const payerData = data.find(d => d.tick === payer)
              if (!payerData) return null

              const colorSet = chartColors[payerIndex % chartColors.length]
              const top5Codes = getTop5DenialCodesForPayer(payer)
              const payerTotals = calculatePayerTotals(payer, top5Codes)

              const rows = []

              // Denial codes row
              rows.push(
                <tr
                  key={`${payer}-codes`}
                  className="border-t border-[var(--tokens-base-border)] bg-[var(--tokens-base-text-invert)]"
                  data-testid={
                    TestSelectors.webapp.StackedBarChartTableSelectors
                      .payerCodesRow
                  }
                  data-testid-key={payer}
                >
                  <th
                    scope="row"
                    className="p-2 align-top border-r border-[var(--tokens-base-border)]"
                    data-testid={
                      TestSelectors.webapp.StackedBarChartTableSelectors
                        .payerHeaderCell
                    }
                    data-testid-key={payer}
                  >
                    <div className="flex items-center gap-2">
                      <div
                        className="w-4 h-4 rounded"
                        style={{ backgroundColor: colorSet.line }}
                        role="presentation"
                        aria-label={`Chart color for ${payer}`}
                      />
                      <span className="font-semibold">{payer}</span>
                    </div>
                  </th>
                  {[0, 1, 2, 3, 4].map(index => {
                    const denialCode = top5Codes[index]
                    return (
                      <td
                        key={`${payer}-${index}-code`}
                        className="text-center p-2 text-sm"
                        data-testid={
                          TestSelectors.webapp.StackedBarChartTableSelectors
                            .denialCodeCell
                        }
                        data-testid-key={
                          denialCode
                            ? `${payer}--${denialCode}`
                            : `${payer}--position-${index + 1}`
                        }
                      >
                        {denialCode && (
                          <DenialCode value={denialCode} size="sm" />
                        )}
                      </td>
                    )
                  })}
                  <td className="text-center p-2 bg-[var(--tokens-base-text-invert)]"></td>
                </tr>
              )

              // Amount row
              rows.push(
                <tr
                  key={`${payer}-amount`}
                  data-testid={
                    TestSelectors.webapp.StackedBarChartTableSelectors
                      .payerAmountRow
                  }
                  data-testid-key={payer}
                >
                  <td
                    className="text-left p-2 pl-4 border-r border-[var(--tokens-base-border)]"
                    data-testid={
                      TestSelectors.webapp.StackedBarChartTableSelectors
                        .amountLabelCell
                    }
                    data-testid-key={payer}
                  >
                    <div className="text-xs text-[var(--tokens-nav-head)]">
                      {t(
                        'routes.dashboardPrint.deniedClaimsPerPayer.table.amount'
                      )}
                    </div>
                  </td>
                  {[0, 1, 2, 3, 4].map(index => {
                    const denialCode = top5Codes[index]
                    const amount =
                      denialCode && typeof payerData[denialCode] === 'number'
                        ? payerData[denialCode]
                        : 0
                    return (
                      <td
                        key={`${payer}-${index}-amount`}
                        className="text-center p-2"
                        data-testid={
                          TestSelectors.webapp.StackedBarChartTableSelectors
                            .denialCodeAmountCell
                        }
                        data-testid-key={
                          denialCode
                            ? `${payer}--${denialCode}`
                            : `${payer}--position-${index + 1}`
                        }
                      >
                        {denialCode ? t('common.currency', { amount }) : ''}
                      </td>
                    )
                  })}
                  <td
                    className="text-center p-2 bg-[var(--tokens-base-text-invert)]"
                    data-testid={
                      TestSelectors.webapp.StackedBarChartTableSelectors
                        .payerTotalAmountCell
                    }
                    data-testid-key={payer}
                  >
                    {t('common.currency', { amount: payerTotals.amount })}
                  </td>
                </tr>
              )

              // Denied claims row
              rows.push(
                <tr
                  key={`${payer}-claims`}
                  className="border-b border-[var(--tokens-base-border)]"
                  data-testid={
                    TestSelectors.webapp.StackedBarChartTableSelectors
                      .payerClaimsRow
                  }
                  data-testid-key={payer}
                >
                  <td
                    className="text-left p-2 pl-4 border-r border-[var(--tokens-base-border)]"
                    data-testid={
                      TestSelectors.webapp.StackedBarChartTableSelectors
                        .claimsLabelCell
                    }
                    data-testid-key={payer}
                  >
                    <div className="text-xs text-[var(--tokens-nav-head)]">
                      {t(
                        'routes.dashboardPrint.deniedClaimsPerPayer.table.deniedClaims'
                      )}
                    </div>
                  </td>
                  {[0, 1, 2, 3, 4].map(index => {
                    const denialCode = top5Codes[index]
                    const count = denialCode
                      ? (countData?.get(payer)?.[denialCode] ?? 0)
                      : 0
                    return (
                      <td
                        key={`${payer}-${index}-claims`}
                        className="text-center p-2"
                        data-testid={
                          TestSelectors.webapp.StackedBarChartTableSelectors
                            .denialCodeClaimsCell
                        }
                        data-testid-key={
                          denialCode
                            ? `${payer}--${denialCode}`
                            : `${payer}--position-${index + 1}`
                        }
                      >
                        {denialCode ? t('common.number', { value: count }) : ''}
                      </td>
                    )
                  })}
                  <td
                    className="text-center p-2 bg-[var(--tokens-base-text-invert)] border-b border-[var(--tokens-base-border)]"
                    data-testid={
                      TestSelectors.webapp.StackedBarChartTableSelectors
                        .payerTotalClaimsCell
                    }
                    data-testid-key={payer}
                  >
                    {t('common.number', { value: payerTotals.claims })}
                  </td>
                </tr>
              )

              return rows
            })}
            {/* Totals row */}
            <tr
              className="border-t-2 border-[var(--tokens-base-border)] bg-[var(--tokens-base-text-invert)] font-semibold"
              data-testid={
                TestSelectors.webapp.StackedBarChartTableSelectors
                  .grandTotalsRow
              }
            >
              <th
                scope="row"
                className="p-2 border-r border-[var(--tokens-base-border)] text-left align-top"
                data-testid={
                  TestSelectors.webapp.StackedBarChartTableSelectors
                    .grandTotalLabelCell
                }
              >
                {t('routes.dashboardPrint.deniedClaimsPerPayer.table.totals')}
              </th>
              {positionTotals.map((totals, index) => (
                <td
                  key={`total-position-${index + 1}`}
                  className="text-center p-2"
                  data-testid={
                    TestSelectors.webapp.StackedBarChartTableSelectors
                      .positionTotalCell
                  }
                  data-testid-key={`position-${index + 1}`}
                >
                  <div>{t('common.currency', { amount: totals.amount })}</div>
                  <div className="text-xs font-bold text-[var(--tokens-nav-head)] mt-4">
                    {t('common.number', { value: totals.claims })}
                  </div>
                </td>
              ))}
              <td
                className="text-center p-2 bg-[var(--tokens-base-text-invert)]"
                data-testid={
                  TestSelectors.webapp.StackedBarChartTableSelectors
                    .grandTotalCell
                }
              >
                <div>{t('common.currency', { amount: grandTotal.amount })}</div>
                <div className="text-xs font-bold text-[var(--tokens-nav-head)] mt-4">
                  {t('common.number', { value: grandTotal.claims })}
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    )
  }
)
