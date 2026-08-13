import { AlertCircleIcon } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import type { ComponentPropsWithoutRef } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { cn } from '@/src/libs/utils'

interface ErrorCardProps extends ComponentPropsWithoutRef<'div'> {
  error: Error
  testIdKey?: string
}

/**
 * ErrorCard component for displaying error states in card-based UI components
 */
export const ErrorCard = observer(
  ({ error, testIdKey, className, ...props }: ErrorCardProps) => {
    const { t } = useTypedI18n()
    const copyErrorToClipboard = () => {
      // Get full error details including stack trace
      let errorText = `${error.toString()}\r\n stack:\r\n${error.stack}`
      // add inner error if it exists
      if (error.cause) errorText += `\r\n cause: ${error.cause}`

      navigator.clipboard
        .writeText(errorText)
        .then(() => {
          console.log('Error details copied to clipboard \r\n', error)
        })
        .catch(err => {
          console.error('Failed to copy error details:', err, error)
        })
    }
    return (
      <div
        className={cn(
          'w-full h-full min-h-[14.375rem] flex items-center justify-center text-[#676767] dark:text-[#A0A0A0]',
          className
        )}
        role="alert"
        data-testid={TestSelectors.webapp.ErrorCardSelectors.container}
        data-testid-key={testIdKey}
        {...props}
      >
        <div
          className="flex flex-col gap-4 items-center max-w-[19.5rem]"
          data-testid={TestSelectors.webapp.ErrorCardSelectors.content}
        >
          <button
            type="button"
            className="flex items-center gap-2 cursor-default"
            onClick={copyErrorToClipboard}
            data-testid={TestSelectors.webapp.ErrorCardSelectors.copyButton}
          >
            <AlertCircleIcon
              data-testid={TestSelectors.webapp.ErrorCardSelectors.icon}
            />
            <span
              className="text-[1.125rem] text-[#676767] leading-[150%] font-medium"
              data-testid={TestSelectors.webapp.ErrorCardSelectors.title}
            >
              {t('common.cardError.title')}
            </span>
          </button>
          <div
            className="text-[0.875rem] leading-[150%] font-medium text-center"
            data-testid={TestSelectors.webapp.ErrorCardSelectors.message}
          >
            {t('common.cardError.message')}
          </div>
        </div>
      </div>
    )
  }
)
