import { observer } from 'mobx-react-lite'
import { EhrConnectionRouteSelectors } from '@/library-common-resources/testing/selectors/pages/EhrConnectionRoute'
import { Button } from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { UpsertDatabaseConnectionForm } from '../OrganizationDrawer/forms/UpsertDatabaseConnectionForm/UpsertDatabaseConnectionForm'
import { handleResetConnectionTest } from '../OrganizationDrawer/forms/UpsertDatabaseConnectionForm/UpsertDatabaseConnectionForm.handlers'
import { useCreateOrganizationDrawerContext } from './CreateOrganizationDrawerLayout'

const TRANS_BASE =
  'routes.ehrConnection.2.createOrganization.steps.connect' as const

/**
 * Create-mode wrapper for UpsertDatabaseConnectionForm — NextGen (SQL) vendors.
 *
 * Responsibilities:
 * - Resolves databaseFormStore from CreateOrganizationDrawerContext
 * - Provides the create-specific successAlertActions slot (Edit/reset button)
 * - Supplies the vendor name for the success alert
 *
 * Navigation and primary action buttons (Test Connection, Next) live in the
 * CreateOrganizationDrawerLayout footer — not inside this component.
 */

interface CreateNextGenConnectionFormProps {
  readOnly?: boolean
}

export const CreateNextGenConnectionForm = observer(
  function CreateNextGenConnectionForm({
    readOnly = false
  }: CreateNextGenConnectionFormProps) {
    const { t } = useTypedI18n()
    const context = useCreateOrganizationDrawerContext()
    const formStore = context?.createOrganizationStore?.databaseFormStore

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
