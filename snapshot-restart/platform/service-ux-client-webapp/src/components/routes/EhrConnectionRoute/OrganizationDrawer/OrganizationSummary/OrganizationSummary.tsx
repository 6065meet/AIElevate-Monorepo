import { observer } from 'mobx-react-lite'
import { useEffect, useRef } from 'react'
import UnsavedChangesPrompt from '@/src/components/ui/unsavedChangesPrompt'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { Route as EditRoute } from '@/src/routes/ehr-connection/organization/$organizationId/edit/route'
import { UpsertDatabaseConnectionForm } from '../forms/UpsertDatabaseConnectionForm/UpsertDatabaseConnectionForm'
import { UpsertFileShareForm } from '../forms/UpsertFileShareForm/UpsertFileShareForm'
import { UpsertOrganizationDetailsForm } from '../forms/UpsertOrganizationDetailsForm/UpsertOrganizationDetailsForm'
import { useOrganizationDrawerContext } from '../OrganizationDrawerContext'
import type { EditableSection } from '../OrganizationSummary.types'
import { handleEditSection, handleLeave } from './OrganizationSummary.handlers'
import { OrganizationSummarySection } from './OrganizationSummarySection'

interface OrganizationSummaryProps {
  editingSections: EditableSection[]
  /**
   * Override the default edit-section behavior (toggling search params).
   * When provided, the Edit button calls this instead so callers like the
   * create wizard can navigate back to the relevant step.
   */
  onEditSection?: (section: EditableSection) => void
}

/**
 * Summary view component for organization details
 * Renders sections with Edit buttons - sections in editingSections array become editable
 * Supports editing multiple sections simultaneously via search params
 */
export const OrganizationSummary = observer(function OrganizationSummary({
  editingSections,
  onEditSection
}: OrganizationSummaryProps) {
  const { t } = useTypedI18n()
  const navigate = EditRoute.useNavigate()
  const context = useOrganizationDrawerContext()
  const editStore = context?.editOrganizationStore
  const TRANS_BASE =
    'routes.ehrConnection.organization.organizationId.edit' as const
  const TRANS_BASE_UNSAVED =
    'routes.ehrConnection.editOrganization.unsavedChanges' as const

  // Get form stores from context
  const detailsFormStore = editStore?.detailsFormStore
  const databaseFormStore = editStore?.databaseFormStore
  const fileShareFormStore = editStore?.fileShareFormStore

  const isEditingDetails = editingSections.includes('details')
  const isEditingDatabase = editingSections.includes('database')
  const isEditingFileShare = editingSections.includes('fileShare')
  const isSaving = editStore?.isSaving ?? false

  // Refs for each section – used to scroll the drawer content when editing begins
  const detailsSectionRef = useRef<HTMLDivElement>(null)
  const databaseSectionRef = useRef<HTMLDivElement>(null)
  const fileShareSectionRef = useRef<HTMLDivElement>(null)

  // Scroll the section into view (top-aligned) so as much of the form is
  // visible as possible as soon as the user hits Edit.
  useEffect(() => {
    if (isEditingDetails) {
      detailsSectionRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
      })
    }
  }, [isEditingDetails])

  useEffect(() => {
    if (isEditingDatabase) {
      databaseSectionRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
      })
    }
  }, [isEditingDatabase])

  useEffect(() => {
    if (isEditingFileShare) {
      fileShareSectionRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
      })
    }
  }, [isEditingFileShare])

  // Check if any editing form has unsaved changes
  const hasUnsavedChanges =
    (isEditingDetails && (detailsFormStore?.hasChanges ?? false)) ||
    (isEditingDatabase && (databaseFormStore?.hasChanges ?? false)) ||
    (isEditingFileShare && (fileShareFormStore?.hasChanges ?? false))

  return (
    <>
      <div className="flex flex-col pb-4 gap-8">
        {/* Organization Details Section */}
        <div ref={detailsSectionRef}>
          <OrganizationSummarySection
            title={t(`${TRANS_BASE}.details.title`)}
            section="details"
            isEditing={isEditingDetails}
            onPress={
              onEditSection
                ? () => onEditSection('details')
                : handleEditSection(
                    navigate,
                    'details',
                    isEditingDetails,
                    detailsFormStore,
                    databaseFormStore,
                    fileShareFormStore
                  )
            }
          >
            <UpsertOrganizationDetailsForm readOnly={!isEditingDetails} />
          </OrganizationSummarySection>
        </div>

        {/* Database Connection Section */}
        <div ref={databaseSectionRef}>
          <OrganizationSummarySection
            title={t(`${TRANS_BASE}.database.title`)}
            section="database"
            isEditing={isEditingDatabase}
            onPress={
              onEditSection
                ? () => onEditSection('database')
                : handleEditSection(
                    navigate,
                    'database',
                    isEditingDatabase,
                    detailsFormStore,
                    databaseFormStore,
                    fileShareFormStore
                  )
            }
          >
            <UpsertDatabaseConnectionForm readOnly={!isEditingDatabase} />
          </OrganizationSummarySection>
        </div>

        {/* File Share Connection Section (only for vendors requiring file share) */}
        {editStore?.requiresFileShareStep && (
          <div ref={fileShareSectionRef}>
            <OrganizationSummarySection
              title={t(`${TRANS_BASE}.fileShare.title`)}
              section="fileShare"
              isEditing={isEditingFileShare}
              onPress={
                onEditSection
                  ? () => onEditSection('fileShare')
                  : handleEditSection(
                      navigate,
                      'fileShare',
                      isEditingFileShare,
                      detailsFormStore,
                      databaseFormStore,
                      fileShareFormStore
                    )
              }
            >
              <UpsertFileShareForm readOnly={!isEditingFileShare} />
            </OrganizationSummarySection>
          </div>
        )}
      </div>

      {/* Unified Unsaved Changes Prompt - checks all editing forms */}
      {/* Only fires for non-search-param route changes (e.g., closing drawer) */}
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
    </>
  )
})
