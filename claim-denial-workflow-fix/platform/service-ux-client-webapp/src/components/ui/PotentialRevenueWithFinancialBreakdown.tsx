import { Button, Tooltip, TooltipTrigger } from '@/service-design-system'
import MetricTag from '@/src/components/routes/ClaimFlowRoute/MetricTag'
import type { ClaimEntity } from '@/src/entities/ClaimEntity'
import type { ClaimSummaryEntity } from '@/src/entities/ClaimSummaryEntity'
import FinancialBreakdown from './FinancialBreakdown'

interface FinancialBreakdownTooltipProps {
  claim: ClaimSummaryEntity | ClaimEntity | undefined
  children?: React.ReactNode
  'data-testid'?: string
  'data-testid-key'?: string
}

const PotentialRevenueWithFinancialBreakdown = ({
  claim,
  children,
  'data-testid': dataTestId,
  'data-testid-key': dataTestIdKey
}: FinancialBreakdownTooltipProps) => {
  // Create financial breakdown items from claim data
  const financialItems = [
    {
      amount: claim?.totals.billed_amount,
      type: 'billed' as const
    },
    {
      amount: claim?.totals.allowed_amount,
      type: 'allowed' as const
    },
    {
      amount: claim?.totals.paid_amount,
      type: 'paid' as const
    },
    {
      amount: claim?.totals.denied_amount,
      type: 'denied' as const
    },
    {
      amount: claim?.totals.potential_amount,
      type: 'potential' as const
    }
  ]

  return (
    <TooltipTrigger>
      <div data-testid={dataTestId} data-testid-key={dataTestIdKey}>
        {children || (
          <Button
            variant="ghost"
            size="sm"
            className="p-0 rounded-full h-[1.25rem]"
          >
            <MetricTag
              value={claim?.totals.potential_amount}
              currency={true}
              variant="positive"
              iconVariant="trending-up"
            />
          </Button>
        )}
      </div>
      <Tooltip className="flex flex-col overflow-hidden p-0 dark:shadow-md dark:shadow-white/10">
        <FinancialBreakdown items={financialItems} />
      </Tooltip>
    </TooltipTrigger>
  )
}

export default PotentialRevenueWithFinancialBreakdown
