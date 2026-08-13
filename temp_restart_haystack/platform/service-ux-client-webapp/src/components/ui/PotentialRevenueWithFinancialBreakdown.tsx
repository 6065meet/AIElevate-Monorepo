import type { Schemas } from '@/library-common-resources/schemas'
import { Button, Tooltip, TooltipTrigger } from '@/service-design-system'
import MetricTag from '@/src/components/routes/ClaimFlowRoute/MetricTag'
import FinancialBreakdown from './FinancialBreakdown'

interface PotentialRevenueWithFinancialBreakdownProps {
  amounts: Schemas.PaymentBreakdown | undefined
  children?: React.ReactNode
  'data-testid'?: string
  'data-testid-key'?: string
}

const PotentialRevenueWithFinancialBreakdown = ({
  amounts,
  children,
  'data-testid': dataTestId,
  'data-testid-key': dataTestIdKey
}: PotentialRevenueWithFinancialBreakdownProps) => {
  const financialItems = [
    {
      amount: amounts?.billed_amount,
      type: 'billed' as const
    },
    {
      amount: amounts?.allowed_amount,
      type: 'allowed' as const
    },
    {
      amount: amounts?.paid_amount,
      type: 'paid' as const
    },
    {
      amount: amounts?.denied_amount,
      type: 'denied' as const
    },
    {
      amount: amounts?.potential_amount,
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
              value={amounts?.potential_amount}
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
