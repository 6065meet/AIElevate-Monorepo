import { cn } from '@/src/libs/utils'

interface NoDataAvailableProps {
  testId?: string
  className?: string
  t: (key: string) => string
}

/**
 * Shared component to display when chart has no data available
 */
export const NoDataAvailable = ({
  testId,
  className,
  t
}: NoDataAvailableProps) => (
  <div
    data-testid={testId}
    className={cn(
      'w-full h-24 flex items-center justify-center text-muted-foreground',
      className
    )}
  >
    {t('common.labels.noChartDataAvailable')}
  </div>
)
