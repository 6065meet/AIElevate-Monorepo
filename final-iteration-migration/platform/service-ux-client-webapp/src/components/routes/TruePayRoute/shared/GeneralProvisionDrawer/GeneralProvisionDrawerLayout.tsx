import { Plus, Save, X } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useEffect, useId, useState } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { Button, Heading, Paragraph } from '@/service-design-system'
import { Loader } from '@/src/components/ui/Loader'
import UnsavedChangesPrompt from '@/src/components/ui/unsavedChangesPrompt'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { useContractProvisionsDrawer } from '@/src/routes/true-pay/contract-details/$contractId/contract-provisions/route.lazy'
import { GeneralProvisionDrawerActionsMenu } from './GeneralProvisionDrawerActionsMenu'
import {
  handleCancel,
  handleSave
} from './GeneralProvisionDrawerLayout.handlers'
import { useProvisionEntity } from './GeneralProvisionDrawerLayout.hooks'
import { TRANSLATION_KEYS } from './GeneralProvisionDrawerLayout.utils'
import { GeneralProvisionFormFields } from './GeneralProvisionFormFields'
import { GeneralProvisionLoadingState } from './GeneralProvisionLoadingState'

const GeneralProvisionDrawerSelectors =
  TestSelectors.webapp.GeneralProvisionDrawerSelectors

interface GeneralProvisionDrawerLayoutProps {
  contractId: string
  provisionId?: string // Optional: if provided, we're in edit mode
  onClose: () => void
}

export const GeneralProvisionDrawerLayout = observer(
  function GeneralProvisionDrawerLayout({
    contractId,
    provisionId,
    onClose
  }: GeneralProvisionDrawerLayoutProps) {
    const { t } = useTypedI18n()
    const { contractsStore, rootStore } = useStores()
    const formId = useId()
    const drawerStore = useContractProvisionsDrawer()

    // Get the contract provisions store and details
    const provisionsStore = contractsStore.getProvisionsStore(contractId)
    const contractDetailsStore = contractsStore.getDetailsStore(contractId)
    const payerId = contractDetailsStore.contractDetails?.payer_id ?? ''

    // Custom hooks for managing state
    const { provisionEntity, provisionLoader, isEditMode, isMountedRef } =
      useProvisionEntity(contractId, provisionId, payerId, onClose)

    const [isSaving, setIsSaving] = useState(false)

    // Cleanup on unmount: reset entity and clear drawer data to prevent race conditions
    useEffect(() => {
      return () => {
        // Reset the entity to clear any unsaved changes flag
        provisionEntity.reset()
        // Clear drawer data to prevent stale data on next open
        drawerStore.setData(null)
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    // Handlers
    const onSave = async () => {
      await handleSave(
        provisionEntity,
        provisionsStore,
        rootStore,
        isEditMode,
        payerId,
        formId,
        isMountedRef,
        setIsSaving,
        onClose
      )
    }

    const onCancel = async () => {
      await handleCancel(provisionEntity, provisionsStore, onClose)
    }

    return (
      <Loader
        stores={provisionLoader}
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
                {isEditMode && drawerStore.data && (
                  <GeneralProvisionDrawerActionsMenu
                    provision={drawerStore.data}
                    provisionsStore={provisionsStore}
                    drawerStore={drawerStore}
                    isEditMode={isEditMode}
                  />
                )}
                <Button
                  variant="ghost"
                  size="icon"
                  iconAfter={<X className="h-4 w-4" />}
                  onPress={onCancel}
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
              provisionEntity={provisionEntity}
              planTypeOptions={provisionsStore.planTypeOptions}
              isSaving={isSaving}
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
                onClick={onCancel}
                isDisabled={isSaving}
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
                onClick={onSave}
                isDisabled={isSaving}
              >
                {isSaving
                  ? t('common.labels.saving')
                  : t(
                      isEditMode
                        ? 'routes.truePay.contractDetails.contractId.provisions.drawer.editMode.saveButton'
                        : 'routes.truePay.contractDetails.contractId.provisions.drawer.createMode.saveButton'
                    )}
              </Button>
            </div>
          </div>
        </div>

        {/* Unsaved Changes Prompt for browser navigation/refresh */}
        <UnsavedChangesPrompt
          hasUnsavedChanges={provisionEntity.hasUnsavedChanges}
          shouldBlock={() => provisionEntity.hasUnsavedChanges}
          onLeave={() => provisionEntity.handleLeave()}
          title={t(TRANSLATION_KEYS.UNSAVED_CHANGES_TITLE)}
          message={t(TRANSLATION_KEYS.UNSAVED_CHANGES_MESSAGE)}
          confirmButtonLabel={t(TRANSLATION_KEYS.UNSAVED_CHANGES_DISCARD)}
          cancelButtonLabel={t(TRANSLATION_KEYS.CANCEL)}
        />
      </Loader>
    )
  }
)
