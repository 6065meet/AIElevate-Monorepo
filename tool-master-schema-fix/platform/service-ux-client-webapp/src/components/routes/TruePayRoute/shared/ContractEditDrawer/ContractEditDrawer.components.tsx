import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import {
  BasicDatePicker,
  BasicPicker,
  Button,
  Heading,
  Paragraph,
  TextField,
  TooltipButton
} from '@/service-design-system'
import {
  ContractStatus,
  STATUS_VARIANT_MAP
} from '@/src/components/routes/TruePayRoute/ContractsRoute/ContractStatus'
import {
  DrawerCloseButton,
  DrawerContent,
  DrawerFooter,
  DrawerSectionHeader
} from '@/src/components/ui/DrawerLayout'
import { StandardIcon } from '@/src/components/ui/StandardIcon'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type {
  ContractEditDrawerStore,
  ToggleableStatus
} from '@/src/stores/ContractEditDrawerStore'
import {
  handleEffectiveDateChange,
  handleEndDateChange,
  handleOrganizationChange,
  handlePayerPickerChange,
  handleStatusChange
} from './ContractEditDrawer.handlers'

const ContractEditDrawerSelectors =
  TestSelectors.webapp.ContractEditDrawerSelectors

const TRANS_BASE =
  'routes.truePay.contractDetails.contractId.editContract' as const
const TRANS_BASE_FIELDS = `${TRANS_BASE}.fields` as const

interface HeaderProps {
  onClose: () => void
}

export function DrawerHeader({ onClose }: HeaderProps) {
  const { t } = useTypedI18n()

  return (
    <DrawerSectionHeader
      data-testid={ContractEditDrawerSelectors.header}
      actions={
        <DrawerCloseButton
          onPress={onClose}
          testIdKey={ContractEditDrawerSelectors.closeButtonKey}
        />
      }
    >
      <div className="flex flex-col gap-2">
        <Heading
          level={2}
          variant="h5"
          testIdKey={ContractEditDrawerSelectors.titleKey}
        >
          {t(`${TRANS_BASE}.title`)}
        </Heading>
        <Paragraph
          testIdKey={ContractEditDrawerSelectors.descriptionKey}
          variant="caption"
        >
          {t(`${TRANS_BASE}.description`)}
        </Paragraph>
      </div>
    </DrawerSectionHeader>
  )
}

interface FormFieldsProps {
  editDrawer: ContractEditDrawerStore
}

