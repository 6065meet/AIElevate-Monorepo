import { action } from 'mobx'
import type { EhrConnectionStore } from '@/src/stores/EhrConnectionStore'
import type { CreateOrganizationStore } from '@/src/stores/EhrConnectionStore/CreateOrganizationStore'
import {
  confirmDiscardApiConnectionEdit,
  confirmDiscardDatabaseConnectionEdit,
  confirmDiscardFileShareConnectionEdit,
  confirmDiscardOrganizationDetailsEdit
} from '../OrganizationDrawer/OrganizationEditPrompt.helpers'
import type { EditableSection } from '../OrganizationDrawer/OrganizationSummary.types'

/**
 * Show the appropriate discard confirmation dialog for the given section.
 */
export const confirmDiscardForSection = async (
  createStore: CreateOrganizationStore,
  section: EditableSection
): Promise<boolean> => {
  if (section === 'details') {
    return confirmDiscardOrganizationDetailsEdit(createStore.detailsFormStore)
  }
  if (section === 'apiConnection') {
    return confirmDiscardApiConnectionEdit(createStore.apiFormStore)
  }
  if (section === 'database') {
    return confirmDiscardDatabaseConnectionEdit(createStore.databaseFormStore)
  }
  return confirmDiscardFileShareConnectionEdit(createStore.fileShareFormStore)
}

/**
 * Handle a request to start inline-editing a section on the confirm step.
 *
 * If another section is already being edited and has unsaved changes, prompts
 * the user to discard before switching. If confirmed, resets the previous
 * section and opens the requested one.
 *
 * For connection sections (database/apiConnection/fileShare), the connection
 * test state is reset when entering edit mode so the form opens in editable state.
 */
export const handleConfirmEditSection = (store: EhrConnectionStore) =>
  action(async (section: EditableSection) => {
    const createStore = store.createOrganizationStore

    // If another section is being edited with unsaved changes, prompt to discard
    if (
      createStore.confirmEditingSection &&
      createStore.confirmHasUnsavedChanges
    ) {
      const confirmed = await confirmDiscardForSection(
        createStore,
        createStore.confirmEditingSection
      )
      if (!confirmed) return
      createStore.cancelConfirmEdit()
    }

    // Reset connection test state so the form opens ready for editing
    if (section === 'apiConnection') {
      createStore.apiFormStore.resetConnectionTest()
    } else if (section === 'database') {
      createStore.databaseFormStore.resetConnectionTest()
    } else if (section === 'fileShare') {
      createStore.fileShareFormStore.resetConnectionTest()
    }

    createStore.setConfirmEditingSection(section)
  })

/**
 * Handle a request to cancel inline-editing on the confirm step.
 *
 * If the current section has unsaved changes, prompts the user to discard.
 * If confirmed (or no changes), resets the form and exits edit mode.
 */
export const handleConfirmCancelEdit = (store: EhrConnectionStore) =>
  action(async () => {
    const createStore = store.createOrganizationStore

    if (
      createStore.confirmEditingSection &&
      createStore.confirmHasUnsavedChanges
    ) {
      const confirmed = await confirmDiscardForSection(
        createStore,
        createStore.confirmEditingSection
      )
      if (!confirmed) return
    }

    createStore.cancelConfirmEdit()
  })

/**
 * Handle the "Update" button press on the confirm step while a section is
 * being inline-edited.
 *
 * For the details section: validates the form and exits edit mode.
 * For connection sections: validates, runs a connection test, and exits edit
 * mode only when the test succeeds. On test failure the error alert remains
 * visible and edit mode stays active.
 */
export const handleConfirmUpdate = (store: EhrConnectionStore) =>
  action(async () => {
    const createStore = store.createOrganizationStore
    // Use effectiveConfirmEditingSection so auto-expanded sections (validation errors
    // with no explicit user edit) are handled identically to explicitly-opened ones.
    const section = createStore.effectiveConfirmEditingSection

    if (!section) return

    if (section === 'details') {
      const valid = createStore.detailsFormStore.validateAll()
      if (!valid) return

      const isNameUnique = createStore.detailsFormStore.validateNameUnique()
      if (!isNameUnique) return

      createStore.setConfirmEditingSection(null)
      return
    }

    const formStore =
      section === 'apiConnection'
        ? createStore.apiFormStore
        : section === 'database'
          ? createStore.databaseFormStore
          : createStore.fileShareFormStore

    const valid = formStore.validateAll()
    if (!valid) return

    const success = await formStore.testConnection()
    if (!success) return // Keep edit mode active; error alert remains visible

    createStore.setConfirmEditingSection(null)
  })
