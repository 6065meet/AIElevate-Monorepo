import { cn } from '@/service-design-system/lib/utils'
import { MiscSelectors } from '@/service-design-system/selectors/components'
import { getTestIdKey } from '@/service-design-system/selectors/helpers/getTestIdKey'

export type SkeletonVariant = 'default' | 'contrast'

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: SkeletonVariant
  testId?: string
  testIdKey?: string
}

function Skeleton({
  className,
  variant = 'default',
  testId,
  testIdKey,
  ...props
}: SkeletonProps) {
  return (
    <div
      data-testid={testId ?? MiscSelectors.skeleton.root}
      data-testid-key={getTestIdKey(testIdKey, props)}
      data-variant={variant}
      className={cn(
        'animate-pulse rounded-md',
        variant === 'contrast' ? 'bg-skeleton-contrast' : 'bg-skeleton',
        className
      )}
      {...props}
    />
  )
}

export { Skeleton }
