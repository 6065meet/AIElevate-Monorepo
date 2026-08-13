import { useNavigate, useSearch } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { EhrConnectionRouteSelectors } from '@/library-common-resources/testing/selectors/pages/EhrConnectionRoute'
import { Button } from '@/service-design-system'
import { useOrganizationDrawerContext } from '@/src/components/routes/EhrConnectionRoute/OrganizationDrawer/OrganizationDrawerContext'
import { StandardIcon } from '@/src/components/ui/StandardIcon'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import {
  CONNECTION_SECTIONS,
  getSectionsToSave,
  handleSaveOpenSections
} from './EditOrganizationDrawerFooter.handlers'
import type { EditableSection } from './OrganizationSummary.types'

/**
 * Drawer footer rendered only when one or more sections are being edited.
 * Shows a single consolidated submit action (Save Changes / Test & Save)
 * that tests and saves every section the user is working on together, then
 * shows one result toast - rather than one button per section, since NextGen
 * orgs can have both their database and file share connections errored
 * (and therefore open for editing) at the same time.
 * Rendered inside OrganizationDrawerLayout so it has access to drawer context.
 */
export const EditOrganizationDrawerFooter = observer(
  function EditOrganizationDrawerFooter() {
    const { t } = useTypedI18n()
    const search = useSearch({
      from: '/ehr-connection/2/organization/$organizationId/edit'
    })
    const navigate = useNavigate({
      from: '/ehr-connection/2/organization/$organizationId/edit'
    })
    const context = useOrganizationDrawerContext()
    const editStore = context?.editOrganizationStore

    const openSections: EditableSection[] = []
    if (search.details) openSections.push('details')
    if (search.database) openSections.push('database')
    if (search.apiConnection) openSections.push('apiConnection')
    if (search.fileShare) openSections.push('fileShare')

    if (openSections.length === 0 || !editStore) {
      return null
    }

    // Auto-expanded sections the user has not touched are excluded, so the
    // button's label and busy state describe only what pressing it will do.
    const sectionsToSave = getSectionsToSave(editStore, openSections)

    const connectionFormStoresBySection = {
      database: editStore.databaseFormStore,
      apiConnection: editStore.apiFormStore,
      fileShare: editStore.fileShareFormStore
    }
    const connectionFormStores = CONNECTION_SECTIONS.filter(section =>
      sectionsToSave.includes(section)
    ).map(section => connectionFormStoresBySection[section])

    const detailsFormStore = sectionsToSave.includes('details')
      ? editStore.detailsFormStore
      : undefined

    const isTesting = connectionFormStores.some(
      formStore => formStore.tester.isLoading
    )
    const isSaving =
      connectionFormStores.some(formStore => formStore.saver.isLoading) ||
      (detailsFormStore?.saver.isLoading ?? false)
    const isFormLoading =
      connectionFormStores.some(formStore => formStore.isFormLoading) ||
      (detailsFormStore?.isFormLoading ?? false)
    const hasFailedSessionTest = connectionFormStores.some(
      formStore => formStore.hasFailedSessionTest
    )
    const isDisabled = isFormLoading || isSaving || isTesting

    const label = isTesting
      ? t('common.labels.testing')
      : isSaving
        ? t('common.labels.saving')
        : connectionFormStores.length > 0
          ? hasFailedSessionTest
            ? t('common.labels.tryAgain')
            : t('common.labels.testAndSave')
          : t('common.labels.saveChanges')

    return (
      <div className="flex justify-end">
        <Button
          onPress={handleSaveOpenSections(editStore, sectionsToSave, navigate)}
          isDisabled={isDisabled}
          iconBefore={<StandardIcon type="save" />}
          testIdKey={
            EhrConnectionRouteSelectors.editOrganizationModal
              .organizationSummary.saveButtonKey
          }
        >
          {label}
        </Button>
      </div>
    )
  }
)
