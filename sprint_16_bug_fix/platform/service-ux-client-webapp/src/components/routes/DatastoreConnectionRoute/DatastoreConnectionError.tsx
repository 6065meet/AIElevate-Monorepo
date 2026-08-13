import { Alert, ExternalLink } from '@ailevate/design-system'
import { PlugIcon } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { CodeBlock } from '@/src/components/common'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

export const DatastoreConnectionError = observer(
  function DatastoreConnectionError() {
    const { t } = useTypedI18n()
    const { datastoreConnectionStore, rootStore } = useStores()

    if (!datastoreConnectionStore.showErrorAlert) {
      return null
    }

    const testResult = datastoreConnectionStore.testResult

    return (
      <div className="space-y-4">
        <Alert
          variant="error"
          icon={<PlugIcon className="w-4 h-4" />}
          header={t(
            'routes.config.datastoreConnection.form.connectionError.title'
          )}
        >
          {t(
            'routes.config.datastoreConnection.form.connectionError.description'
          )}
          <br />
          <ExternalLink
            href={rootStore.contactSupportLink}
            variant="link"
            subVariant="primary"
            className="p-0"
          >
            {t(
              'routes.config.datastoreConnection.form.connectionError.contactSupport'
            )}
          </ExternalLink>
        </Alert>

        <CodeBlock
          collapsible
          header={(() => {
            // Try to extract status code from the error response
            if ((testResult as any)?.httpStatus) {
              const status = (testResult as any).httpStatus
              const statusText = (testResult as any).httpStatusText || ''
              return t(
                'routes.config.datastoreConnection.form.connectionError.statusCode',
                {
                  status,
                  statusText: statusText ? ` ${statusText}` : ''
                }
              )
            }
            // Also check server response for structured error info
            if (
              (testResult as any)?.serverResponse?.type &&
              (testResult as any)?.serverResponse?.error
            ) {
              return t(
                'routes.config.datastoreConnection.form.connectionError.errorDetails',
                {
                  type: (testResult as any).serverResponse.type,
                  error: (testResult as any).serverResponse.error
                }
              )
            }
            // Fallback to generic error details text
            return t(
              'routes.config.datastoreConnection.form.connectionError.viewErrorDetails'
            )
          })()}
        >
          {JSON.stringify(testResult, null, 2)}
        </CodeBlock>
      </div>
    )
  }
)
