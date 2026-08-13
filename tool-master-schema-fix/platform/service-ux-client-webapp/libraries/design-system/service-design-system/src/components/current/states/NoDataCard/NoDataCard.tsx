import { FileX2Icon } from 'lucide-react'
import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import { useNoDataCardTranslations } from '@/service-design-system/lib/translations'
import { cn } from '@/service-design-system/lib/utils'
import { NoDataCardSelectors } from '@/service-design-system/selectors/components'

const DEFAULT_TITLE = 'No data to display'
const DEFAULT_MESSAGE =
  'There is currently no data to display for the selected organizations and date range.'

export interface NoDataCardProps extends ComponentPropsWithoutRef<'div'> {
  /** Override the default title (defaults to the noDataCard translations) */
  cardTitle?: ReactNode
  /** Override the default message (defaults to the noDataCard translations) */
  message?: ReactNode
  /** Override the default data-testid selector */
  testId?: string
  /** Set the data-testid-key attribute */
  testIdKey?: string
}

/**
 * NoDataCard component for displaying "no data to display yet" states in card-based UI components
 */
export const NoDataCard = ({
  cardTitle,
  message,
  testId,
  testIdKey,
  className,
  ...props
}: NoDataCardProps) => {
  const { translations } = useNoDataCardTranslations()

  return (
    <div
      className={cn(
        'w-full h-full min-h-[14.375rem] flex items-center justify-center text-token-base-text-50',
        className
      )}
      role="status"
      data-testid={testId ?? NoDataCardSelectors.container}
      data-testid-key={testIdKey}
      {...props}
    >
      <div
        className="flex flex-col gap-4 items-center max-w-[19.5rem]"
        data-testid={NoDataCardSelectors.content}
      >
        <div
          className="flex items-center gap-2"
          data-testid={NoDataCardSelectors.header}
        >
          <FileX2Icon data-testid={NoDataCardSelectors.icon} />
          <span
            className="text-[1.125rem] text-token-base-text-50 leading-[150%] font-medium"
            data-testid={NoDataCardSelectors.title}
          >
            {cardTitle ?? translations.title ?? DEFAULT_TITLE}
          </span>
        </div>
        <div
          className="text-[0.875rem] leading-[150%] font-medium text-center"
          data-testid={NoDataCardSelectors.message}
        >
          {message ?? translations.message ?? DEFAULT_MESSAGE}
        </div>
      </div>
    </div>
  )
}
