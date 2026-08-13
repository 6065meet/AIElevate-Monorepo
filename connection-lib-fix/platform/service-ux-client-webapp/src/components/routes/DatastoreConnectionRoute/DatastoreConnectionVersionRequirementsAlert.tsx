import { Alert } from '@ailevate/design-system'
import { observer } from 'mobx-react-lite'
import { useStores } from '@/src/hooks/useStores'
import { TypedTrans } from '../../common'

export const DatastoreConnectionVersionRequirementsAlert = observer(
  function DatastoreConnectionVersionRequirementsAlert() {
    const { datastoreConnectionStore } = useStores()

    if (!datastoreConnectionStore.showVersionRequirementsAlert) {
      return null
    }

    return (
      <Alert variant="default">
        <div>
          <div className="font-medium">
            <TypedTrans i18nKey="routes.config.datastoreConnection.form.versionRequirements.title" />
          </div>
          <div className="text-sm mt-2">
            <TypedTrans
              i18nKey="routes.config.datastoreConnection.form.versionRequirements.requirements"
              components={{
                ul: <ul className="list-disc list-inside space-y-1" />,
                li: <li />
              }}
            />
          </div>
        </div>
      </Alert>
    )
  }
)
