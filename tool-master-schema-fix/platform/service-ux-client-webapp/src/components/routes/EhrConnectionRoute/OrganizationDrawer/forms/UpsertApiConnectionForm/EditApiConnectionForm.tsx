import { observer } from 'mobx-react-lite'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { getEhrVendorDisplayName } from '@/src/utils/ehrVendorDisplayName'
import { useOrganizationDrawerContext } from '../../OrganizationDrawerContext'
import { UpsertApiConnectionForm } from './UpsertApiConnectionForm'

interface EditApiConnectionFormProps {
  readOnly?: boolean
}

/**
 * Edit-mode wrapper for UpsertApiConnectionForm.
 *
 * Responsibilities:
 * - Resolves the apiFormStore from the OrganizationDrawerContext
 * - Supplies the vendor name for the success alert
 *
 * All behavioral differences (field locking, secret toggle, loading state, etc.)
 * are handled by computed properties on the formStore — not by this wrapper.
 * The Cancel button is rendered in the section header (EditFormSectionButton);
 * the submit button lives in EditOrganizationDrawerFooter.
 */
export const EditApiConnectionForm = observer(function EditApiConnectionForm({
  readOnly = false
}: EditApiConnectionFormProps) {
  const { tUnsafe } = useTypedI18n()
  const context = useOrganizationDrawerContext()
  const formStore = context?.editOrganizationStore?.apiFormStore

  // During hot reload, context may be temporarily unavailable
  if (!formStore) {
    return null
  }

  const organizationEntity = context?.organization?.organizationEntity
  const vendorName = organizationEntity?.ehrVendorName
    ? getEhrVendorDisplayName(
        tUnsafe,
        organizationEntity.ehrVendorId,
        organizationEntity.ehrVendorName
      )
    : undefined

  return (
    <UpsertApiConnectionForm
      formStore={formStore}
      readOnly={readOnly}
      vendorName={vendorName}
      ehrVendorId={organizationEntity?.ehrVendorId}
    />
  )
})
