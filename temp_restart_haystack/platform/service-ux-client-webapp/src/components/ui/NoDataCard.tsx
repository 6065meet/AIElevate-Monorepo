import { FileX2Icon } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import type { ComponentPropsWithoutRef } from 'react'
import { NoDataCardSelectors } from '@/library-common-resources/testing/selectors/webapp'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { cn } from '@/src/libs/utils'

interface NoDataCardProps extends ComponentPropsWithoutRef<'div'> {}

/**
 * NoDataCard component for displaying "no data to display yet" states in card-based UI components
 */
export const NoDataCard = observer(
  ({ className, ...props }: NoDataCardProps) => {
    const { t } = useTypedI18n()

    return (
      // biome-ignore lint/a11y/useSemanticElements: changing it to an output causes visual bugs
      <div
        className={cn(
          'w-full h-full min-h-[14.375rem] flex items-center justify-center text-[#676767] dark:text-[#A0A0A0]',
          className
        )}
        role="status"
        data-testid={NoDataCardSelectors.container}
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
              className="text-[1.125rem] text-[#676767] leading-[150%] font-medium"
              data-testid={NoDataCardSelectors.title}
            >
              {t('common.noDataCard.title')}
            </span>
          </div>
          <div
            className="text-[0.875rem] leading-[150%] font-medium text-center"
            data-testid={NoDataCardSelectors.message}
          >
            {t('common.noDataCard.message')}
          </div>
        </div>
      </div>
    )
  }
)
