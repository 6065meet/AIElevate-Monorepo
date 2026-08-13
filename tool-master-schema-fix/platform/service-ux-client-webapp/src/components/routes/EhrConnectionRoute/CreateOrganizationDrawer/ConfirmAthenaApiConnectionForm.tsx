import { observer } from 'mobx-react-lite'
import { UpsertApiConnectionForm } from '../OrganizationDrawer/forms/UpsertApiConnectionForm/UpsertApiConnectionForm'
import { useCreateOrganizationDrawerContext } from './CreateOrganizationDrawerLayout'

/**
 * Confirm-step wrapper for UpsertApiConnectionForm — Athena (REST API) vendors.
 *
 * Renders the API connection form in read-only mode by default. When the user
 * activates inline editing for this section, `isEditing` flips to `true` and
 * the form becomes editable. No `successAlertActions` are provided; after a
 * successful test the user clicks "Update" in the drawer footer.
 *
 * Cancel and Update actions are owned by CreateOrganizationDrawerLayout.
 */

interface ConfirmAthenaApiConnectionFormProps {
  /** Whether this section is currently being inline-edited on the confirm step. */
  isEditing: boolean
}

export const ConfirmAthenaApiConnectionForm = observer(
  function ConfirmAthenaApiConnectionForm({
    isEditing
  }: ConfirmAthenaApiConnectionFormProps) {
    const context = useCreateOrganizationDrawerContext()
    const formStore = context?.createOrganizationStore?.apiFormStore

    if (!formStore) {
      return null
    }

    return (
      <UpsertApiConnectionForm
        formStore={formStore}
        readOnly={!isEditing}
        vendorName={
          context?.createOrganizationStore?.selectedVendorName ?? undefined
        }
        ehrVendorId={
          context?.createOrganizationStore?.selectedVendorId ?? undefined
        }
        successAlertActions={undefined}
      />
    )
  }
)
