import { observer } from 'mobx-react-lite'
import { Button } from '@/service-design-system'
import { StandardIcon } from '@/src/components/ui/StandardIcon'
import UnsavedChangesPrompt from '@/src/components/ui/unsavedChangesPrompt'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { Route as EditRoute } from '@/src/routes/ehr-connection/organization/$organizationId/edit/route'
import { useOrganizationDrawerContext } from './OrganizationDrawerContext'
import { handleEditSection, handleLeave } from './OrganizationSummary.handlers'
import { UpsertDatabaseConnectionForm } from './UpsertDatabaseConnectionForm'
import { UpsertOrganizationDetailsForm } from './UpsertOrganizationDetailsForm'

type EditableSection = 'details' | 'database'

interface OrganizationSummaryProps {
  editingSections: EditableSection[]
  /**
   * Override the default edit-section behaviour (toggling search params).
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
  const TRANS_BASE =
    'routes.ehrConnection.organization.organizationId.edit' as const

  // Get form stores from context
  const detailsFormStore = context?.editOrganizationStore?.detailsFormStore
  const databaseFormStore = context?.editOrganizationStore?.databaseFormStore

  const isEditingDetails = editingSections.includes('details')
  const isEditingDatabase = editingSections.includes('database')

  // Check if any editing form has unsaved changes
  const hasUnsavedChanges =
    (isEditingDetails && detailsFormStore?.hasChanges) ||
    (isEditingDatabase && databaseFormStore?.hasChanges)

  return (
    <>
      <div className="flex flex-col pb-4">
        {/* Organization Details Section */}
        <div>
          <div className="flex items-center justify-between pr-4">
            <span className="text-base font-semibold flex-1 [&[data-disabled]>svg]:hidden">
              {t(`${TRANS_BASE}.details.title`)}
            </span>
            {!isEditingDetails && (
              <Button
                variant="outline"
                size="sm"
                onPress={
                  onEditSection
                    ? () => onEditSection('details')
                    : handleEditSection(navigate, 'details', isEditingDetails)
                }
                iconBefore={<StandardIcon type="edit" />}
              >
                {t('common.labels.edit')}
              </Button>
            )}
          </div>
          <div>
            <UpsertOrganizationDetailsForm readOnly={!isEditingDetails} />
          </div>
        </div>

        <hr className="border-t border-border my-4" />

        {/* Database Connection Section */}
        <div>
          <div className="flex items-center justify-between pr-4">
            <span className="text-base font-semibold flex-1 [&[data-disabled]>svg]:hidden">
              {t(`${TRANS_BASE}.database.title`)}
            </span>
            {!isEditingDatabase && (
              <Button
                variant="outline"
                size="sm"
                onPress={
                  onEditSection
                    ? () => onEditSection('database')
                    : handleEditSection(navigate, 'database', isEditingDatabase)
                }
                iconBefore={<StandardIcon type="edit" />}
              >
                {t('common.labels.edit')}
              </Button>
            )}
          </div>
          <div>
            <UpsertDatabaseConnectionForm readOnly={!isEditingDatabase} />
          </div>
        </div>
      </div>

      {/* Unified Unsaved Changes Prompt - checks all editing forms */}
      {/* Only fires for non-search-param route changes (e.g., closing drawer) */}
      <UnsavedChangesPrompt
        hasUnsavedChanges={hasUnsavedChanges ?? false}
        onLeave={handleLeave(detailsFormStore, databaseFormStore)}
        ignoreSearchParamChanges={true}
        title={t('routes.ehrConnection.editOrganization.unsavedChanges.title')}
        message={t(
          'routes.ehrConnection.editOrganization.unsavedChanges.message'
        )}
        confirmButtonLabel={t(
          'routes.ehrConnection.editOrganization.unsavedChanges.discard'
        )}
        cancelButtonLabel={t('common.labels.cancel')}
      />
    </>
  )
})
