import { AlertCircleIcon } from 'lucide-react'
import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import { useErrorCardTranslations } from '@/service-design-system/lib/translations'
import { cn } from '@/service-design-system/lib/utils'
import { ErrorCardSelectors } from '@/service-design-system/selectors/components'

const DEFAULT_TITLE = 'Loading Error'
const DEFAULT_MESSAGE =
  'Something went wrong. Please reload the page or reach out to support.'

export interface ErrorCardProps extends ComponentPropsWithoutRef<'div'> {
  /** The error being displayed; clicking the title copies its details to the clipboard */
  error: Error
  /** Override the default title (defaults to the errorCard translations) */
  cardTitle?: ReactNode
  /** Override the default message (defaults to the errorCard translations) */
  message?: ReactNode
  /** Override the default data-testid selector */
  testId?: string
  /** Set the data-testid-key attribute */
  testIdKey?: string
}

/**
 * ErrorCard component for displaying error states in card-based UI components
 */
export const ErrorCard = ({
  error,
  cardTitle,
  message,
  testId,
  testIdKey,
  className,
  ...props
}: ErrorCardProps) => {
  const { translations } = useErrorCardTranslations()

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
        'w-full h-full min-h-[14.375rem] flex items-center justify-center text-token-base-text-50',
        className
      )}
      role="alert"
      data-testid={testId ?? ErrorCardSelectors.container}
      data-testid-key={testIdKey}
      {...props}
    >
      <div
        className="flex flex-col gap-4 items-center max-w-[19.5rem]"
        data-testid={ErrorCardSelectors.content}
      >
        <button
          type="button"
          className="flex items-center gap-2 cursor-default"
          onClick={copyErrorToClipboard}
          data-testid={ErrorCardSelectors.copyButton}
        >
          <AlertCircleIcon data-testid={ErrorCardSelectors.icon} />
          <span
            className="text-[1.125rem] text-token-base-text-50 leading-[150%] font-medium"
            data-testid={ErrorCardSelectors.title}
          >
            {cardTitle ?? translations.title ?? DEFAULT_TITLE}
          </span>
        </button>
        <div
          className="text-[0.875rem] leading-[150%] font-medium text-center"
          data-testid={ErrorCardSelectors.message}
        >
          {message ?? translations.message ?? DEFAULT_MESSAGE}
        </div>
      </div>
    </div>
  )
}
