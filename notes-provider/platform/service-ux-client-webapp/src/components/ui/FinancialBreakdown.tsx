import MetricTag from '@/src/components/routes/ClaimFlowRoute/MetricTag'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { TranslationKeysWithoutInterpolations } from '@/src/libs/i18n/types'
import { cn } from '@/src/libs/utils'

interface FinancialBreakdownItem {
  amount: number | undefined
  type: 'billed' | 'allowed' | 'paid' | 'denied' | 'potential'
}

interface FinancialBreakdownProps {
  items: FinancialBreakdownItem[]
  className?: string
}

const FinancialBreakdown = ({
  items,
  className = ''
}: FinancialBreakdownProps) => {
  const { t } = useTypedI18n()

  const getDefaultLabelKey = (
    type: FinancialBreakdownItem['type']
  ): TranslationKeysWithoutInterpolations => {
    switch (type) {
      case 'billed':
        return 'common.financial.billedAmount'
      case 'allowed':
        return 'common.financial.allowedAmount'
      case 'paid':
        return 'common.financial.paidAmount'
      case 'denied':
        return 'common.financial.deniedAmount'
      case 'potential':
        return 'common.financial.potentialAmount'
      default:
        return 'common.financial.amount'
    }
  }

  const getIcon = (type: FinancialBreakdownItem['type']) => {
    switch (type) {
      case 'billed':
        return 'landmark'
      case 'allowed':
        return 'file-check'
      case 'paid':
        return 'check'
      case 'denied':
        return 'ban'
      case 'potential':
        return 'trending-up'
      default:
        return 'settings2'
    }
  }

  const getVariant = (type: FinancialBreakdownItem['type']) => {
    switch (type) {
      case 'billed':
        return 'neutral'
      case 'allowed':
        return 'neutral'
      case 'paid':
        return 'positive'
      case 'denied':
        return 'negative'
      case 'potential':
        return 'positive'
      default:
        return 'neutral'
    }
  }

  return (
    <div className={cn(className)}>
      {items.map((item, index) => (
        <div
          key={item.type}
          className={cn(
            'flex items-center justify-between',
            index < items.length - 1 &&
              `border-b border-[#CACACA] dark:border-[#666]`
          )}
        >
          <div className="p-2 flex items-center gap-3">
            <span className="text-foreground font-medium text-[0.875rem] leading-[150%]">
              {t(getDefaultLabelKey(item.type))}
            </span>
          </div>
          <div className="p-2">
            <MetricTag
              value={item.amount}
              variant={getVariant(item.type)}
              iconVariant={getIcon(item.type)}
              currency={true}
            />
          </div>
        </div>
      ))}
    </div>
  )
}

export default FinancialBreakdown
