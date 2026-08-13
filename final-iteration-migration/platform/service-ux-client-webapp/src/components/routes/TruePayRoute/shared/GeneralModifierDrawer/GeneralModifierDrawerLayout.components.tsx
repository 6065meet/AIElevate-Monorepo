import { Plus, Save } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import {
  BasicSelect,
  Button,
  Heading,
  ListBoxItem,
  Paragraph,
  TextField
} from '@/service-design-system'
import type { NewContractModifierEntity } from '@/src/entities/NewContractModifierEntity'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'

const GeneralModifierDrawerSelectors =
  TestSelectors.webapp.GeneralModifierDrawerSelectors

interface HeaderProps {
  t: UseTypedI18n['t']
}

export function DrawerHeader({ t }: HeaderProps) {
  return (
    <div
      className="pb-4 px-6 pt-6 flex-shrink-0"
      data-testid={GeneralModifierDrawerSelectors.header}
    >
      <div className="flex flex-col gap-2">
        <Heading
          level={2}
          variant="h5"
          testIdKey={GeneralModifierDrawerSelectors.titleKey}
        >
          {t(
            'routes.truePay.contractDetails.contractId.modifiers.drawer.createMode.title'
          )}
        </Heading>
        <Paragraph testIdKey={GeneralModifierDrawerSelectors.descriptionKey}>
          {t(
            'routes.truePay.contractDetails.contractId.modifiers.drawer.createMode.description'
          )}
        </Paragraph>
      </div>
    </div>
  )
}

export function DrawerDivider() {
  return <hr className="border-t border-border flex-shrink-0" />
}

interface FormFieldsProps {
  modifierEntity: NewContractModifierEntity
  planTypeOptions: Array<{ value: string; label: string }>
  isSaving: boolean
  t: UseTypedI18n['t']
}

