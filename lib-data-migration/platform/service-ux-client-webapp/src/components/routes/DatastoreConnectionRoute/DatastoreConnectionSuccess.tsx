import { Alert } from '@ailevate/design-system'
import { CheckCircle } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

export const DatastoreConnectionSuccess = observer(
  function DatastoreConnectionSuccess() {
    const { t } = useTypedI18n()
    const { datastoreConnectionStore } = useStores()

    const testResult = datastoreConnectionStore.testResult

    if (!testResult?.ok) {
      return null
    }

    return (
      <Alert
        variant="success"
        icon={<CheckCircle className="w-4 h-4" />}
        header={t(
          'routes.config.datastoreConnection.form.connectionSuccess.title'
        )}
      >
        {t(
          'routes.config.datastoreConnection.form.connectionSuccess.description'
        )}
      </Alert>
    )
  }
)
