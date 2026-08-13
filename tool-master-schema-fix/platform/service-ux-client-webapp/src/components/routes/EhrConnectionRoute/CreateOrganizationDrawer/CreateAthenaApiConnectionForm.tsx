import { observer } from 'mobx-react-lite'
import { EhrConnectionRouteSelectors } from '@/library-common-resources/testing/selectors/pages/EhrConnectionRoute'
import { Button } from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { UpsertApiConnectionForm } from '../OrganizationDrawer/forms/UpsertApiConnectionForm/UpsertApiConnectionForm'
import { handleResetApiConnectionTest } from '../OrganizationDrawer/forms/UpsertApiConnectionForm/UpsertApiConnectionForm.handlers'
import { useCreateOrganizationDrawerContext } from './CreateOrganizationDrawerLayout'

/**
 * Create-mode wrapper for UpsertApiConnectionForm — Athena (REST API) vendors.
 *
 * Responsibilities:
 * - Resolves apiFormStore from CreateOrganizationDrawerContext
 * - Provides the create-specific successAlertActions slot (Edit/reset button)
 * - Supplies the vendor name for the success alert
 *
 * Navigation and primary action buttons (Test Connection, Next) live in the
 * CreateOrganizationDrawerLayout footer — not inside this component.
 */

interface CreateAthenaApiConnectionFormProps {
  readOnly?: boolean
}

export const CreateAthenaApiConnectionForm = observer(
  function CreateAthenaApiConnectionForm({
    readOnly = false
  }: CreateAthenaApiConnectionFormProps) {
    const { t } = useTypedI18n()
    const context = useCreateOrganizationDrawerContext()
    const formStore = context?.createOrganizationStore?.apiFormStore

    if (!formStore) {
      return null
    }

    const successAlertActions = (
      <Button
        variant="default"
        size="sm"
        onPress={handleResetApiConnectionTest(formStore)}
        testIdKey={
          EhrConnectionRouteSelectors.editOrganizationModal.apiConnect
            .connectionSuccessEditKey
        }
      >
        {t('common.labels.edit')}
      </Button>
    )

    return (
      <UpsertApiConnectionForm
        formStore={formStore}
        readOnly={readOnly}
        vendorName={
          context?.createOrganizationStore?.selectedVendorName ?? undefined
        }
        ehrVendorId={
          context?.createOrganizationStore?.selectedVendorId ?? undefined
        }
        successAlertActions={readOnly ? undefined : successAlertActions}
      />
    )
  }
)
