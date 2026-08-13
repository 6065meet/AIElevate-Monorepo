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
import { StandardIcon } from '@/src/components/ui/StandardIcon'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { ContractModifiersStore } from '@/src/stores/ContractModifiersStore'

const ModifierDrawerSelectors = TestSelectors.webapp.ModifierDrawerSelectors

const TRANS_BASE =
  'routes.truePay.contractDetails.contractId.modifiers.drawer' as const
const TRANS_BASE_FIELDS = `${TRANS_BASE}.fields` as const

interface HeaderProps {
  isEditMode?: boolean
  onClose: () => void
  actionsMenu?: React.ReactNode
}

export function DrawerHeader({
  isEditMode = false,
  onClose,
  actionsMenu
}: HeaderProps) {
  const { t } = useTypedI18n()

  return (
    <div
      className="pb-4 px-6 pt-6 flex-shrink-0"
      data-testid={ModifierDrawerSelectors.header}
    >
      <div className="flex items-start justify-between mb-2">
        <div className="flex flex-col gap-2 flex-1">
          <Heading
            level={2}
            variant="h5"
            testIdKey={ModifierDrawerSelectors.titleKey}
          >
            {t(
              isEditMode
                ? `${TRANS_BASE}.editMode.title`
                : `${TRANS_BASE}.createMode.title`
            )}
          </Heading>
          <Paragraph testIdKey={ModifierDrawerSelectors.descriptionKey}>
            {t(
              isEditMode
                ? `${TRANS_BASE}.editMode.description`
                : `${TRANS_BASE}.createMode.description`
            )}
          </Paragraph>
        </div>

        <div className="flex items-center gap-1 flex-shrink-0">
          {actionsMenu}
          <Button
            variant="ghost"
            size="icon"
            iconAfter={<StandardIcon type="close" />}
            onPress={onClose}
            aria-label={t('common.labels.close')}
            testIdKey={ModifierDrawerSelectors.closeButtonKey}
          />
        </div>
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
      data-testid={ModifierDrawerSelectors.content}
    >
      <div className="space-y-6">
        {/* Modifier (modifier_description) */}
        <div data-testid={ModifierDrawerSelectors.modifierFieldWrapper}>
          <TextField
            testIdKey={ModifierDrawerSelectors.modifierFieldKey}
            label={t(`${TRANS_BASE_FIELDS}.modifierDescription.label`)}
            placeholder={t(
              `${TRANS_BASE_FIELDS}.modifierDescription.placeholder`
            )}
            value={modifiersStore.drawerModifierDescription}
            onChange={value =>
              modifiersStore.setDrawerModifierDescription(value)
            }
            isRequired
            isDisabled={modifiersStore.drawerIsSaving}
            isInvalid={modifiersStore.hasDrawerFieldError(
              'modifierDescription'
            )}
            errorMessage={modifiersStore.getDrawerFieldError(
              'modifierDescription'
            )}
            textArea
            autoFocus
          />
        </div>

        {/* Modifier Code */}
        <div data-testid={ModifierDrawerSelectors.modifierCodeFieldWrapper}>
          <TextField
            testIdKey={ModifierDrawerSelectors.modifierCodeSelectKey}
            label={t(`${TRANS_BASE_FIELDS}.modifierCode.label`)}
            placeholder={t(`${TRANS_BASE_FIELDS}.modifierCode.placeholder`)}
            value={modifiersStore.drawerModifierCode}
            onChange={value => modifiersStore.setDrawerModifierCode(value)}
            isRequired
            isDisabled={modifiersStore.drawerIsSaving}
            isInvalid={modifiersStore.hasDrawerFieldError('modifierCode')}
            errorMessage={modifiersStore.getDrawerFieldError('modifierCode')}
          />
        </div>

        {/* License Number */}
        <div data-testid={ModifierDrawerSelectors.licenseNumberFieldWrapper}>
          <TextField
            testIdKey={ModifierDrawerSelectors.licenseNumberFieldKey}
            label={t(`${TRANS_BASE_FIELDS}.licenseNumber.label`)}
            placeholder={t(`${TRANS_BASE_FIELDS}.licenseNumber.placeholder`)}
            value={modifiersStore.drawerLicenseNumber}
            onChange={value => modifiersStore.setDrawerLicenseNumber(value)}
            isDisabled={modifiersStore.drawerIsSaving}
            isInvalid={modifiersStore.hasDrawerFieldError('licenseNumber')}
            errorMessage={modifiersStore.getDrawerFieldError('licenseNumber')}
          />
        </div>

        {/* Plan Selection */}
        <div data-testid={ModifierDrawerSelectors.planFieldWrapper}>
          <BasicSelect
            testIdKey={ModifierDrawerSelectors.planSelectKey}
            label={t(`${TRANS_BASE_FIELDS}.planType.label`)}
            placeholder={t(`${TRANS_BASE_FIELDS}.planType.placeholder`)}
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

        {/* Description (payer_modifier_description) */}
        <div data-testid={ModifierDrawerSelectors.descriptionFieldWrapper}>
          <TextField
            testIdKey={ModifierDrawerSelectors.descriptionFieldKey}
            label={t(`${TRANS_BASE_FIELDS}.payerModifierDescription.label`)}
            placeholder={t(
              `${TRANS_BASE_FIELDS}.payerModifierDescription.placeholder`
            )}
            value={modifiersStore.drawerPayerModifierDescription}
            onChange={value =>
              modifiersStore.setDrawerPayerModifierDescription(value)
            }
            isRequired
            isDisabled={modifiersStore.drawerIsSaving}
            isInvalid={modifiersStore.hasDrawerFieldError(
              'payerModifierDescription'
            )}
            errorMessage={modifiersStore.getDrawerFieldError(
              'payerModifierDescription'
            )}
            textArea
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
      data-testid={ModifierDrawerSelectors.footer}
    >
      <div className="flex justify-end gap-3">
        <Button
          testIdKey={ModifierDrawerSelectors.cancelButtonKey}
          variant="outline"
          onClick={onCancel}
          isDisabled={isSaving}
        >
          {t(`${TRANS_BASE}.actions.cancel`)}
        </Button>
        <Button
          testIdKey={ModifierDrawerSelectors.saveButtonKey}
          variant="default"
          subVariant="primary"
          iconBefore={
            isEditMode ? (
              <StandardIcon type="save" />
            ) : (
              <StandardIcon type="create" />
            )
          }
          onClick={onSave}
          isDisabled={isSaveButtonDisabled}
        >
          {isSaving
            ? t('common.labels.saving')
            : t(
                isEditMode
                  ? `${TRANS_BASE}.editMode.saveButton`
                  : `${TRANS_BASE}.createMode.saveButton`
              )}
        </Button>
      </div>
    </div>
  )
}
