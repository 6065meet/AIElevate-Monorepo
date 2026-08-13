import { observer } from 'mobx-react-lite'
import { EhrConnectionRouteSelectors } from '@/library-common-resources/testing/selectors/pages/EhrConnectionRoute'
import { Button } from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { UpsertDatabaseConnectionForm } from '../OrganizationDrawer/forms/UpsertDatabaseConnectionForm/UpsertDatabaseConnectionForm'
import { handleResetConnectionTest } from '../OrganizationDrawer/forms/UpsertDatabaseConnectionForm/UpsertDatabaseConnectionForm.handlers'
import { useCreateOrganizationDrawerContext } from './CreateOrganizationDrawerLayout'

const TRANS_BASE =
  'routes.ehrConnection.createOrganization.steps.connect' as const

/**
 * Create-mode wrapper for UpsertDatabaseConnectionForm.
 *
 * Responsibilities:
 * - Resolves the formStore from the CreateOrganizationDrawerContext
 * - Provides the create-specific successAlertActions slot (Edit/reset button)
 * - Supplies the vendor name for the success alert
 *
 * Navigation and primary action buttons (Test Connection, Next) live in the
 * CreateOrganizationDrawerLayout footer — not inside this component.
 * In the confirm step the component is rendered in readOnly mode.
 */

interface CreateDatabaseConnectionFormProps {
  readOnly?: boolean
}

export const CreateDatabaseConnectionForm = observer(
  function CreateDatabaseConnectionForm({
    readOnly = false
  }: CreateDatabaseConnectionFormProps) {
    const { t } = useTypedI18n()
    const context = useCreateOrganizationDrawerContext()
    const formStore = context?.createOrganizationStore?.databaseFormStore

    // During hot reload, context may be temporarily unavailable
    if (!formStore) {
      return null
    }

    const successAlertActions = (
      <Button
        variant="default"
        size="sm"
        onPress={handleResetConnectionTest(formStore)}
        testIdKey={
          EhrConnectionRouteSelectors.editOrganizationModal.connect
            .connectionSuccessEditKey
        }
      >
        {t('common.labels.edit')}
      </Button>
    )

    return (
      <UpsertDatabaseConnectionForm
        formStore={formStore}
        readOnly={readOnly}
        vendorName={
          context?.createOrganizationStore?.selectedVendorName ?? undefined
        }
        successAlertActions={readOnly ? undefined : successAlertActions}
      />
    )
  }
)
