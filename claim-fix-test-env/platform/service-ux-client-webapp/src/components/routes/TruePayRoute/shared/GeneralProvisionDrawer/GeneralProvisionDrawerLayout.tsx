import { Plus, Save, X } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useEffect, useId } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { Button, Heading, Paragraph } from '@/service-design-system'
import { Loader } from '@/src/components/ui/Loader'
import UnsavedChangesPrompt from '@/src/components/ui/unsavedChangesPrompt'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { GeneralProvisionDrawerActionsMenu } from './GeneralProvisionDrawerActionsMenu'
import {
  handleCancel,
  handleProvisionDrawerOnLoad,
  handleProvisionDrawerOnUnload,
  handleProvisionSave
} from './GeneralProvisionDrawerLayout.handlers'
import { TRANSLATION_KEYS } from './GeneralProvisionDrawerLayout.utils'
import { GeneralProvisionFormFields } from './GeneralProvisionFormFields'
import { GeneralProvisionLoadingState } from './GeneralProvisionLoadingState'

const GeneralProvisionDrawerSelectors =
  TestSelectors.webapp.GeneralProvisionDrawerSelectors

interface GeneralProvisionDrawerLayoutProps {
  contractId: string
  provisionId?: string // Optional: if provided, we're in edit mode
}

export const GeneralProvisionDrawerLayout = observer(
  ({ contractId, provisionId }: GeneralProvisionDrawerLayoutProps) => {
    const { t } = useTypedI18n()

    const { contractsStore } = useStores()
    const contractProvisionsStore =
      contractsStore.getProvisionsStore(contractId)
    const contractDetailsStore = contractsStore.getDetailsStore(contractId)

    const formId = useId()
    const isEditMode = !!provisionId
    const payerId = contractDetailsStore.contractDetails?.payerId

    useEffect(() => {
      if (provisionId && payerId) {
        handleProvisionDrawerOnLoad(
          contractsStore,
          contractId,
          provisionId,
          payerId
        )()
      } else if (payerId) {
        // Create mode - initialize a new form
        contractProvisionsStore.initializeDrawerForm(payerId)
      }

      return handleProvisionDrawerOnUnload(contractsStore, contractId)
    }, [
      provisionId,
      payerId,
      contractsStore,
      contractId,
      contractProvisionsStore
    ])

    if (!payerId) {
      return null
    }

    return (
      <Loader
        stores={contractProvisionsStore.provisionLoader}
        loadingComponent={<GeneralProvisionLoadingState />}
      >
        <div
          id={formId}
          className="flex flex-col h-full -mx-6 -mt-6 mb-0 overflow-hidden"
          data-testid={GeneralProvisionDrawerSelectors.container}
        >
          {/* Header */}
          <div
            className="pb-4 px-6 pt-6 flex-shrink-0"
            data-testid={GeneralProvisionDrawerSelectors.header}
          >
            <div className="flex items-start justify-between mb-2">
              <div className="flex flex-col gap-2 flex-1">
                <Heading
                  level={2}
                  variant="h5"
                  testIdKey={GeneralProvisionDrawerSelectors.titleKey}
                >
                  {t(
                    isEditMode
                      ? 'routes.truePay.contractDetails.contractId.provisions.drawer.editMode.title'
                      : 'routes.truePay.contractDetails.contractId.provisions.drawer.createMode.title'
                  )}
                </Heading>
                <Paragraph
                  testIdKey={GeneralProvisionDrawerSelectors.descriptionKey}
                >
                  {t(
                    isEditMode
                      ? 'routes.truePay.contractDetails.contractId.provisions.drawer.editMode.description'
                      : 'routes.truePay.contractDetails.contractId.provisions.drawer.createMode.description'
                  )}
                </Paragraph>
              </div>

              <div className="flex items-center gap-1 flex-shrink-0">
                {isEditMode && contractProvisionsStore.drawerStore.data && (
                  <GeneralProvisionDrawerActionsMenu
                    provision={contractProvisionsStore.drawerStore.data}
                    provisionsStore={contractProvisionsStore}
                    drawerStore={contractProvisionsStore.drawerStore}
                    isEditMode={isEditMode}
                  />
                )}
                <Button
                  variant="ghost"
                  size="icon"
                  iconAfter={<X className="h-4 w-4" />}
                  onPress={handleCancel(contractProvisionsStore)}
                  aria-label={t('common.labels.close')}
                  testIdKey={GeneralProvisionDrawerSelectors.closeButtonKey}
                />
              </div>
            </div>
          </div>

          {/* Divider */}
          <hr
            className="border-t border-border flex-shrink-0"
            data-testid={GeneralProvisionDrawerSelectors.divider}
          />

          {/* Content */}
          <div
            className="flex-1 overflow-y-auto px-6 py-6"
            data-testid={GeneralProvisionDrawerSelectors.content}
          >
            <GeneralProvisionFormFields
              provisionsStore={contractProvisionsStore}
            />
          </div>

          {/* Footer Actions */}
          <div
            className="border-t border-border px-6 py-4 flex-shrink-0"
            data-testid={GeneralProvisionDrawerSelectors.footer}
          >
            <div className="flex justify-end gap-3">
              <Button
                testIdKey={GeneralProvisionDrawerSelectors.cancelButtonKey}
                variant="outline"
                onClick={handleCancel(contractProvisionsStore)}
              >
                {t(
                  'routes.truePay.contractDetails.contractId.provisions.drawer.actions.cancel'
                )}
              </Button>
              <Button
                testIdKey={GeneralProvisionDrawerSelectors.saveButtonKey}
                variant="default"
                subVariant="primary"
                iconBefore={
                  isEditMode ? <Save size={16} /> : <Plus size={16} />
                }
                onClick={handleProvisionSave(
                  contractProvisionsStore,
                  isEditMode,
                  formId
                )}
                isDisabled={contractProvisionsStore.drawerIsSaveButtonDisabled}
              >
                {t(
                  isEditMode
                    ? 'routes.truePay.contractDetails.contractId.provisions.drawer.editMode.saveButton'
                    : 'routes.truePay.contractDetails.contractId.provisions.drawer.createMode.saveButton'
                )}
              </Button>
            </div>
          </div>
        </div>

        <UnsavedChangesPrompt
          hasUnsavedChanges={contractProvisionsStore.drawerHasUnsavedChanges}
          shouldBlock={() => contractProvisionsStore.drawerHasUnsavedChanges}
          onLeave={() => contractProvisionsStore.resetDrawerForm()}
          title={t(TRANSLATION_KEYS.UNSAVED_CHANGES_TITLE)}
          message={t(TRANSLATION_KEYS.UNSAVED_CHANGES_MESSAGE)}
          confirmButtonLabel={t(TRANSLATION_KEYS.UNSAVED_CHANGES_DISCARD)}
          cancelButtonLabel={t(TRANSLATION_KEYS.CANCEL)}
        />
      </Loader>
    )
  }
)
