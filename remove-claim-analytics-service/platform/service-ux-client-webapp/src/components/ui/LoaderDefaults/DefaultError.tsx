import { Alert } from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

/**
 * Default error component used by Loader and QueryLoader
 * Displays an error alert with internationalized title and error message
 */
export function DefaultError({ error }: { error: Error }) {
  const { t } = useTypedI18n()

  return (
    <div className="flex items-center justify-center p-8">
      <Alert variant="error" className="max-w-2xl" header={t('common.error')}>
        {error.message}
      </Alert>
    </div>
  )
}
