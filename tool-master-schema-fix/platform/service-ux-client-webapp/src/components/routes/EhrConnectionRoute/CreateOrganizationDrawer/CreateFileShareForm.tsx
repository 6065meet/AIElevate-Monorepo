import { observer } from 'mobx-react-lite'
import { EhrConnectionRouteSelectors } from '@/library-common-resources/testing/selectors/pages/EhrConnectionRoute'
import { Button } from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { UpsertFileShareForm } from '../OrganizationDrawer/forms/UpsertFileShareForm/UpsertFileShareForm'
import { handleResetConnectionTest } from '../OrganizationDrawer/forms/UpsertFileShareForm/UpsertFileShareForm.handlers'
import { useCreateOrganizationDrawerContext } from './CreateOrganizationDrawerLayout'

const TRANS_BASE =
  'routes.ehrConnection.2.createOrganization.steps.file-share' as const

/**
 * Create-mode wrapper for UpsertFileShareForm.
 *
 * Responsibilities:
 * - Resolves the formStore from the CreateOrganizationDrawerContext
 * - Provides the create-specific successAlertActions slot (Edit/reset button)
 *
 * Navigation and primary action buttons (Test Connection, Next) live in the
 * CreateOrganizationDrawerLayout footer — not inside this component.
 * In the confirm step the component is rendered in readOnly mode.
 */

interface CreateFileShareFormProps {
  readOnly?: boolean
}

export const CreateFileShareForm = observer(function CreateFileShareForm({
  readOnly = false
}: CreateFileShareFormProps) {
  const { t } = useTypedI18n()
  const context = useCreateOrganizationDrawerContext()
  const formStore = context?.createOrganizationStore?.fileShareFormStore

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
        EhrConnectionRouteSelectors.editOrganizationModal.fileShare
          .connectionSuccessEditKey
      }
    >
      {t('common.labels.edit')}
    </Button>
  )

  return (
    <UpsertFileShareForm
      formStore={formStore}
      readOnly={readOnly}
      successAlertActions={readOnly ? undefined : successAlertActions}
    />
  )
})
