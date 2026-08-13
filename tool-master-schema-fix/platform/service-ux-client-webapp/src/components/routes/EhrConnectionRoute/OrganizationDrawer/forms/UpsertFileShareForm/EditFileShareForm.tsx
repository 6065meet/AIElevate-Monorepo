import { observer } from 'mobx-react-lite'
import { useOrganizationDrawerContext } from '../../OrganizationDrawerContext'
import { UpsertFileShareForm } from './UpsertFileShareForm'

interface EditFileShareFormProps {
  readOnly?: boolean
}

/**
 * Edit-mode wrapper for UpsertFileShareForm.
 *
 * Responsibilities:
 * - Resolves the formStore from the OrganizationDrawerContext
 *
 * All behavioral differences (field locking, password toggle, loading state, etc.)
 * are handled by computed properties on the formStore — not by this wrapper.
 * The Cancel button is rendered in the section header (EditFormSectionButton);
 * the submit button lives in EditOrganizationDrawerFooter.
 */
export const EditFileShareForm = observer(function EditFileShareForm({
  readOnly = false
}: EditFileShareFormProps) {
  const context = useOrganizationDrawerContext()
  const formStore = context?.editOrganizationStore?.fileShareFormStore

  // During hot reload, context may be temporarily unavailable
  if (!formStore) {
    return null
  }

  return <UpsertFileShareForm formStore={formStore} readOnly={readOnly} />
})
