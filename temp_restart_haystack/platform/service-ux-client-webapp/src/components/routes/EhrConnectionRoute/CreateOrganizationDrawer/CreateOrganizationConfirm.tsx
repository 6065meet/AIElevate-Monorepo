import { observer } from 'mobx-react-lite'
import { useStores } from '@/src/hooks/useStores'
import { OrganizationSummary } from '../OrganizationDrawer/OrganizationSummary/OrganizationSummary'
import { ConfirmDatabaseConnectionForm } from './ConfirmDatabaseConnectionForm'
import { ConfirmFileShareForm } from './ConfirmFileShareForm'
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
 * While a section is being edited:
 *  - A Cancel button appears in that section's header
 *  - An Update button (with connection test for DB/FileShare) replaces the
 *    primary footer button in CreateOrganizationDrawerLayout
 */
export const CreateOrganizationConfirm = observer(
  function CreateOrganizationConfirm() {
    const { ehrConnectionStore } = useStores()
    const context = useCreateOrganizationDrawerContext()
    const createStore = context?.createOrganizationStore
    const editingSection = createStore?.confirmEditingSection ?? null

    const onCancelEditSection = () =>
      void handleConfirmCancelEdit(ehrConnectionStore)()

    return (
      <div
        className="py-6"
        data-component-name="CreateOrganizationConfirm"
        data-file-path={createStore?.ui.debugFilePath(import.meta.url)}
      >
        <OrganizationSummary
          editingSections={editingSection ? [editingSection] : []}
          onEditSection={handleConfirmEditSection(ehrConnectionStore)}
          onCancelEditSection={onCancelEditSection}
          detailsForm={
            <ConfirmOrganizationDetailsForm
              isEditing={editingSection === 'details'}
            />
          }
          databaseForm={
            <ConfirmDatabaseConnectionForm
              isEditing={editingSection === 'database'}
            />
          }
          fileShareForm={
            createStore?.requiresFileShareStep ? (
              <ConfirmFileShareForm
                isEditing={editingSection === 'fileShare'}
              />
            ) : undefined
          }
        />
      </div>
    )
  }
)