export const FormFields = observer(function FormFields({
  modifierEntity,
  planTypeOptions,
  isSaving,
  t
}: FormFieldsProps) {
  return (
    <div
      className="flex-1 overflow-y-auto px-6 py-6"
      data-testid={GeneralModifierDrawerSelectors.content}
    >
      <div className="space-y-6">
        {/* Modifier */}
        <div data-testid={GeneralModifierDrawerSelectors.modifierFieldWrapper}>
          <TextField
            testIdKey={GeneralModifierDrawerSelectors.modifierFieldKey}
            label={t(
              'routes.truePay.contractDetails.contractId.modifiers.drawer.fields.modifier.label'
            )}
            placeholder={t(
              'routes.truePay.contractDetails.contractId.modifiers.drawer.fields.modifier.placeholder'
            )}
            value={modifierEntity.modifier}
            onChange={value => modifierEntity.setModifier(value)}
            isRequired
            isDisabled={isSaving}
            isInvalid={modifierEntity.fieldValidation.modifier?.isInvalid}
            errorMessage={modifierEntity.fieldValidation.modifier?.errorMessage}
          />
        </div>

        {/* Modifier Code */}
        <div
          data-testid={GeneralModifierDrawerSelectors.modifierCodeFieldWrapper}
        >
          <TextField
            testIdKey={GeneralModifierDrawerSelectors.modifierCodeSelectKey}
            label={t(
              'routes.truePay.contractDetails.contractId.modifiers.drawer.fields.modifierCode.label'
            )}
            placeholder={t(
              'routes.truePay.contractDetails.contractId.modifiers.drawer.fields.modifierCode.placeholder'
            )}
            value={modifierEntity.modifierCode}
            onChange={value => modifierEntity.setModifierCode(value)}
            isRequired
            isDisabled={isSaving}
            isInvalid={modifierEntity.fieldValidation.modifierCode?.isInvalid}
            errorMessage={
              modifierEntity.fieldValidation.modifierCode?.errorMessage
            }
          />
        </div>

        {/* License Number */}
        <div
          data-testid={GeneralModifierDrawerSelectors.licenseNumberFieldWrapper}
        >
          <TextField
            testIdKey={GeneralModifierDrawerSelectors.licenseNumberFieldKey}
            label={t(
              'routes.truePay.contractDetails.contractId.modifiers.drawer.fields.licenseNumber.label'
            )}
            placeholder={t(
              'routes.truePay.contractDetails.contractId.modifiers.drawer.fields.licenseNumber.placeholder'
            )}
            value={modifierEntity.licenseNumber}
            onChange={value => modifierEntity.setLicenseNumber(value)}
            isDisabled={isSaving}
            isInvalid={modifierEntity.fieldValidation.licenseNumber?.isInvalid}
            errorMessage={
              modifierEntity.fieldValidation.licenseNumber?.errorMessage
            }
          />
        </div>

        {/* Plan Selection */}
        <div data-testid={GeneralModifierDrawerSelectors.planFieldWrapper}>
          <BasicSelect
            testIdKey={GeneralModifierDrawerSelectors.planSelectKey}
            label={t(
              'routes.truePay.contractDetails.contractId.modifiers.drawer.fields.plan.label'
            )}
            placeholder={t(
              'routes.truePay.contractDetails.contractId.modifiers.drawer.fields.plan.placeholder'
            )}
            selectedKey={modifierEntity.planType}
            onSelectionChange={value =>
              modifierEntity.setPlanType(value as string)
            }
            isRequired
            isDisabled={isSaving}
            isInvalid={modifierEntity.fieldValidation.planType?.isInvalid}
            errorMessage={modifierEntity.fieldValidation.planType?.errorMessage}
          >
            {planTypeOptions.map(option => (
              <ListBoxItem key={option.value} id={option.value}>
                {option.label}
              </ListBoxItem>
            ))}
          </BasicSelect>
        </div>

        {/* Description */}
        <div
          data-testid={GeneralModifierDrawerSelectors.descriptionFieldWrapper}
        >
          <TextField
            testIdKey={GeneralModifierDrawerSelectors.descriptionFieldKey}
            label={t(
              'routes.truePay.contractDetails.contractId.modifiers.drawer.fields.description.label'
            )}
            placeholder={t(
              'routes.truePay.contractDetails.contractId.modifiers.drawer.fields.description.placeholder'
            )}
            value={modifierEntity.description}
            onChange={value => modifierEntity.setDescription(value)}
            isRequired
            isDisabled={isSaving}
            textArea={true}
            controlProps={{
              rows: 4
            }}
            isInvalid={modifierEntity.fieldValidation.description?.isInvalid}
            errorMessage={
              modifierEntity.fieldValidation.description?.errorMessage
            }
          />
        </div>
      </div>
    </div>
  )
})

interface FooterActionsProps {
  isSaving: boolean
  onCancel: () => void
  onSave: () => void
  t: UseTypedI18n['t']
  isEditMode?: boolean
}

export function FooterActions({
  isSaving,
  onCancel,
  onSave,
  t,
  isEditMode = false
}: FooterActionsProps) {
  return (
    <div
      className="border-t border-border px-6 py-4 flex-shrink-0"
      data-testid={GeneralModifierDrawerSelectors.footer}
    >
      <div className="flex justify-end gap-3">
        <Button
          testIdKey={GeneralModifierDrawerSelectors.cancelButtonKey}
          variant="outline"
          onClick={onCancel}
          isDisabled={isSaving}
        >
          {t(
            'routes.truePay.contractDetails.contractId.modifiers.drawer.actions.cancel'
          )}
        </Button>
        <Button
          testIdKey={GeneralModifierDrawerSelectors.saveButtonKey}
          variant="default"
          subVariant="primary"
          iconBefore={isEditMode ? <Save size={16} /> : <Plus size={16} />}
          onClick={onSave}
          isDisabled={isSaving}
        >
          {isSaving
            ? t('common.labels.saving')
            : t(
                'routes.truePay.contractDetails.contractId.modifiers.drawer.createMode.saveButton'
              )}
        </Button>
      </div>
    </div>
  )
}
