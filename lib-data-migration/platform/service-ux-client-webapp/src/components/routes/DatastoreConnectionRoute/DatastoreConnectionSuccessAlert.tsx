import { Alert } from '@ailevate/design-system'
import { PlugIcon } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

export const DatastoreConnectionSuccessAlert = observer(
  function DatastoreConnectionSuccessAlert() {
    const { t } = useTypedI18n()
    const { datastoreConnectionStore } = useStores()

    if (!datastoreConnectionStore.showSuccessAlert) {
      return null
    }

    return (
      <Alert
        variant="success"
        icon={<PlugIcon size={20} />}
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