export const FormFields = observer(function FormFields({
  editDrawer
}: FormFieldsProps) {
  const { t, tPlural } = useTypedI18n()
  const { payersStore, organizationsStore } = useStores()

  const organizationOptions =
    organizationsStore.allOrganizations?.map(org => ({
      id: org.id,
      name: org.name
    })) || []

  // Reactively resolve the currently selected payer's display name. getPayerById
  // triggers a background fetch when not cached; the observer re-renders once it
  // resolves, so the trigger label shows the correct name before the picker opens.
  const existingPayer = editDrawer.payer
    ? payersStore.getPayerById(editDrawer.payer)
    : undefined
  const payerSeedOptions = existingPayer
    ? [{ id: existingPayer.id, name: existingPayer.name }]
    : []

  return (
    <DrawerContent data-testid={ContractEditDrawerSelectors.content}>
      <div className="space-y-6">
        <div data-testid={ContractEditDrawerSelectors.contractNameFieldWrapper}>
          <TextField
            testIdKey={ContractEditDrawerSelectors.contractNameFieldKey}
            label={t(`${TRANS_BASE_FIELDS}.contractName`)}
            placeholder={t(`${TRANS_BASE_FIELDS}.contractNamePlaceholder`)}
            value={editDrawer.contractName}
            onChange={value => editDrawer.setContractName(value)}
            isRequired
            isDisabled={editDrawer.isSaving}
            isInvalid={editDrawer.hasFieldError('contractName')}
            errorMessage={editDrawer.getFieldError('contractName')}
            autoFocus
          />
        </div>

        <div data-testid={ContractEditDrawerSelectors.payerFieldWrapper}>
          <BasicPicker<{ id: string; name: string }>
            testIdKey={ContractEditDrawerSelectors.payerFieldKey}
            label={t(`${TRANS_BASE_FIELDS}.payer`)}
            selectedIds={editDrawer.payer ? [editDrawer.payer] : []}
            onChange={handlePayerPickerChange(editDrawer)}
            options={searchTerm => payersStore.searchPayers(searchTerm)}
            optionKey="id"
            optionLabel="name"
            seedOptions={payerSeedOptions}
            multiple={false}
            placeholder={t(`${TRANS_BASE_FIELDS}.payerPlaceholder`)}
            isInvalid={editDrawer.hasFieldError('payer')}
            errorMessage={editDrawer.getFieldError('payer')}
            isDisabled={editDrawer.isSaving}
          />
        </div>

        <div data-testid={ContractEditDrawerSelectors.organizationFieldWrapper}>
          <BasicPicker
            testIdKey={ContractEditDrawerSelectors.organizationFieldKey}
            label={t(`${TRANS_BASE_FIELDS}.organization`)}
            options={organizationOptions}
            optionKey="id"
            optionLabel="name"
            placeholder={t(`${TRANS_BASE_FIELDS}.organizationPlaceholder`)}
            selectedCountLabel={count =>
              t(`${TRANS_BASE_FIELDS}.selectedCountLabel`, { count })
            }
            totalCountLabel={count =>
              tPlural(`${TRANS_BASE_FIELDS}.totalCountLabel`, { count })
            }
            selectedIds={editDrawer.organizationIds}
            onChange={handleOrganizationChange(editDrawer)}
            triggerLabelMode="tags"
            tagVariant="light"
            tagShape="pill"
            isInvalid={editDrawer.hasFieldError('organization')}
            errorMessage={editDrawer.getFieldError('organization')}
            isDisabled={editDrawer.isSaving}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div
            data-testid={ContractEditDrawerSelectors.effectiveDateFieldWrapper}
          >
            <BasicDatePicker
              testIdKey={ContractEditDrawerSelectors.effectiveDateFieldKey}
              label={t(`${TRANS_BASE_FIELDS}.effectiveDate`)}
              value={editDrawer.effectiveDate}
              onChange={handleEffectiveDateChange(editDrawer)}
              isRequired
              isInvalid={editDrawer.hasFieldError('effectiveDate')}
              errorMessage={editDrawer.getFieldError('effectiveDate')}
              isDisabled={editDrawer.isSaving}
            />
          </div>

          <div data-testid={ContractEditDrawerSelectors.endDateFieldWrapper}>
            <BasicDatePicker
              testIdKey={ContractEditDrawerSelectors.endDateFieldKey}
              label={t(`${TRANS_BASE_FIELDS}.endDate`)}
              value={editDrawer.endDate}
              onChange={handleEndDateChange(editDrawer)}
              isRequired
              isInvalid={editDrawer.hasFieldError('endDate')}
              errorMessage={editDrawer.getFieldError('endDate')}
              isDisabled={editDrawer.isSaving}
            />
          </div>
        </div>

        <div data-testid={ContractEditDrawerSelectors.statusFieldWrapper}>
          {editDrawer.isStatusEditable ? (
            <BasicPicker<{ id: ToggleableStatus; name: string }>
              testIdKey={ContractEditDrawerSelectors.statusFieldKey}
              label={t(`${TRANS_BASE_FIELDS}.status`)}
              options={[
                { id: 'active', name: t(`${TRANS_BASE_FIELDS}.statusActive`) },
                {
                  id: 'inactive',
                  name: t(`${TRANS_BASE_FIELDS}.statusInactive`)
                }
              ]}
              optionKey="id"
              optionLabel="name"
              selectedIds={
                editDrawer.status !== null ? [editDrawer.status] : []
              }
              onChange={handleStatusChange(editDrawer)}
              multiple={false}
              triggerLabelMode="tags"
              areTagsRemovable={false}
              getTagVariant={item => STATUS_VARIANT_MAP[item.id]}
              tagShape="pill"
              isClearable={false}
              isInvalid={editDrawer.hasFieldError('status')}
              errorMessage={editDrawer.getFieldError('status')}
              isDisabled={editDrawer.isSaving}
            />
          ) : (
            <div className="space-y-2">
              <div className="flex items-center gap-1">
                <span className="text-sm font-medium leading-none">
                  {t(`${TRANS_BASE_FIELDS}.status`)}
                </span>
                <TooltipButton
                  tooltip={t(`${TRANS_BASE_FIELDS}.statusReadonlyTooltip`)}
                  aria-label={t(`${TRANS_BASE_FIELDS}.statusReadonlyTooltip`)}
                />
              </div>
              {editDrawer.status && (
                <ContractStatus status={editDrawer.status} />
              )}
            </div>
          )}
        </div>
      </div>
    </DrawerContent>
  )
})

interface FooterActionsProps {
  isSaving: boolean
  isSaveButtonDisabled: boolean
  onCancel: () => void
  onSave: () => void
}

export function FooterActions({
  isSaving,
  isSaveButtonDisabled,
  onCancel,
  onSave
}: FooterActionsProps) {
  const { t } = useTypedI18n()

  return (
    <DrawerFooter data-testid={ContractEditDrawerSelectors.footer}>
      <div className="flex justify-end gap-3">
        <Button
          testIdKey={ContractEditDrawerSelectors.cancelButtonKey}
          variant="outline"
          onClick={onCancel}
          isDisabled={isSaving}
        >
          {t(`${TRANS_BASE}.actions.cancel`)}
        </Button>
        <Button
          testIdKey={ContractEditDrawerSelectors.saveButtonKey}
          variant="default"
          subVariant="primary"
          iconBefore={<StandardIcon type="save" />}
          onClick={onSave}
          isDisabled={isSaveButtonDisabled}
        >
          {isSaving
            ? t('common.labels.saving')
            : t(`${TRANS_BASE}.actions.save`)}
        </Button>
      </div>
    </DrawerFooter>
  )
}
