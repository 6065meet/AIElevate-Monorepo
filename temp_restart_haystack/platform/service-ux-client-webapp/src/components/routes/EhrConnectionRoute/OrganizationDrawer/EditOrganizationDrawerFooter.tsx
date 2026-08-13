import { useNavigate, useSearch } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { EhrConnectionRouteSelectors } from '@/library-common-resources/testing/selectors/pages/EhrConnectionRoute'
import { formatTestIdKey } from '@/library-common-resources/testing/utils/formatTestIdKey'
import { Button } from '@/service-design-system'
import { handleTestAndSave as handleDatabaseTestAndSave } from '@/src/components/routes/EhrConnectionRoute/OrganizationDrawer/forms/UpsertDatabaseConnectionForm/UpsertDatabaseConnectionForm.handlers'
import { handleTestAndSave as handleFileShareTestAndSave } from '@/src/components/routes/EhrConnectionRoute/OrganizationDrawer/forms/UpsertFileShareForm/UpsertFileShareForm.handlers'
import { handleSave as handleDetailsSave } from '@/src/components/routes/EhrConnectionRoute/OrganizationDrawer/forms/UpsertOrganizationDetailsForm/UpsertOrganizationDetailsForm.handlers'
import { useOrganizationDrawerContext } from '@/src/components/routes/EhrConnectionRoute/OrganizationDrawer/OrganizationDrawerContext'
import { StandardIcon } from '@/src/components/ui/StandardIcon'
import { ROUTES } from '@/src/config/routeConstants'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

/**
 * Drawer footer rendered only when a section is being edited.
 * Shows the submit action (Save Changes / Test & Save) for the active section.
 * Rendered inside OrganizationDrawerLayout so it has access to drawer context.
 */
export const EditOrganizationDrawerFooter = observer(
  function EditOrganizationDrawerFooter() {
    const { t } = useTypedI18n()
    const search = useSearch({ from: ROUTES.EHR_CONNECTION_EDIT })
    const navigate = useNavigate({ from: ROUTES.EHR_CONNECTION_EDIT })
    const context = useOrganizationDrawerContext()
    const editStore = context?.editOrganizationStore

    if (search.details) {
      const formStore = editStore?.detailsFormStore
      if (!formStore) return null
      const isSaving = formStore.saver.isLoading
      return (
        <div className="flex justify-end">
          <Button
            onPress={handleDetailsSave(formStore, navigate)}
            isDisabled={formStore.isFormLoading || isSaving}
            iconBefore={<StandardIcon type="save" />}
            testIdKey={formatTestIdKey(
              EhrConnectionRouteSelectors.editOrganizationModal
                .organizationSummary.saveButtonKeyFormat,
              { section: 'details' }
            )}
          >
            {isSaving
              ? t('common.labels.saving')
              : t('common.labels.saveChanges')}
          </Button>
        </div>
      )
    }

    if (search.database) {
      const formStore = editStore?.databaseFormStore
      if (!formStore) return null
      const isSaving = formStore.saver.isLoading
      const isTesting = formStore.tester.isLoading
      const isFormDisabled = formStore.isFormLoading || isSaving || isTesting
      return (
        <div className="flex justify-end">
          <Button
            onPress={handleDatabaseTestAndSave(formStore, navigate)}
            isDisabled={isFormDisabled}
            iconBefore={<StandardIcon type="save" />}
            testIdKey={formatTestIdKey(
              EhrConnectionRouteSelectors.editOrganizationModal
                .organizationSummary.saveButtonKeyFormat,
              { section: 'database' }
            )}
          >
            {isTesting
              ? t('common.labels.testing')
              : isSaving
                ? t('common.labels.saving')
                : formStore.connectionTestError
                  ? t('common.labels.tryAgain')
                  : t('common.labels.testAndSave')}
          </Button>
        </div>
      )
    }

    if (search.fileShare) {
      const formStore = editStore?.fileShareFormStore
      if (!formStore) return null
      const isSaving = formStore.saver.isLoading
      const isTesting = formStore.tester.isLoading
      const isFormDisabled = formStore.isFormLoading || isSaving || isTesting
      return (
        <div className="flex justify-end">
          <Button
            onPress={handleFileShareTestAndSave(formStore, navigate)}
            isDisabled={isFormDisabled}
            iconBefore={<StandardIcon type="save" />}
            testIdKey={formatTestIdKey(
              EhrConnectionRouteSelectors.editOrganizationModal
                .organizationSummary.saveButtonKeyFormat,
              { section: 'fileShare' }
            )}
          >
            {isTesting
              ? t('common.labels.testing')
              : isSaving
                ? t('common.labels.saving')
                : formStore.connectionTestError
                  ? t('common.labels.tryAgain')
                  : t('common.labels.testAndSave')}
          </Button>
        </div>
      )
    }

    return null
  }
)
