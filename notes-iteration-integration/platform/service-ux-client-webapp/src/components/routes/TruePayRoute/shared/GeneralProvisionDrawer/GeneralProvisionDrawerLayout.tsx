import { Plus } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import {
  BasicSelect,
  Button,
  Heading,
  ListBoxItem,
  Paragraph,
  TextField
} from '@/service-design-system'
import UnsavedChangesPrompt from '@/src/components/ui/unsavedChangesPrompt'
import { NewContractProvisionEntity } from '@/src/entities/NewContractProvisionEntity'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { focusOnFirstInvalidControl } from '@/src/utils/focusFieldValidation'
import { handleCancel } from './GeneralProvisionDrawerLayout.handlers'
import { TRANSLATION_KEYS } from './GeneralProvisionDrawerLayout.utils'

const GeneralProvisionDrawerSelectors =
  TestSelectors.webapp.GeneralProvisionDrawerSelectors

// Cache plan type options to avoid repeated calls
const PLAN_TYPE_OPTIONS = NewContractProvisionEntity.getPlanTypeOptions()

interface GeneralProvisionDrawerLayoutProps {
  contractId: string
  onClose: () => void
}

export const GeneralProvisionDrawerLayout = observer(
  function GeneralProvisionDrawerLayout({
    contractId,
    onClose
  }: GeneralProvisionDrawerLayoutProps) {
    const { t } = useTypedI18n()
    const { contractsStore, payersStore, rootStore } = useStores()
    const isMountedRef = useRef(true)
    const formId = useId()

    // Get the contract provisions store for this contract
    const provisionsStore = contractsStore.getProvisionsStore(contractId)

    // Get the contract details store to access the payer_id
    const contractDetailsStore = contractsStore.getDetailsStore(contractId)
    const payerId = contractDetailsStore.contractDetails?.payer_id ?? ''

    // Initialize the new provision entity with the contract's payer ID
    const [provisionEntity] = useState(
      () => new NewContractProvisionEntity(contractId, payerId)
    )
    const [isSaving, setIsSaving] = useState(false)

    // Reset entity when component mounts to ensure clean state
    useEffect(() => {
      provisionEntity.reset()
    }, [provisionEntity])

    // Cleanup on unmount: prevent state updates after unmount
    useEffect(() => {
      return () => {
        isMountedRef.current = false
      }
    }, [])

    // Update entity's payerId when contract details load to handle race condition
    useEffect(() => {
      if (payerId && provisionEntity.payerId !== payerId) {
        provisionEntity.setPayerId(payerId)
      }
    }, [payerId, provisionEntity])

    // Get payer name for prefixing plan types
    const payerName = payerId ? payersStore.getPayerById(payerId)?.name : null

    // Plan type options from the central schema, prefixed with payer name
    const planTypeOptions = useMemo(() => {
      if (!payerName) return PLAN_TYPE_OPTIONS

      return PLAN_TYPE_OPTIONS.map(option => ({
        value: option.value,
        label: `${payerName} ${option.label}`
      }))
    }, [payerName])

    const handleSave = async () => {
      // Validate payerId is loaded before allowing save
      if (!payerId) {
        rootStore.logger.warn(
          'Attempted to save provision before payerId loaded'
        )
        return
      }

      // Validate the form before attempting to save
      const isValid = provisionEntity.validateForm()
      if (!isValid) {
        // Focus the first invalid field - inline validation provides user feedback
        setTimeout(() => {
          focusOnFirstInvalidControl(`#${formId}`)
        }, 0)
        return
      }

      setIsSaving(true)
      try {
        await provisionsStore.createProvision(provisionEntity)

        // Reset entity AFTER successful API call to clear unsaved changes flag
        // This prevents the navigation blocker from blocking our programmatic navigation
        provisionEntity.reset()

        // Navigate immediately after successful save, before grid refresh causes unmount
        // This matches the pattern used in StandardChargeDrawerLayout
        onClose()
      } catch (err) {
        // Error toast is already handled by the store
        rootStore.logger.error('Failed to save provision:', err)
      } finally {
        // Only update state if component is still mounted
        if (isMountedRef.current) {
          setIsSaving(false)
        }
      }
    }

    const handleCancelClick = async () => {
      await handleCancel(provisionEntity, provisionsStore, onClose)
    }

    return (
      <>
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
            <div className="flex flex-col gap-2">
              <Heading
                level={2}
                variant="h5"
                testIdKey={GeneralProvisionDrawerSelectors.titleKey}
              >
                {t(
                  'routes.truePay.contractDetails.contractId.provisions.drawer.createMode.title'
                )}
              </Heading>
              <Paragraph
                testIdKey={GeneralProvisionDrawerSelectors.descriptionKey}
              >
                {t(
                  'routes.truePay.contractDetails.contractId.provisions.drawer.createMode.description'
                )}
              </Paragraph>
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
            <div className="space-y-6">
              {/* Plan Selection */}
              <BasicSelect
                testIdKey={GeneralProvisionDrawerSelectors.planSelectKey}
                label={t(
                  'routes.truePay.contractDetails.contractId.provisions.drawer.fields.plan.label'
                )}
                placeholder={t(
                  'routes.truePay.contractDetails.contractId.provisions.drawer.fields.plan.placeholder'
                )}
                selectedKey={provisionEntity.planType}
                onSelectionChange={value =>
                  provisionEntity.setPlanType(value as string)
                }
                isRequired
                isDisabled={isSaving}
                isInvalid={provisionEntity.fieldValidation.planType?.isInvalid}
                errorMessage={
                  provisionEntity.fieldValidation.planType?.errorMessage
                }
              >
                {planTypeOptions.map(option => (
                  <ListBoxItem key={option.value} id={option.value}>
                    {option.label}
                  </ListBoxItem>
                ))}
              </BasicSelect>

              {/* Description */}
              <TextField
                testIdKey={GeneralProvisionDrawerSelectors.descriptionFieldKey}
                label={t(
                  'routes.truePay.contractDetails.contractId.provisions.drawer.fields.description.label'
                )}
                placeholder={t(
                  'routes.truePay.contractDetails.contractId.provisions.drawer.fields.description.placeholder'
                )}
                value={provisionEntity.description}
                onChange={value => provisionEntity.setDescription(value)}
                isRequired
                isDisabled={isSaving}
                textArea={true}
                controlProps={{
                  rows: 4
                }}
                isInvalid={
                  provisionEntity.fieldValidation.description?.isInvalid
                }
                errorMessage={
                  provisionEntity.fieldValidation.description?.errorMessage
                }
              />
            </div>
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
                onClick={handleCancelClick}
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
                iconBefore={<Plus size={16} />}
                onClick={handleSave}
                isDisabled={isSaving}
              >
                {isSaving
                  ? t('common.labels.saving')
                  : t(
                      'routes.truePay.contractDetails.contractId.provisions.drawer.createMode.saveButton'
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
      </>
    )
  }
)
