import { observer } from 'mobx-react-lite'
import { UpsertDatabaseConnectionForm } from '../OrganizationDrawer/forms/UpsertDatabaseConnectionForm/UpsertDatabaseConnectionForm'
import { useCreateOrganizationDrawerContext } from './CreateOrganizationDrawerLayout'

/**
 * Confirm-step wrapper for UpsertDatabaseConnectionForm — NextGen (SQL) vendors.
 *
 * Renders the SQL connection form in read-only mode by default. When the user
 * activates inline editing for this section, `isEditing` flips to `true` and
 * the form becomes editable. No `successAlertActions` are provided; after a
 * successful test the user clicks "Update" in the drawer footer.
 *
 * Cancel and Update actions are owned by CreateOrganizationDrawerLayout.
 */

interface ConfirmNextGenConnectionFormProps {
  /** Whether this section is currently being inline-edited on the confirm step. */
  isEditing: boolean
}

export const ConfirmNextGenConnectionForm = observer(
  function ConfirmNextGenConnectionForm({
    isEditing
  }: ConfirmNextGenConnectionFormProps) {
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
