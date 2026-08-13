import { TestSelectors } from '@/library-common-resources/testing'
import { cn } from '@/src/libs/utils'

interface NoDataAvailableProps {
  testId?: string
  testIdKey?: string
  className?: string
  t: (key: string) => string
}

/**
 * Shared component to display when chart has no data available
 */
export const NoDataAvailable = ({
  testId,
  testIdKey,
  className,
  t
}: NoDataAvailableProps) => (
  <div
    data-testid={
      testId ?? TestSelectors.webapp.NoDataAvailableSelectors.container
    }
    data-testid-key={testIdKey}
    className={cn(
      'w-full h-full min-h-[18.75rem] flex items-center justify-center text-center text-muted-foreground',
      className
    )}
  >
    {t('common.labels.noChartDataAvailable')}
  </div>
)
