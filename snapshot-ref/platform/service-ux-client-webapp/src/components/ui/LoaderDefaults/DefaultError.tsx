import { Alert, CodeBlock } from '@/service-design-system'
import { USER_ROLES } from '@/src/constants/UserRoles'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { formatErrorDetails } from '@/src/libs/helpers/errors'
import { cn } from '@/src/libs/utils'

export interface DefaultErrorProps {
  error: Error
  /**
   * Optional custom title for the error alert
   * Defaults to 'common.error'
   */
  title?: string
  /**
   * Optional custom description override
   * If not provided, will use error message or fallback to validation error message
   */
  description?: string
  /**
   * Optional custom CSS class for the container
   */
  className?: string
}

/**
 * Default error component used by Loader and QueryLoader
 * Displays an error alert with user-friendly message and collapsible technical details
 */
export function DefaultError({
  error,
  title,
  description,
  className
}: DefaultErrorProps) {
  const { t } = useTypedI18n()
  const { userStore } = useStores()
  const isAdmin =
    userStore?.user?.roles?.some(role => role === USER_ROLES.ADMIN) || false

  // Extract a user-friendly message from the error
  // For Zod errors, show a simplified message instead of the full validation details
  const userFriendlyMessage =
    description ??
    (error.message.includes('validation failed')
      ? t('common.errors.dataValidationFailed')
      : error.message.split('\n')[0]) // Use first line for user

  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center p-4 gap-4 max-w-full',
        className
      )}
    >
      <Alert
        variant="error"
        className="w-full max-w-2xl"
        header={title ?? t('common.error')}
      >
        {userFriendlyMessage}
      </Alert>
      {isAdmin && (
        <CodeBlock
          collapsible
          defaultOpen={false}
          header={t('common.viewErrorDetails')}
          className="w-full max-w-2xl"
        >
          {formatErrorDetails(error)}
        </CodeBlock>
      )}
    </div>
  )
}
