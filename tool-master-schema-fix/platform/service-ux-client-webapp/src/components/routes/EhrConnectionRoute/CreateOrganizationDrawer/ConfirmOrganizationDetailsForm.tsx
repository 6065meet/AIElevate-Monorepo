import { observer } from 'mobx-react-lite'
import { UpsertOrganizationDetailsForm } from '../OrganizationDrawer/forms/UpsertOrganizationDetailsForm/UpsertOrganizationDetailsForm'
import { useCreateOrganizationDrawerContext } from './CreateOrganizationDrawerLayout'

/**
 * Confirm-step wrapper for UpsertOrganizationDetailsForm.
 *
 * Renders the form in read-only mode by default. When the user activates
 * inline editing for this section on the confirm step, `isEditing` flips to
 * `true` and the form becomes editable.
 *
 * Cancel and Update actions are owned by the CreateOrganizationDrawerLayout
 * footer and the section header Cancel button — not inside this component.
 */

interface ConfirmOrganizationDetailsFormProps {
  /** Whether this section is currently being inline-edited on the confirm step. */
  isEditing: boolean
}

export const ConfirmOrganizationDetailsForm = observer(
  function ConfirmOrganizationDetailsForm({
    isEditing
  }: ConfirmOrganizationDetailsFormProps) {
    const context = useCreateOrganizationDrawerContext()
    const formStore = context?.createOrganizationStore?.detailsFormStore

    if (!formStore) {
      return null
    }

    return (
      <UpsertOrganizationDetailsForm
        formStore={formStore}
        readOnly={!isEditing}
        isVendorLocked
      />
    )
  }
)
