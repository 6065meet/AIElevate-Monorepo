import { observer } from 'mobx-react-lite'
import { useOrganizationDrawerContext } from '../../OrganizationDrawerContext'
import { UpsertDatabaseConnectionForm } from './UpsertDatabaseConnectionForm'

interface EditDatabaseConnectionFormProps {
  readOnly?: boolean
}

/**
 * Edit-mode wrapper for UpsertDatabaseConnectionForm.
 *
 * Responsibilities:
 * - Resolves the formStore from the OrganizationDrawerContext
 * - Supplies the vendor name for the success alert
 *
 * All behavioral differences (field locking, password toggle, loading state, etc.)
 * are handled by computed properties on the formStore — not by this wrapper.
 * The Cancel button is rendered in the section header (EditFormSectionButton);
 * the submit button lives in EditOrganizationDrawerFooter.
 */
export const EditDatabaseConnectionForm = observer(
  function EditDatabaseConnectionForm({
    readOnly = false
  }: EditDatabaseConnectionFormProps) {
    const context = useOrganizationDrawerContext()
    const formStore = context?.editOrganizationStore?.databaseFormStore

    // During hot reload, context may be temporarily unavailable
    if (!formStore) {
      return null
    }

    return (
      <UpsertDatabaseConnectionForm
        formStore={formStore}
        readOnly={readOnly}
        vendorName={
          context?.organization?.organizationEntity?.ehrVendorName ?? undefined
        }
      />
    )
  }
)
