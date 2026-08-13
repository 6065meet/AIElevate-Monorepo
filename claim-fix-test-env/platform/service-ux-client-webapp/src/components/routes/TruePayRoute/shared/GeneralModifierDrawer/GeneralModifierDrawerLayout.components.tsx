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
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { ContractModifiersStore } from '@/src/stores/ContractModifiersStore'

const GeneralModifierDrawerSelectors =
  TestSelectors.webapp.GeneralModifierDrawerSelectors

interface HeaderProps {
  isEditMode?: boolean
}

export function DrawerHeader({ isEditMode = false }: HeaderProps) {
  const { t } = useTypedI18n()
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
            isEditMode
              ? 'routes.truePay.contractDetails.contractId.modifiers.drawer.editMode.title'
              : 'routes.truePay.contractDetails.contractId.modifiers.drawer.createMode.title'
          )}
        </Heading>
        <Paragraph testIdKey={GeneralModifierDrawerSelectors.descriptionKey}>
          {t(
            isEditMode
              ? 'routes.truePay.contractDetails.contractId.modifiers.drawer.editMode.description'
              : 'routes.truePay.contractDetails.contractId.modifiers.drawer.createMode.description'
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
  modifiersStore: ContractModifiersStore
  planTypeOptions: Array<{ value: string; label: string }>
}

export const FormFields = observer(function FormFields({
  modifiersStore,
  planTypeOptions
}: FormFieldsProps) {
  const { t } = modifiersStore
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
            value={modifiersStore.drawerModifier}
            onChange={value => modifiersStore.setDrawerModifier(value)}
            isRequired
            isDisabled={modifiersStore.drawerIsSaving}
            isInvalid={modifiersStore.hasDrawerFieldError('modifier')}
            errorMessage={modifiersStore.getDrawerFieldError('modifier')}
            autoFocus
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
            value={modifiersStore.drawerModifierCode}
            onChange={value => modifiersStore.setDrawerModifierCode(value)}
            isRequired
            isDisabled={modifiersStore.drawerIsSaving}
            isInvalid={modifiersStore.hasDrawerFieldError('modifierCode')}
            errorMessage={modifiersStore.getDrawerFieldError('modifierCode')}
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
            value={modifiersStore.drawerLicenseNumber}
            onChange={value => modifiersStore.setDrawerLicenseNumber(value)}
            isDisabled={modifiersStore.drawerIsSaving}
            isInvalid={modifiersStore.hasDrawerFieldError('licenseNumber')}
            errorMessage={modifiersStore.getDrawerFieldError('licenseNumber')}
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
            selectedKey={modifiersStore.drawerPlanType}
            onSelectionChange={value =>
              modifiersStore.setDrawerPlanType(value as string)
            }
            isRequired
            isDisabled={modifiersStore.drawerIsSaving}
            isInvalid={modifiersStore.hasDrawerFieldError('planType')}
            errorMessage={modifiersStore.getDrawerFieldError('planType')}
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
            value={modifiersStore.drawerDescription}
            onChange={value => modifiersStore.setDrawerDescription(value)}
            isRequired
            isDisabled={modifiersStore.drawerIsSaving}
            textArea={true}
            controlProps={{
              rows: 4
            }}
            isInvalid={modifiersStore.hasDrawerFieldError('description')}
            errorMessage={modifiersStore.getDrawerFieldError('description')}
          />
        </div>
      </div>
    </div>
  )
})

interface FooterActionsProps {
  isSaving: boolean
  isSaveButtonDisabled: boolean
  onCancel: () => void
  onSave: () => void
  isEditMode?: boolean
}

export function FooterActions({
  isSaving,
  isSaveButtonDisabled,
  onCancel,
  onSave,
  isEditMode = false
}: FooterActionsProps) {
  const { t } = useTypedI18n()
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
          isDisabled={isSaveButtonDisabled}
        >
          {isSaving
            ? t('common.labels.saving')
            : t(
                isEditMode
                  ? 'routes.truePay.contractDetails.contractId.modifiers.drawer.editMode.saveButton'
                  : 'routes.truePay.contractDetails.contractId.modifiers.drawer.createMode.saveButton'
              )}
        </Button>
      </div>
    </div>
  )
}
