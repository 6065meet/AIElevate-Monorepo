import { Alert } from '@ailevate/design-system'
import { PlugIcon } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { CodeBlock } from '@/src/components/common'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import ContactSupportLink from '../../ui/ContactSupportLink'

export const DatastoreConnectionError = observer(
  function DatastoreConnectionError() {
    const { t } = useTypedI18n()
    const { datastoreConnectionStore, rootStore } = useStores()

    if (!datastoreConnectionStore.showErrorAlert) {
      return null
    }

    const testResult = datastoreConnectionStore.testResult

    // Type guard to check if testResult has error details
    const hasErrorDetails =
      testResult && !testResult.ok ? testResult : undefined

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
          <ContactSupportLink />
        </Alert>

        <CodeBlock
          collapsible
          header={(() => {
            if (!hasErrorDetails) {
              return t(
                'routes.config.datastoreConnection.form.connectionError.viewErrorDetails'
              )
            }

            // Try to extract status code from the error response
            if (hasErrorDetails.httpStatus) {
              const status = hasErrorDetails.httpStatus
              const statusText = hasErrorDetails.httpStatusText || ''
              return t(
                'routes.config.datastoreConnection.form.connectionError.statusCode',
                {
                  status,
                  statusText: statusText ? ` ${statusText}` : ''
                }
              )
            }

            // Check server response for structured error info
            if (
              hasErrorDetails.serverResponse &&
              typeof hasErrorDetails.serverResponse === 'object' &&
              hasErrorDetails.serverResponse !== null &&
              'type' in hasErrorDetails.serverResponse &&
              'error' in hasErrorDetails.serverResponse
            ) {
              const serverResp = hasErrorDetails.serverResponse as {
                type: unknown
                error: unknown
              }
              return t(
                'routes.config.datastoreConnection.form.connectionError.errorDetails',
                {
                  type: String(serverResp.type),
                  error: String(serverResp.error)
                }
              )
            }

            // Fallback to originalError if available
            if (hasErrorDetails.originalError) {
              return hasErrorDetails.originalError
            }

            // Final fallback to generic error details text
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
