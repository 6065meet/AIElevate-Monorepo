import { observer } from 'mobx-react-lite'
import { UpsertDatabaseConnectionForm } from '../OrganizationDrawer/forms/UpsertDatabaseConnectionForm/UpsertDatabaseConnectionForm'
import { useCreateOrganizationDrawerContext } from './CreateOrganizationDrawerLayout'

/**
 * Confirm-step wrapper for UpsertDatabaseConnectionForm.
 *
 * Renders the form in read-only mode by default. When the user activates
 * inline editing for this section on the confirm step, `isEditing` flips to
 * `true` and the form becomes editable.
 *
 * No `successAlertActions` are provided: after a successful test the user
 * clicks "Update" in the drawer footer to commit the changes, so an in-banner
 * Edit button would be redundant. Connection test state is reset when entering
 * and exiting edit mode via `cancelConfirmEdit` / `handleConfirmEditSection`.
 *
 * Cancel and Update actions are owned by the CreateOrganizationDrawerLayout
 * footer and the section header Cancel button — not inside this component.
 */

interface ConfirmDatabaseConnectionFormProps {
  /** Whether this section is currently being inline-edited on the confirm step. */
  isEditing: boolean
}

export const ConfirmDatabaseConnectionForm = observer(
  function ConfirmDatabaseConnectionForm({
    isEditing
  }: ConfirmDatabaseConnectionFormProps) {
    const context = useCreateOrganizationDrawerContext()
    const formStore = context?.createOrganizationStore?.databaseFormStore

    if (!formStore) {
      return null
    }

    return (
      <UpsertDatabaseConnectionForm
        formStore={formStore}
        readOnly={!isEditing}
        vendorName={
          context?.createOrganizationStore?.selectedVendorName ?? undefined
        }
        successAlertActions={undefined}
      />
    )
  }
)
