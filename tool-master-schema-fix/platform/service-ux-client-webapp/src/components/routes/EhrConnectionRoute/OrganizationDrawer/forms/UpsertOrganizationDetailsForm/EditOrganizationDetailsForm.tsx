import { observer } from 'mobx-react-lite'
import { useOrganizationDrawerContext } from '../../OrganizationDrawerContext'
import { UpsertOrganizationDetailsForm } from './UpsertOrganizationDetailsForm'

interface EditOrganizationDetailsFormProps {
  readOnly?: boolean
}

/**
 * Edit-mode wrapper for UpsertOrganizationDetailsForm.
 *
 * Responsibilities:
 * - Resolves the formStore from the OrganizationDrawerContext
 *
 * All behavioral differences (loading state, field disabled state, etc.)
 * are handled by computed properties on the formStore — not by this wrapper.
 * The Cancel button is rendered in the section header (EditFormSectionButton);
 * the submit button lives in EditOrganizationDrawerFooter.
 */
export const EditOrganizationDetailsForm = observer(
  function EditOrganizationDetailsForm({
    readOnly = false
  }: EditOrganizationDetailsFormProps) {
    const context = useOrganizationDrawerContext()
    const formStore = context?.editOrganizationStore?.detailsFormStore

    // During hot reload, context may be temporarily unavailable
    if (!formStore) {
      return null
    }

    return (
      <UpsertOrganizationDetailsForm
        formStore={formStore}
        readOnly={readOnly}
        isVendorLocked
      />
    )
  }
)
