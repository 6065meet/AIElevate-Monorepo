import { useNavigate, useSearch } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useEffect, useRef } from 'react'
import { EditApiConnectionForm } from '@/src/components/routes/EhrConnectionRoute/OrganizationDrawer/forms/UpsertApiConnectionForm/EditApiConnectionForm'
import { handleCancelEdit as handleApiConnectionCancelEdit } from '@/src/components/routes/EhrConnectionRoute/OrganizationDrawer/forms/UpsertApiConnectionForm/UpsertApiConnectionForm.handlers'
import { EditDatabaseConnectionForm } from '@/src/components/routes/EhrConnectionRoute/OrganizationDrawer/forms/UpsertDatabaseConnectionForm/EditDatabaseConnectionForm'
import { handleCancelEdit as handleDatabaseCancelEdit } from '@/src/components/routes/EhrConnectionRoute/OrganizationDrawer/forms/UpsertDatabaseConnectionForm/UpsertDatabaseConnectionForm.handlers'
import { EditFileShareForm } from '@/src/components/routes/EhrConnectionRoute/OrganizationDrawer/forms/UpsertFileShareForm/EditFileShareForm'
import { handleCancelEdit as handleFileShareCancelEdit } from '@/src/components/routes/EhrConnectionRoute/OrganizationDrawer/forms/UpsertFileShareForm/UpsertFileShareForm.handlers'
import { EditOrganizationDetailsForm } from '@/src/components/routes/EhrConnectionRoute/OrganizationDrawer/forms/UpsertOrganizationDetailsForm/EditOrganizationDetailsForm'
import {
  handleCancelEdit as handleDetailsCancelEdit,
  handleNotifyMissingAdministrators
} from '@/src/components/routes/EhrConnectionRoute/OrganizationDrawer/forms/UpsertOrganizationDetailsForm/UpsertOrganizationDetailsForm.handlers'
import { useOrganizationDrawerContext } from '@/src/components/routes/EhrConnectionRoute/OrganizationDrawer/OrganizationDrawerContext'
import { OrganizationSummary } from '@/src/components/routes/EhrConnectionRoute/OrganizationDrawer/OrganizationSummary/OrganizationSummary'
import {
  handleEditSection,
  handleLeave
} from '@/src/components/routes/EhrConnectionRoute/OrganizationDrawer/OrganizationSummary/OrganizationSummary.handlers'
import type { EditableSection } from '@/src/components/routes/EhrConnectionRoute/OrganizationDrawer/OrganizationSummary.types'
import UnsavedChangesPrompt from '@/src/components/ui/unsavedChangesPrompt'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { focusOnFirstInvalidControl } from '@/src/utils/focusFieldValidation'
import {
  getAutoLatchKey,
  getEffectiveEditingSections,
  getSectionsToAutoLatch,
  getValidationScopeSelector,
  hasAutoExpandedSection,
  hasValidationErrors,
  type SectionState
} from './EditOrganizationRoute.utils'

const TRANS_BASE_UNSAVED =
  'routes.ehrConnection.2.editOrganization.unsavedChanges' as const

