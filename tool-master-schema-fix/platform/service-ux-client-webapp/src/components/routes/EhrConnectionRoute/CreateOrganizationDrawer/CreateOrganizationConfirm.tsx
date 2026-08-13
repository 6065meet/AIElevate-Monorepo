import { observer } from 'mobx-react-lite'
import { useEffect } from 'react'
import { useStores } from '@/src/hooks/useStores'
import { OrganizationSummary } from '../OrganizationDrawer/OrganizationSummary/OrganizationSummary'
import { ConfirmAthenaApiConnectionForm } from './ConfirmAthenaApiConnectionForm'
import { ConfirmFileShareForm } from './ConfirmFileShareForm'
import { ConfirmNextGenConnectionForm } from './ConfirmNextGenConnectionForm'
import { ConfirmOrganizationDetailsForm } from './ConfirmOrganizationDetailsForm'
import {
  handleConfirmCancelEdit,
  handleConfirmEditSection
} from './CreateOrganizationConfirm.handlers'
import { useCreateOrganizationDrawerContext } from './CreateOrganizationDrawerLayout'

/**
 * Summary/confirmation view (step 3).
 *
 * Each section can be edited inline — clicking Edit opens the form in-place
 * without navigating away from the confirm step. The active editing section is
 * tracked in CreateOrganizationStore.$confirmEditingSection.
 *
 * The connection section rendered depends on the selected vendor:
 *   - Athena (api vendors): ConfirmAthenaApiConnectionForm in the apiConnection section
 *   - NextGen (sql vendors): ConfirmNextGenConnectionForm in the database section
 *
 * While a section is being edited:
 *  - A Cancel button appears in that section's header
 *  - An Update button (with connection test for connection sections) replaces the
 *    primary footer button in CreateOrganizationDrawerLayout
 */
export const CreateOrganizationConfirm = observer(
  function CreateOrganizationConfirm() {
    const { ehrConnectionStore } = useStores()
    const context = useCreateOrganizationDrawerContext()
    const createStore = context?.createOrganizationStore

    // The section the user explicitly opened for editing (drives Cancel button visibility).
    const editingSection = createStore?.confirmEditingSection ?? null
    // The section that should be in active-edit mode — either the explicitly-opened
    // section or the first section with validation errors (auto-derived). Keys off
    // this for form display and Update footer controls.
    const effectiveEditingSection =
      createStore?.effectiveConfirmEditingSection ?? null

    // When effectiveConfirmEditingSection auto-derives to a section (validation errors
    // present, no explicit edit), call setConfirmEditingSection so a snapshot is
    // captured. This makes confirmHasUnsavedChanges accurate and cancelConfirmEdit
    // able to restore the pre-edit state if the user switches to another section.
    useEffect(() => {
      if (effectiveEditingSection && !editingSection && createStore) {
        createStore.setConfirmEditingSection(effectiveEditingSection)
      }
    }, [effectiveEditingSection, editingSection, createStore])

    const effectiveEditingSections = effectiveEditingSection
      ? [effectiveEditingSection]
      : []

    // Cancel is only surfaced when the user explicitly opened a section (not for
    // auto-expanded validation-error sections — pressing Cancel there would restore
    // the snapshot to the same invalid state, giving no actionable outcome).
    const onCancelEditSection = editingSection
      ? () => void handleConfirmCancelEdit(ehrConnectionStore)()
      : undefined

    return (
      <div
        className="py-6"
        data-component-name="CreateOrganizationConfirm"
        data-file-path={createStore?.ui.debugFilePath(import.meta.url)}
      >
        <OrganizationSummary
          editingSections={effectiveEditingSections}
          onEditSection={handleConfirmEditSection(ehrConnectionStore)}
          onCancelEditSection={onCancelEditSection}
          detailsForm={
            <ConfirmOrganizationDetailsForm
              isEditing={effectiveEditingSection === 'details'}
            />
          }
          databaseForm={
            !createStore?.requiresApiConnectionStep ? (
              <ConfirmNextGenConnectionForm
                isEditing={effectiveEditingSection === 'database'}
              />
            ) : undefined
          }
          apiConnectionForm={
            createStore?.requiresApiConnectionStep ? (
              <ConfirmAthenaApiConnectionForm
                isEditing={effectiveEditingSection === 'apiConnection'}
              />
            ) : undefined
          }
          fileShareForm={
            createStore?.requiresFileShareStep ? (
              <ConfirmFileShareForm
                isEditing={effectiveEditingSection === 'fileShare'}
              />
            ) : undefined
          }
        />
      </div>
    )
  }
)
