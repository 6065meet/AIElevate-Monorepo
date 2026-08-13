import { useNavigate, useSearch } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { EditDatabaseConnectionForm } from '@/src/components/routes/EhrConnectionRoute/OrganizationDrawer/forms/UpsertDatabaseConnectionForm/EditDatabaseConnectionForm'
import { handleCancelEdit as handleDatabaseCancelEdit } from '@/src/components/routes/EhrConnectionRoute/OrganizationDrawer/forms/UpsertDatabaseConnectionForm/UpsertDatabaseConnectionForm.handlers'
import { EditFileShareForm } from '@/src/components/routes/EhrConnectionRoute/OrganizationDrawer/forms/UpsertFileShareForm/EditFileShareForm'
import { handleCancelEdit as handleFileShareCancelEdit } from '@/src/components/routes/EhrConnectionRoute/OrganizationDrawer/forms/UpsertFileShareForm/UpsertFileShareForm.handlers'
import { EditOrganizationDetailsForm } from '@/src/components/routes/EhrConnectionRoute/OrganizationDrawer/forms/UpsertOrganizationDetailsForm/EditOrganizationDetailsForm'
import { handleCancelEdit as handleDetailsCancelEdit } from '@/src/components/routes/EhrConnectionRoute/OrganizationDrawer/forms/UpsertOrganizationDetailsForm/UpsertOrganizationDetailsForm.handlers'
import { useOrganizationDrawerContext } from '@/src/components/routes/EhrConnectionRoute/OrganizationDrawer/OrganizationDrawerContext'
import { OrganizationSummary } from '@/src/components/routes/EhrConnectionRoute/OrganizationDrawer/OrganizationSummary/OrganizationSummary'
import {
  handleEditSection,
  handleLeave
} from '@/src/components/routes/EhrConnectionRoute/OrganizationDrawer/OrganizationSummary/OrganizationSummary.handlers'
import type { EditableSection } from '@/src/components/routes/EhrConnectionRoute/OrganizationDrawer/OrganizationSummary.types'
import UnsavedChangesPrompt from '@/src/components/ui/unsavedChangesPrompt'
import { ROUTES } from '@/src/config/routeConstants'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

const TRANS_BASE_UNSAVED =
  'routes.ehrConnection.editOrganization.unsavedChanges' as const

export const EditOrganizationRoute = observer(function EditOrganizationRoute() {
  const { t } = useTypedI18n()
  const search = useSearch({ from: ROUTES.EHR_CONNECTION_EDIT })
  const navigate = useNavigate({ from: ROUTES.EHR_CONNECTION_EDIT })
  const context = useOrganizationDrawerContext()
  const editStore = context?.editOrganizationStore

  const detailsFormStore = editStore?.detailsFormStore
  const databaseFormStore = editStore?.databaseFormStore
  const fileShareFormStore = editStore?.fileShareFormStore

  // Convert boolean flags to array for component
  const editingSections: EditableSection[] = []
  if (search.details) editingSections.push('details')
  if (search.database) editingSections.push('database')
  if (search.fileShare) editingSections.push('fileShare')

  const isEditingDetails = editingSections.includes('details')
  const isEditingDatabase = editingSections.includes('database')
  const isEditingFileShare = editingSections.includes('fileShare')

  const hasUnsavedChanges =
    (isEditingDetails && (detailsFormStore?.hasChanges ?? false)) ||
    (isEditingDatabase && (databaseFormStore?.hasChanges ?? false)) ||
    (isEditingFileShare && (fileShareFormStore?.hasChanges ?? false))

  const isSaving = editStore?.isSaving ?? false

  return (
    <div className="py-6">
      <OrganizationSummary
        editingSections={editingSections}
        onEditSection={section => {
          void handleEditSection(
            navigate,
            section,
            editingSections.includes(section),
            detailsFormStore,
            databaseFormStore,
            fileShareFormStore
          )()
        }}
        onCancelEditSection={section => {
          if (section === 'details' && detailsFormStore)
            void handleDetailsCancelEdit(detailsFormStore, navigate)()
          else if (section === 'database' && databaseFormStore)
            void handleDatabaseCancelEdit(databaseFormStore, navigate)()
          else if (section === 'fileShare' && fileShareFormStore)
            void handleFileShareCancelEdit(fileShareFormStore, navigate)()
        }}
        detailsForm={
          <EditOrganizationDetailsForm readOnly={!isEditingDetails} />
        }
        databaseForm={
          <EditDatabaseConnectionForm readOnly={!isEditingDatabase} />
        }
        fileShareForm={
          editStore?.requiresFileShareStep ? (
            <EditFileShareForm readOnly={!isEditingFileShare} />
          ) : undefined
        }
      />
      <UnsavedChangesPrompt
        hasUnsavedChanges={hasUnsavedChanges}
        suppressPrompt={isSaving}
        onLeave={handleLeave(
          detailsFormStore,
          databaseFormStore,
          fileShareFormStore
        )}
        ignoreSearchParamChanges={true}
        title={t(`${TRANS_BASE_UNSAVED}.title`)}
        message={t(`${TRANS_BASE_UNSAVED}.message`)}
        confirmButtonLabel={t(`${TRANS_BASE_UNSAVED}.discard`)}
        cancelButtonLabel={t('common.labels.cancel')}
      />
    </div>
  )
})
