import type { ReactNode } from 'react'
import { Alert } from '@/service-design-system/components/current/alerts'
import { CodeBlock } from '@/service-design-system/components/current/misc/CodeBlock'
import { useDefaultErrorTranslations } from '@/service-design-system/lib/translations'
import { cn } from '@/service-design-system/lib/utils'
import { DefaultErrorSelectors } from '@/service-design-system/selectors/components'

const DEFAULT_TITLE = 'Error loading data'
const DEFAULT_DATA_VALIDATION_FAILED_MESSAGE =
  "The data received from the server doesn't match the expected format. Please try again or contact support if the issue persists."
const DEFAULT_VIEW_DETAILS_LABEL = 'View error details'

/**
 * Format an error (including stack trace and cause) for the technical details block.
 */
function formatErrorDetails(error: Error): string {
  let details = `${error.toString()}${error.stack ? `\n\nStack trace:\n${error.stack}` : ''}`

  // Handle error.cause - format as Error or stringify object
  if (error.cause) {
    details += '\n\nCause:\n'
    if (error.cause instanceof Error) {
      details += `${error.cause.toString()}${error.cause.stack ? `\n${error.cause.stack}` : ''}`
    } else {
      details += JSON.stringify(error.cause, null, 2)
    }
  }

  return details
}

export interface DefaultErrorProps {
  error: Error
  /**
   * Optional custom title for the error alert
   * Defaults to the defaultError translations ('Error loading data')
   */
  title?: ReactNode
  /**
   * Optional custom description override
   * If not provided, will use error message or fallback to validation error message
   */
  description?: string
  /**
   * Optional custom CSS class for the container
   */
  className?: string
  /**
   * Whether to render the collapsible technical details block
   * (the platform gates this to admin users)
   * @default false
   */
  showDetails?: boolean
  /**
   * Optional pre-formatted technical details override
   * Defaults to the error's message, stack trace and cause
   */
  details?: string
  /** Override the default data-testid selector */
  testId?: string
  /** Set the data-testid-key attribute */
  testIdKey?: string
}

/**
 * Default error component used by Loader and QueryLoader
 * Displays an error alert with user-friendly message and collapsible technical details
 */
export function DefaultError({
  error,
  title,
  description,
  className,
  showDetails = false,
  details,
  testId,
  testIdKey
}: DefaultErrorProps) {
  const { translations } = useDefaultErrorTranslations()

  // Extract a user-friendly message from the error
  // For Zod errors, show a simplified message instead of the full validation details
  const userFriendlyMessage =
    description ??
    (error.message.includes('validation failed')
      ? (translations.dataValidationFailedMessage ??
        DEFAULT_DATA_VALIDATION_FAILED_MESSAGE)
      : error.message.split('\n')[0]) // Use first line for user

  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center p-4 gap-4 max-w-full',
        className
      )}
      data-testid={testId ?? DefaultErrorSelectors.container}
      data-testid-key={testIdKey}
    >
      <Alert
        variant="error"
        className="w-full max-w-2xl"
        header={title ?? translations.title ?? DEFAULT_TITLE}
        testId={DefaultErrorSelectors.alert}
      >
        {userFriendlyMessage}
      </Alert>
      {showDetails && (
        <CodeBlock
          collapsible
          defaultOpen={false}
          header={translations.viewDetailsLabel ?? DEFAULT_VIEW_DETAILS_LABEL}
          className="w-full max-w-2xl"
        >
          {details ?? formatErrorDetails(error)}
        </CodeBlock>
      )}
    </div>
  )
}