export const EditOrganizationRoute = observer(function EditOrganizationRoute() {
  const { t } = useTypedI18n()
  const search = useSearch({
    from: '/ehr-connection/2/organization/$organizationId/edit'
  })
  const navigate = useNavigate({
    from: '/ehr-connection/2/organization/$organizationId/edit'
  })
  const context = useOrganizationDrawerContext()
  const editStore = context?.editOrganizationStore

  const detailsFormStore = editStore?.detailsFormStore
  const databaseFormStore = editStore?.databaseFormStore
  const fileShareFormStore = editStore?.fileShareFormStore
  const apiConnectionFormStore = editStore?.apiFormStore
  const organizationRow = editStore?.organizationEntity
  const organizationErrorCode = organizationRow?.organizationEntity.errorCode
  const organizationId = organizationRow?.id
  const autoLatchedSectionKeysRef = useRef<Set<string>>(new Set())

  // Convert boolean flags to array for component
  const editingSections: EditableSection[] = []
  if (search.details) editingSections.push('details')
  if (search.database) editingSections.push('database')
  if (search.fileShare) editingSections.push('fileShare')
  if (search.apiConnection) editingSections.push('apiConnection')

  const hasDetailsValidationError = hasValidationErrors(detailsFormStore)
  const hasDatabaseValidationError = hasValidationErrors(databaseFormStore)
  const hasFileShareValidationError = hasValidationErrors(fileShareFormStore)
  const hasApiConnectionValidationError = hasValidationErrors(
    apiConnectionFormStore
  )

  const explicitlyEditingSections: SectionState = {
    details: editingSections.includes('details'),
    database: editingSections.includes('database'),
    apiConnection: editingSections.includes('apiConnection'),
    fileShare: editingSections.includes('fileShare')
  }
  const sectionsWithValidationErrors: SectionState = {
    details: hasDetailsValidationError,
    database: hasDatabaseValidationError,
    apiConnection: hasApiConnectionValidationError,
    fileShare: hasFileShareValidationError
  }

  // Auto-expand the details section both for live validation errors and for
  // backend-persisted organization errors (e.g. `missing_administrators`).
  // Without including the persisted-error signal, opening an org with no admins
  // assigned would leave the section collapsed and offer no way to fix it.
  const hasDetailsSectionError =
    hasDetailsValidationError ||
    (detailsFormStore?.showSectionErrorBanner ?? false)
  const hasDatabaseSectionError =
    hasDatabaseValidationError ||
    (databaseFormStore?.connectionTestError ?? false)
  const hasFileShareSectionError =
    hasFileShareValidationError ||
    (fileShareFormStore?.connectionTestError ?? false)
  const hasApiConnectionSectionError =
    hasApiConnectionValidationError ||
    (apiConnectionFormStore?.connectionTestError ?? false)
  const sectionsWithErrors: SectionState = {
    details: hasDetailsSectionError,
    database: hasDatabaseSectionError,
    apiConnection: hasApiConnectionSectionError,
    fileShare: hasFileShareSectionError
  }

  // Keep any section with validation errors expanded so issues are visible.
  // Persisted connection/org errors auto-enter edit mode once per drawer session;
  // after the user cancels that section, it returns to read-only with its Edit
  // action available instead of looking editable without a footer save action.
  const effectiveEditingSections = getEffectiveEditingSections(
    editingSections,
    sectionsWithErrors,
    sectionsWithValidationErrors,
    organizationId,
    autoLatchedSectionKeysRef.current
  )

  const hasAutoExpandedDetailsWithErrors = hasAutoExpandedSection(
    editingSections,
    'details',
    sectionsWithErrors
  )
  const hasAutoExpandedDatabaseWithErrors = hasAutoExpandedSection(
    editingSections,
    'database',
    sectionsWithErrors
  )
  const hasAutoExpandedFileShareWithErrors = hasAutoExpandedSection(
    editingSections,
    'fileShare',
    sectionsWithErrors
  )
  const hasAutoExpandedApiConnectionWithErrors = hasAutoExpandedSection(
    editingSections,
    'apiConnection',
    sectionsWithErrors
  )

  useEffect(() => {
    const scopeSelector =
      hasAutoExpandedDetailsWithErrors && hasDetailsValidationError
        ? getValidationScopeSelector(detailsFormStore)
        : hasAutoExpandedDatabaseWithErrors && hasDatabaseValidationError
          ? getValidationScopeSelector(databaseFormStore)
          : hasAutoExpandedFileShareWithErrors && hasFileShareValidationError
            ? getValidationScopeSelector(fileShareFormStore)
            : hasAutoExpandedApiConnectionWithErrors &&
                hasApiConnectionValidationError
              ? getValidationScopeSelector(apiConnectionFormStore)
              : undefined

    if (!scopeSelector) {
      return
    }

    focusOnFirstInvalidControl(scopeSelector)
  }, [
    hasAutoExpandedDetailsWithErrors,
    hasAutoExpandedDatabaseWithErrors,
    hasAutoExpandedFileShareWithErrors,
    hasAutoExpandedApiConnectionWithErrors,
    hasDetailsValidationError,
    hasDatabaseValidationError,
    hasFileShareValidationError,
    hasApiConnectionValidationError,
    detailsFormStore,
    databaseFormStore,
    fileShareFormStore,
    apiConnectionFormStore
  ])

  // Surface a destructive toast once per drawer session when an organization
  // is opened with the backend `missing_administrators` error code.
  const missingAdminsToastedOrgIdsRef = useRef<Set<string>>(new Set())
  useEffect(() => {
    if (!detailsFormStore || !organizationId) return
    if (organizationErrorCode !== 'missing_administrators') return
    if (missingAdminsToastedOrgIdsRef.current.has(organizationId)) return
    missingAdminsToastedOrgIdsRef.current.add(organizationId)
    handleNotifyMissingAdministrators(detailsFormStore)()
  }, [organizationId, organizationErrorCode, detailsFormStore])

  // Latch any auto-expanded section into URL state so the section keeps its
  // editing affordances (Save button, Cancel button) even after the user
  // resolves the underlying error. Without this, fixing the issue collapses
  // the section before the user can save.
  //
  // Persisted section errors are latched once per organization/section in this
  // drawer session so Cancel can collapse the section without immediately
  // reopening it. Live validation errors still relatch because Cancel is hidden
  // while they exist.
  useEffect(() => {
    if (!organizationId) return

    const sectionsToLatch = getSectionsToAutoLatch(
      organizationId,
      explicitlyEditingSections,
      sectionsWithErrors,
      sectionsWithValidationErrors,
      autoLatchedSectionKeysRef.current
    )

    if (sectionsToLatch.length === 0) return

    for (const section of sectionsToLatch) {
      autoLatchedSectionKeysRef.current.add(
        getAutoLatchKey(organizationId, section)
      )
    }

    void navigate({
      search: prev => ({
        ...prev,
        ...Object.fromEntries(sectionsToLatch.map(section => [section, true]))
      })
    })
  }, [
    organizationId,
    search.details,
    search.database,
    search.fileShare,
    search.apiConnection,
    hasDetailsSectionError,
    hasDatabaseSectionError,
    hasFileShareSectionError,
    hasApiConnectionSectionError,
    hasDetailsValidationError,
    hasDatabaseValidationError,
    hasFileShareValidationError,
    hasApiConnectionValidationError,
    navigate
  ])

  const isEditingDetails = effectiveEditingSections.includes('details')
  const isEditingDatabase = effectiveEditingSections.includes('database')
  const isEditingFileShare = effectiveEditingSections.includes('fileShare')
  const isEditingApiConnection =
    effectiveEditingSections.includes('apiConnection')

  const hasUnsavedChanges =
    (isEditingDetails && (detailsFormStore?.hasChanges ?? false)) ||
    (isEditingDatabase && (databaseFormStore?.hasChanges ?? false)) ||
    (isEditingFileShare && (fileShareFormStore?.hasChanges ?? false)) ||
    (isEditingApiConnection && (apiConnectionFormStore?.hasChanges ?? false))

  const isSaving = editStore?.isSaving ?? false

  return (
    <div className="py-6">
      <OrganizationSummary
        editingSections={effectiveEditingSections}
        canCancelEditSection={section => !sectionsWithValidationErrors[section]}
        onEditSection={section => {
          void handleEditSection(
            navigate,
            section,
            explicitlyEditingSections[section],
            explicitlyEditingSections,
            sectionsWithValidationErrors,
            detailsFormStore,
            databaseFormStore,
            fileShareFormStore,
            apiConnectionFormStore
          )()
        }}
        onCancelEditSection={section => {
          if (section === 'details' && detailsFormStore)
            void handleDetailsCancelEdit(detailsFormStore, navigate)()
          else if (section === 'database' && databaseFormStore)
            void handleDatabaseCancelEdit(databaseFormStore, navigate)()
          else if (section === 'fileShare' && fileShareFormStore)
            void handleFileShareCancelEdit(fileShareFormStore, navigate)()
          else if (section === 'apiConnection' && apiConnectionFormStore)
            void handleApiConnectionCancelEdit(
              apiConnectionFormStore,
              navigate
            )()
        }}
        detailsForm={
          <EditOrganizationDetailsForm readOnly={!isEditingDetails} />
        }
        databaseForm={
          editStore?.requiresApiConnectionStep ? undefined : (
            <EditDatabaseConnectionForm readOnly={!isEditingDatabase} />
          )
        }
        apiConnectionForm={
          editStore?.requiresApiConnectionStep ? (
            <EditApiConnectionForm readOnly={!isEditingApiConnection} />
          ) : undefined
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
          fileShareFormStore,
          apiConnectionFormStore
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
