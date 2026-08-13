import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  BasicSelect,
  Button,
  ListBoxItem,
  TextField
} from '@/service-design-system'
import { DrawerFooter } from '@/src/components/ui/DrawerLayout'
import { DefaultError } from '@/src/components/ui/LoaderDefaults'
import { StandardIcon } from '@/src/components/ui/StandardIcon'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { StandardChargeDetailStore } from '@/src/stores/StandardChargeDetailStore'
import { handleUpdateField } from './EditTab.handlers'

const TRANS_BASE =
  'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId' as const
const TRANS_BASE_SUMMARY = `${TRANS_BASE}.summary` as const
const TRANS_BASE_FIELDS = `${TRANS_BASE_SUMMARY}.fields` as const
const TRANS_BASE_SECTIONS = `${TRANS_BASE_SUMMARY}.sections` as const
const TRANS_BASE_PLACEHOLDERS = `${TRANS_BASE_SUMMARY}.placeholders` as const
const TRANS_BASE_ERRORS = `${TRANS_BASE}.errors` as const

interface EditTabProps {
  detailStore: StandardChargeDetailStore
  onSave: () => Promise<void>
  onCancel: () => void | Promise<void>
  id: string
}

const EditTabContent = observer(function EditTabContent({
  detailStore,
  onSave,
  onCancel,
  id
}: EditTabProps) {
  const { t } = useTypedI18n()
  const { payersStore } = useStores()

  const formData = detailStore.formData
  const isSaving = detailStore.isSaving
  const shouldCreateOnSave = detailStore.shouldCreateOnSave
  const fieldValidation = detailStore.fieldValidation

  // Get payers for the dropdown
  const payers = payersStore.payers

  // Extract enum options from schema to prevent drift
  const {
    codeTypeOptions,
    settingOptions,
    planTypeOptions,
    methodologyOptions,
    drugTypeOptions
  } = detailStore.formFieldOptions

  if (!formData) {
    return (
      <DefaultError
        error={new Error(t(`${TRANS_BASE_ERRORS}.standardChargeNotFound`))}
      />
    )
  }

  // Use the handler for updating form fields
  const updateField = handleUpdateField(detailStore)

  return (
    <div
      id={id}
      className="flex flex-col h-full"
      data-testid={
        TestSelectors.pages.ContractStandardChargesRouteSelectors.editTab
          .containerKey
      }
    >
      {/* Form content */}
      <div className="flex-1 overflow-y-auto px-6 py-2">
        <Accordion
          type="multiple"
          defaultValue={['details', 'charges', 'drug-details', 'notes']}
        >
          {/* Details Section */}
          <AccordionItem value="details">
            <AccordionTrigger className="text-base font-semibold">
              {t(`${TRANS_BASE_SECTIONS}.details`)}
            </AccordionTrigger>
            <AccordionContent>
              <div
                className="space-y-4"
                data-testid={
                  TestSelectors.pages.ContractStandardChargesRouteSelectors
                    .editTab.details.sectionKey
                }
              >
                {/* Code Type and Code */}
                <div className="grid grid-cols-2 gap-4">
                  <div data-field-id="charge-0-codeType">
                    <BasicSelect
                      label={t(`${TRANS_BASE_FIELDS}.codeType`)}
                      selectedKey={formData.codeType}
                      onSelectionChange={value =>
                        updateField('codeType', value)
                      }
                      items={codeTypeOptions}
                      isDisabled={isSaving}
                      isInvalid={fieldValidation.codeType?.isInvalid}
                      errorMessage={fieldValidation.codeType?.errorMessage}
                      testIdKey={
                        TestSelectors.pages
                          .ContractStandardChargesRouteSelectors.editTab.details
                          .codeTypeFieldKey
                      }
                      autoFocus
                    >
                      {item => (
                        <ListBoxItem key={item.id} id={item.id}>
                          {item.name}
                        </ListBoxItem>
                      )}
                    </BasicSelect>
                  </div>

                  <div data-field-id="charge-0-code">
                    <TextField
                      label={t(`${TRANS_BASE_FIELDS}.code`)}
                      value={formData.code}
                      onChange={value => updateField('code', value)}
                      isDisabled={isSaving}
                      isInvalid={fieldValidation.code?.isInvalid}
                      errorMessage={fieldValidation.code?.errorMessage}
                      testIdKey={
                        TestSelectors.pages
                          .ContractStandardChargesRouteSelectors.editTab.details
                          .codeFieldKey
                      }
                    />
                  </div>
                </div>

                {/* Payer (full width dropdown) - disabled since payer is determined by contract */}
                <div data-field-id="charge-0-payerId">
                  <BasicSelect
                    label={t(`${TRANS_BASE_FIELDS}.payer`)}
                    selectedKey={formData.payerId}
                    onSelectionChange={value => updateField('payerId', value)}
                    items={payers.map(payer => ({
                      id: payer.id,
                      name: payer.name
                    }))}
                    isDisabled={true}
                    isInvalid={fieldValidation.payerId?.isInvalid}
                    errorMessage={fieldValidation.payerId?.errorMessage}
                    testIdKey={
                      TestSelectors.pages.ContractStandardChargesRouteSelectors
                        .editTab.details.payerFieldKey
                    }
                  >
                    {item => (
                      <ListBoxItem key={item.id} id={item.id}>
                        {item.name}
                      </ListBoxItem>
                    )}
                  </BasicSelect>
                </div>

                {/* Description (single line) */}
                <div data-field-id="charge-0-description">
                  <TextField
                    label={t(`${TRANS_BASE_FIELDS}.description`)}
                    value={formData.description}
                    onChange={value => updateField('description', value)}
                    isDisabled={isSaving}
                    isInvalid={fieldValidation.description?.isInvalid}
                    errorMessage={fieldValidation.description?.errorMessage}
                    testIdKey={
                      TestSelectors.pages.ContractStandardChargesRouteSelectors
                        .editTab.details.descriptionFieldKey
                    }
                  />
                </div>

                {/* Contracted Rate and Plan */}
                <div className="grid grid-cols-2 gap-4">
                  <div data-field-id="charge-0-contractedRate">
                    <TextField
                      label={t(`${TRANS_BASE_FIELDS}.contractedRate`)}
                      value={formData.contractedRate}
                      onChange={value => updateField('contractedRate', value)}
                      type="number"
                      controlProps={{
                        inputMode: 'decimal',
                        min: 0,
                        step: 0.01
                      }}
                      isDisabled={isSaving}
                      isInvalid={fieldValidation.contractedRate?.isInvalid}
                      errorMessage={
                        fieldValidation.contractedRate?.errorMessage
                      }
                      testIdKey={
                        TestSelectors.pages
                          .ContractStandardChargesRouteSelectors.editTab.details
                          .contractedRateFieldKey
                      }
                    />
                  </div>

                  <div data-field-id="charge-0-plan">
                    <BasicSelect
                      label={t(`${TRANS_BASE_FIELDS}.plan`)}
                      selectedKey={formData.plan}
                      onSelectionChange={value => updateField('plan', value)}
                      items={planTypeOptions}
                      isDisabled={isSaving}
                      isInvalid={fieldValidation.plan?.isInvalid}
                      errorMessage={fieldValidation.plan?.errorMessage}
                      testIdKey={
                        TestSelectors.pages
                          .ContractStandardChargesRouteSelectors.editTab.details
                          .planFieldKey
                      }
                    >
                      {item => (
                        <ListBoxItem key={item.id} id={item.id}>
                          {item.name}
                        </ListBoxItem>
                      )}
                    </BasicSelect>
                  </div>
                </div>

                {/* Standard Charge Algorithm (free-text) and Setting */}
                <div className="grid grid-cols-2 gap-4">
                  <div data-field-id="charge-0-standardChargeAlgorithm">
                    <TextField
                      label={t(`${TRANS_BASE_FIELDS}.negotiatedAlgorithm`)}
                      value={formData.standardChargeAlgorithm}
                      onChange={value =>
                        updateField('standardChargeAlgorithm', value)
                      }
                      isDisabled={isSaving}
                      isInvalid={
                        fieldValidation.standardChargeAlgorithm?.isInvalid
                      }
                      errorMessage={
                        fieldValidation.standardChargeAlgorithm?.errorMessage
                      }
                      testIdKey={
                        TestSelectors.pages
                          .ContractStandardChargesRouteSelectors.editTab.details
                          .standardChargeAlgorithmFieldKey
                      }
                    />
                  </div>

                  <div data-field-id="charge-0-setting">
                    <BasicSelect
                      label={t(`${TRANS_BASE_FIELDS}.setting`)}
                      selectedKey={formData.setting}
                      onSelectionChange={value => updateField('setting', value)}
                      items={settingOptions}
                      isDisabled={isSaving}
                      isInvalid={fieldValidation.setting?.isInvalid}
                      errorMessage={fieldValidation.setting?.errorMessage}
                      testIdKey={
                        TestSelectors.pages
                          .ContractStandardChargesRouteSelectors.editTab.details
                          .settingFieldKey
                      }
                    >
                      {item => (
                        <ListBoxItem key={item.id} id={item.id}>
                          {item.name}
                        </ListBoxItem>
                      )}
                    </BasicSelect>
                  </div>
                </div>

                {/* Modifiers (full width) */}
                <div data-field-id="charge-0-modifiers">
                  <TextField
                    label={t(`${TRANS_BASE_FIELDS}.modifiers`)}
                    value={formData.modifiers}
                    onChange={value => updateField('modifiers', value)}
                    isDisabled={isSaving}
                    isInvalid={fieldValidation.modifiers?.isInvalid}
                    errorMessage={fieldValidation.modifiers?.errorMessage}
                    testIdKey={
                      TestSelectors.pages.ContractStandardChargesRouteSelectors
                        .editTab.details.modifiersFieldKey
                    }
                  />
                </div>
              </div>
            </AccordionContent>
          </AccordionItem>

          <hr className="border-t border-border my-4" />

          {/* Charges & Amounts Section */}
          <AccordionItem value="charges">
            <AccordionTrigger className="text-base font-semibold">
              {t(`${TRANS_BASE_SECTIONS}.chargesAndAmounts`)}
            </AccordionTrigger>
            <AccordionContent>
              <div
                className="space-y-4"
                data-testid={
                  TestSelectors.pages.ContractStandardChargesRouteSelectors
                    .editTab.chargesAndAmounts.sectionKey
                }
              >
                {/* Minimum and Maximum Charge */}
                <div className="grid grid-cols-2 gap-4">
                  <div data-field-id="charge-0-minimumCharge">
                    <TextField
                      label={t(`${TRANS_BASE_FIELDS}.minimumCharge`)}
                      value={formData.minimumCharge}
                      onChange={value => updateField('minimumCharge', value)}
                      type="number"
                      controlProps={{
                        inputMode: 'decimal',
                        min: 0,
                        step: 0.01
                      }}
                      isDisabled={isSaving}
                      isInvalid={fieldValidation.minimumCharge?.isInvalid}
                      errorMessage={fieldValidation.minimumCharge?.errorMessage}
                      testIdKey={
                        TestSelectors.pages
                          .ContractStandardChargesRouteSelectors.editTab
                          .chargesAndAmounts.minimumChargeFieldKey
                      }
                    />
                  </div>

                  <div data-field-id="charge-0-maximumCharge">
                    <TextField
                      label={t(`${TRANS_BASE_FIELDS}.maximumCharge`)}
                      value={formData.maximumCharge}
                      onChange={value => updateField('maximumCharge', value)}
                      type="number"
                      controlProps={{
                        inputMode: 'decimal',
                        min: 0,
                        step: 0.01
                      }}
                      isDisabled={isSaving}
                      isInvalid={fieldValidation.maximumCharge?.isInvalid}
                      errorMessage={fieldValidation.maximumCharge?.errorMessage}
                      testIdKey={
                        TestSelectors.pages
                          .ContractStandardChargesRouteSelectors.editTab
                          .chargesAndAmounts.maximumChargeFieldKey
                      }
                    />
                  </div>
                </div>

                {/* Estimated Amount and Discounted Cash */}
                <div className="grid grid-cols-2 gap-4">
                  <div data-field-id="charge-0-estimatedAmount">
                    <TextField
                      label={t(`${TRANS_BASE_FIELDS}.estimatedAmount`)}
                      value={formData.estimatedAmount}
                      onChange={value => updateField('estimatedAmount', value)}
                      type="number"
                      controlProps={{
                        inputMode: 'decimal',
                        min: 0,
                        step: 0.01
                      }}
                      isDisabled={isSaving}
                      isInvalid={fieldValidation.estimatedAmount?.isInvalid}
                      errorMessage={
                        fieldValidation.estimatedAmount?.errorMessage
                      }
                      testIdKey={
                        TestSelectors.pages
                          .ContractStandardChargesRouteSelectors.editTab
                          .chargesAndAmounts.estimatedAmountFieldKey
                      }
                    />
                  </div>

                  <div data-field-id="charge-0-discountedCash">
                    <TextField
                      label={t(`${TRANS_BASE_FIELDS}.discountedCash`)}
                      value={formData.discountedCash}
                      onChange={value => updateField('discountedCash', value)}
                      type="number"
                      controlProps={{
                        inputMode: 'decimal',
                        min: 0,
                        step: 0.01
                      }}
                      isDisabled={isSaving}
                      isInvalid={fieldValidation.discountedCash?.isInvalid}
                      errorMessage={
                        fieldValidation.discountedCash?.errorMessage
                      }
                      testIdKey={
                        TestSelectors.pages
                          .ContractStandardChargesRouteSelectors.editTab
                          .chargesAndAmounts.discountedCashFieldKey
                      }
                    />
                  </div>
                </div>

                {/* Gross Charge and Methodology (contracting method enum) */}
                <div className="grid grid-cols-2 gap-4">
                  <div data-field-id="charge-0-grossCharge">
                    <TextField
                      label={t(`${TRANS_BASE_FIELDS}.grossCharge`)}
                      value={formData.grossCharge}
                      onChange={value => updateField('grossCharge', value)}
                      type="number"
                      controlProps={{
                        inputMode: 'decimal',
                        min: 0,
                        step: 0.01
                      }}
                      isDisabled={isSaving}
                      isInvalid={fieldValidation.grossCharge?.isInvalid}
                      errorMessage={fieldValidation.grossCharge?.errorMessage}
                      testIdKey={
                        TestSelectors.pages
                          .ContractStandardChargesRouteSelectors.editTab
                          .chargesAndAmounts.grossChargeFieldKey
                      }
                    />
                  </div>

                  <div data-field-id="charge-0-methodology">
                    <BasicSelect
                      label={t(`${TRANS_BASE_FIELDS}.methodology`)}
                      selectedKey={formData.methodology}
                      onSelectionChange={value =>
                        updateField('methodology', value)
                      }
                      items={methodologyOptions}
                      isDisabled={isSaving}
                      isInvalid={fieldValidation.methodology?.isInvalid}
                      errorMessage={fieldValidation.methodology?.errorMessage}
                      testIdKey={
                        TestSelectors.pages
                          .ContractStandardChargesRouteSelectors.editTab
                          .chargesAndAmounts.methodologyFieldKey
                      }
                    >
                      {item => (
                        <ListBoxItem key={item.id} id={item.id}>
                          {item.name}
                        </ListBoxItem>
                      )}
                    </BasicSelect>
                  </div>
                </div>

                {/* Standard Charge Percentage (full width) */}
                <div data-field-id="charge-0-standardChargePercentage">
                  <TextField
                    label={t(`${TRANS_BASE_FIELDS}.standardChargePercentage`)}
                    value={formData.standardChargePercentage}
                    onChange={value =>
                      updateField('standardChargePercentage', value)
                    }
                    type="number"
                    controlProps={{
                      inputMode: 'decimal',
                      min: 0,
                      step: 0.01
                    }}
                    isDisabled={isSaving}
                    isInvalid={
                      fieldValidation.standardChargePercentage?.isInvalid
                    }
                    errorMessage={
                      fieldValidation.standardChargePercentage?.errorMessage
                    }
                    testIdKey={
                      TestSelectors.pages.ContractStandardChargesRouteSelectors
                        .editTab.chargesAndAmounts
                        .standardChargePercentageFieldKey
                    }
                  />
                </div>
              </div>
            </AccordionContent>
          </AccordionItem>

          <hr className="border-t border-border my-4" />

          {/* Drug Details Section */}
          <AccordionItem value="drug-details">
            <AccordionTrigger className="text-base font-semibold">
              {t(`${TRANS_BASE_SECTIONS}.drugDetails`)}
            </AccordionTrigger>
            <AccordionContent>
              <div
                className="space-y-4"
                data-testid={
                  TestSelectors.pages.ContractStandardChargesRouteSelectors
                    .editTab.drugDetails.sectionKey
                }
              >
                <div className="grid grid-cols-2 gap-4">
                  <div data-field-id="charge-0-drugUnitOfMeasurement">
                    <TextField
                      label={t(`${TRANS_BASE_FIELDS}.drugUnitOfMeasurement`)}
                      placeholder={t(`${TRANS_BASE_PLACEHOLDERS}.selectUnit`)}
                      value={formData.drugUnitOfMeasurement}
                      onChange={value =>
                        updateField('drugUnitOfMeasurement', value)
                      }
                      isDisabled={isSaving}
                      isInvalid={
                        fieldValidation.drugUnitOfMeasurement?.isInvalid
                      }
                      errorMessage={
                        fieldValidation.drugUnitOfMeasurement?.errorMessage
                      }
                      testIdKey={
                        TestSelectors.pages
                          .ContractStandardChargesRouteSelectors.editTab
                          .drugDetails.drugUnitOfMeasurementFieldKey
                      }
                    />
                  </div>

                  <div data-field-id="charge-0-drugTypeOfMeasurement">
                    <BasicSelect
                      label={t(`${TRANS_BASE_FIELDS}.drugTypeOfMeasurement`)}
                      placeholder={t(`${TRANS_BASE_PLACEHOLDERS}.selectType`)}
                      selectedKey={formData.drugTypeOfMeasurement}
                      onSelectionChange={value =>
                        updateField('drugTypeOfMeasurement', value)
                      }
                      items={drugTypeOptions}
                      isDisabled={isSaving}
                      isInvalid={
                        fieldValidation.drugTypeOfMeasurement?.isInvalid
                      }
                      errorMessage={
                        fieldValidation.drugTypeOfMeasurement?.errorMessage
                      }
                      testIdKey={
                        TestSelectors.pages
                          .ContractStandardChargesRouteSelectors.editTab
                          .drugDetails.drugTypeOfMeasurementFieldKey
                      }
                    >
                      {item => (
                        <ListBoxItem key={item.id} id={item.id}>
                          {item.name}
                        </ListBoxItem>
                      )}
                    </BasicSelect>
                  </div>
                </div>
              </div>
            </AccordionContent>
          </AccordionItem>

          <hr className="border-t border-border my-4" />

          {/* Notes Section */}
          <AccordionItem value="notes">
            <AccordionTrigger className="text-base font-semibold">
              {t(`${TRANS_BASE_SECTIONS}.notes`)}
            </AccordionTrigger>
            <AccordionContent>
              <div
                className="space-y-4"
                data-testid={
                  TestSelectors.pages.ContractStandardChargesRouteSelectors
                    .editTab.notes.sectionKey
                }
              >
                <TextField
                  label={t(`${TRANS_BASE_FIELDS}.additionalGenericNotes`)}
                  value={formData.additionalGenericNotes}
                  onChange={value =>
                    updateField('additionalGenericNotes', value)
                  }
                  isDisabled={isSaving}
                  textArea={true}
                  controlProps={{
                    rows: 4
                  }}
                  testIdKey={
                    TestSelectors.pages.ContractStandardChargesRouteSelectors
                      .editTab.notes.additionalGenericNotesFieldKey
                  }
                />

                <TextField
                  label={t(`${TRANS_BASE_FIELDS}.additionalPayerNotes`)}
                  value={formData.additionalPayerNotes}
                  onChange={value => updateField('additionalPayerNotes', value)}
                  isDisabled={isSaving}
                  textArea={true}
                  controlProps={{
                    rows: 4
                  }}
                  testIdKey={
                    TestSelectors.pages.ContractStandardChargesRouteSelectors
                      .editTab.notes.additionalPayerNotesFieldKey
                  }
                />
              </div>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </div>

      {/* Action buttons - fixed at bottom */}
      <DrawerFooter className="flex justify-end gap-4">
        <Button
          variant="outline"
          onPress={onCancel}
          isDisabled={isSaving}
          testIdKey={
            TestSelectors.pages.ContractStandardChargesRouteSelectors.editTab
              .actions.cancelButtonKey
          }
        >
          {t('common.labels.cancel')}
        </Button>
        <Button
          onPress={onSave}
          isDisabled={detailStore.isSaveButtonDisabled}
          iconBefore={
            isSaving ? undefined : shouldCreateOnSave ? (
              <StandardIcon type="create" />
            ) : (
              <StandardIcon type="save" />
            )
          }
          testIdKey={
            shouldCreateOnSave
              ? TestSelectors.pages.ContractStandardChargesRouteSelectors
                  .editTab.actions.createButtonKey
              : TestSelectors.pages.ContractStandardChargesRouteSelectors
                  .editTab.actions.saveButtonKey
          }
        >
          {isSaving
            ? t('common.labels.saving')
            : shouldCreateOnSave
              ? t(`${TRANS_BASE}.createMode.saveButton`)
              : t('common.labels.saveChanges')}
        </Button>
      </DrawerFooter>
    </div>
  )
})

export const EditTab = observer(function EditTab(props: EditTabProps) {
  const { t } = useTypedI18n()

  if (!props.detailStore.formData) {
    return (
      <DefaultError
        error={new Error(t(`${TRANS_BASE_ERRORS}.standardChargeNotFound`))}
      />
    )
  }

  return <EditTabContent {...props} />
})
