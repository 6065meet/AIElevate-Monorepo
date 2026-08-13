import { observer } from 'mobx-react-lite'
import { UpsertOrganizationDetailsForm } from '../OrganizationDrawer/forms/UpsertOrganizationDetailsForm/UpsertOrganizationDetailsForm'
import { useCreateOrganizationDrawerContext } from './CreateOrganizationDrawerLayout'

/**
 * Create-mode wrapper for UpsertOrganizationDetailsForm.
 *
 * Responsibilities:
 * - Resolves the formStore from the CreateOrganizationDrawerContext
 *
 * Navigation and primary action buttons (Next, Back) live in the
 * CreateOrganizationDrawerLayout footer — not inside this component.
 * In the confirm step the component is rendered in readOnly mode.
 */

interface CreateOrganizationDetailsFormProps {
  readOnly?: boolean
}

export const CreateOrganizationDetailsForm = observer(
  function CreateOrganizationDetailsForm({
    readOnly = false
  }: CreateOrganizationDetailsFormProps) {
    const context = useCreateOrganizationDrawerContext()
    const formStore = context?.createOrganizationStore?.detailsFormStore

    // During hot reload, context may be temporarily unavailable
    if (!formStore) {
      return null
    }

    return (
      <UpsertOrganizationDetailsForm
        formStore={formStore}
        readOnly={readOnly}
      />
    )
  }
)
