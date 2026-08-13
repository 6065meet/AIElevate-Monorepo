import { Alert, AlertDialog } from '@ailevate/design-system'
import { PlugIcon } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { CodeBlock } from '@/src/components/common'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import ContactSupportLink from '../../ui/ContactSupportLink'

export const DatastoreBootstrapError = observer(
  function DatastoreBootstrapError() {
    const { t } = useTypedI18n()
    const { datastoreConnectionStore, rootStore } = useStores()

    if (!datastoreConnectionStore.showBootstrapErrorAlert) {
      return null
    }

    const bootstrapError = datastoreConnectionStore.bootstrapError

    return (
      <AlertDialog
        defaultOpen={true}
        title={t('routes.config.datastoreConnection.form.bootstrapError.title')}
      >
        <div className="space-y-4">
          <Alert variant="error" icon={<PlugIcon className="w-4 h-4" />}>
            {t(
              'routes.config.datastoreConnection.form.bootstrapError.description'
            )}
            <br />
            <ContactSupportLink />
          </Alert>

          <CodeBlock
            collapsible
            header={t(
              'routes.config.datastoreConnection.form.bootstrapError.viewErrorDetails'
            )}
          >
            {bootstrapError}
          </CodeBlock>
        </div>
      </AlertDialog>
    )
  }
)
