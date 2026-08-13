import { observer } from 'mobx-react-lite'
import { Fragment } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import {
  Cell,
  Column,
  Row,
  Table,
  TableBody,
  TableHeader
} from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { DeniedClaimsExpandedWidgetStore } from '@/src/stores/DashboardStore/DeniedClaimsExpandedWidgetStore'

const SELECTORS = TestSelectors.webapp.DeniedClaimsPerPayerTableSelectors

interface DeniedClaimsPerPayerTableProps {
  widgetStore: DeniedClaimsExpandedWidgetStore
}

/**
 * Table showing denied claims per payer for print / PDF view.
 * Displays top 5 payers as columns with date-bucket rows; all data comes
 * from store computed getters to keep rendering logic out of this component.
 */
export const DeniedClaimsPerPayerTable = observer(
  ({ widgetStore }: DeniedClaimsPerPayerTableProps) => {
    const { t } = useTypedI18n()

    if (widgetStore.chartData.length === 0) return null

    const { tablePayersData, tableRows, grandTotalAmount, grandTotalCount } =
      widgetStore

    return (
      <Table
        testId={SELECTORS.table}
        containerProps={{ testId: SELECTORS.container }}
        isStriped={false}
      >
        <TableHeader data-testid={SELECTORS.header}>
          <Row showDivider>
            {/* Empty header cell for the date-bucket label column */}
            <Column isRowHeader isColumnHeader={false} width={160} />
            {tablePayersData.map(payer => (
              <Column
                key={payer.payerName}
                testId={SELECTORS.payerHeader}
                testIdKey={payer.payerName}
              >
                <div className="flex items-center gap-2">
                  <div
                    className="w-3 h-3 rounded-sm flex-shrink-0"
                    style={{ backgroundColor: payer.color }}
                  />
                  <span>{payer.payerName}</span>
                </div>
              </Column>
            ))}
            <Column testId={SELECTORS.totalsHeader}>
              {t('routes.dashboardPrint.deniedClaimsPerPayer.table.totals')}
            </Column>
          </Row>
        </TableHeader>

        <TableBody data-testid={SELECTORS.body}>
          {tableRows.map(row => (
            <Fragment key={row.bucket}>
              {/* Amount row */}
              <Row testId={SELECTORS.amountRow} testIdKey={row.bucket}>
                <Cell
                  testId={SELECTORS.bucketLabelCell}
                  testIdKey={row.bucket}
                  verticalAlign="bottom"
                >
                  <span className="font-medium">{row.formattedLabel}</span>
                </Cell>
                {row.payerAmounts.map((amount, idx) => (
                  <Cell
                    key={`${row.bucket}-amount-${idx}`}
                    testId={SELECTORS.payerAmountCell}
                    testIdKey={`${tablePayersData[idx]?.payerName ?? idx}--${row.bucket}`}
                    verticalAlign="bottom"
                  >
                    {t('common.currency', { amount })}
                  </Cell>
                ))}
                <Cell
                  testId={SELECTORS.rowTotalAmountCell}
                  testIdKey={row.bucket}
                  verticalAlign="bottom"
                >
                  <span className="font-semibold">
                    {t('common.currency', { amount: row.rowTotalAmount })}
                  </span>
                </Cell>
              </Row>

              {/* Denied claims count row */}
              <Row
                testId={SELECTORS.countRow}
                testIdKey={row.bucket}
                showDivider
              >
                <Cell
                  testId={SELECTORS.countLabelCell}
                  testIdKey={row.bucket}
                  verticalAlign="top"
                >
                  <span className="text-xs text-token-nav-head">
                    {t(
                      'routes.dashboardPrint.deniedClaimsPerPayer.table.deniedClaims'
                    )}
                  </span>
                </Cell>
                {row.payerCounts.map((count, idx) => (
                  <Cell
                    key={`${row.bucket}-count-${idx}`}
                    testId={SELECTORS.payerCountCell}
                    testIdKey={`${tablePayersData[idx]?.payerName ?? idx}--${row.bucket}`}
                    verticalAlign="top"
                  >
                    {t('common.number', { value: count })}
                  </Cell>
                ))}
                <Cell
                  testId={SELECTORS.rowTotalCountCell}
                  testIdKey={row.bucket}
                  verticalAlign="top"
                >
                  <span className="font-semibold">
                    {t('common.number', { value: row.rowTotalCount })}
                  </span>
                </Cell>
              </Row>
            </Fragment>
          ))}

          {/* Grand totals — amount row */}
          <Row testId={SELECTORS.grandTotalsRow} showDivider={false}>
            <Cell testId={SELECTORS.grandTotalLabelCell} verticalAlign="bottom">
              <span className="font-semibold">
                {t('routes.dashboardPrint.deniedClaimsPerPayer.table.totals')}
              </span>
            </Cell>
            {tablePayersData.map(payer => (
              <Cell
                key={`${payer.payerName}-total-amount`}
                testId={SELECTORS.grandTotalPayerAmountCell}
                testIdKey={payer.payerName}
                verticalAlign="bottom"
              >
                <span className="font-semibold">
                  {t('common.currency', { amount: payer.totalAmount })}
                </span>
              </Cell>
            ))}
            <Cell
              testId={SELECTORS.grandTotalAmountCell}
              verticalAlign="bottom"
            >
              <span className="font-semibold">
                {t('common.currency', { amount: grandTotalAmount })}
              </span>
            </Cell>
          </Row>

          {/* Grand totals — count row */}
          <Row showDivider>
            <Cell
              testId={SELECTORS.grandTotalCountLabelCell}
              verticalAlign="top"
            >
              <span className="text-xs text-token-nav-head">
                {t(
                  'routes.dashboardPrint.deniedClaimsPerPayer.table.deniedClaims'
                )}
              </span>
            </Cell>
            {tablePayersData.map(payer => (
              <Cell
                key={`${payer.payerName}-total-count`}
                testId={SELECTORS.grandTotalPayerCountCell}
                testIdKey={payer.payerName}
                verticalAlign="top"
              >
                <span className="font-semibold">
                  {t('common.number', { value: payer.totalCount })}
                </span>
              </Cell>
            ))}
            <Cell testId={SELECTORS.grandTotalCountCell} verticalAlign="top">
              <span className="font-semibold">
                {t('common.number', { value: grandTotalCount })}
              </span>
            </Cell>
          </Row>
        </TableBody>
      </Table>
    )
  }
)
