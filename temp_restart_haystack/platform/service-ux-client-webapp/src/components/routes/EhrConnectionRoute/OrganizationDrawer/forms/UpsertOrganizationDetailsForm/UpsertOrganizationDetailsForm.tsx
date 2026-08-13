import { observer } from 'mobx-react-lite'
import type { ReactNode } from 'react'
import { EhrConnectionRouteSelectors } from '@/library-common-resources/testing/selectors/pages/EhrConnectionRoute'
import { ensureValue } from '@/library-common-resources/utils/guards/ensureValue'
import type { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import {
  BasicSelect,
  FormContainer,
  FormRow,
  ListBoxItem,
  LoadingAnimation,
  TextField
} from '@/service-design-system'
import { DefaultError } from '@/src/components/ui/LoaderDefaults'
import { useToast } from '@/src/hooks/useToast'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { UpsertOrganizationDetailsFormStore } from '@/src/stores/EhrConnectionStore/UpsertOrganizationDetailsFormStore'
import { AdminsSelect } from './AdminsSelect'
import { handleFieldChange } from './UpsertOrganizationDetailsForm.handlers'

const TRANS_BASE = 'routes.ehrConnection' as const
const TRANS_BASE_CREATE =
  `${TRANS_BASE}.createOrganization.steps.create` as const
const TRANS_BASE_EDIT = `${TRANS_BASE}.editOrganization` as const

interface UpsertOrganizationDetailsFormProps {
  formStore: UpsertOrganizationDetailsFormStore
  readOnly?: boolean
  /**
   * Slot rendered below the form fields in place of built-in edit buttons.
   * Only rendered when the form is not in readOnly mode.
   * Mode-specific wrappers (EditOrganizationDetailsForm / CreateOrganizationDetailsForm) own the buttons and pass them here.
   */
  footer?: ReactNode
}

/**
 * Mode-agnostic form component for upserting (creating or updating) organization details.
 *
 * All mode-specific UI behavior (loading state, save/cancel buttons, etc.) is driven by
 * computed properties on `formStore`. This component never inspects context or mode.
 *
 * Wrappers (`EditOrganizationDetailsForm`, `CreateOrganizationDetailsForm`) resolve the
 * formStore from their respective contexts and inject the `footer` slot.
 */
export const UpsertOrganizationDetailsForm = observer(
  function UpsertOrganizationDetailsForm({
    formStore,
    readOnly = false,
    footer
  }: UpsertOrganizationDetailsFormProps) {
    const { t } = useTypedI18n()
    const { toast } = useToast()

    const hasError =
      formStore.loader.isError || Boolean(formStore.ehrVendorError)
    if (hasError) {
      const theError = formStore.loader.error ?? formStore.ehrVendorError
      return (
        <DefaultError
          error={theError ?? new Error('Unknown Form load error')}
        />
      )
    }

    const ehrVendors = formStore.ehrVendorData
    const isSaving = formStore.saver.isLoading

    const isFormLoading =
      formStore.isEhrVendorLoading || formStore.isFormLoading

    const isFormDisabled = isFormLoading || isSaving

    return (
      <div
        data-component-name="UpsertOrganizationDetailsForm"
        data-file-path={formStore.ui.debugFilePath(import.meta.url)}
      >
        <FormContainer
          id={formStore.form.validationScopeId}
          isReadOnly={readOnly}
          isDisabled={isFormDisabled}
          isLoading={isFormLoading}
        >
          <FormRow>
            <TextField
              label={formStore.getFieldLabel('name')}
              value={formStore.form.getValue('name')}
              onChange={handleFieldChange(formStore, 'name')}
              placeholder={t(`${TRANS_BASE_CREATE}.enterName`)}
              isRequired={formStore.form.isRequired('name')}
              isInvalid={formStore.form.isInvalid('name')}
              errorMessage={formStore.form.getErrorMessage('name') ?? undefined}
              testIdKey={
                EhrConnectionRouteSelectors.editOrganizationModal.create
                  .nameField
              }
              autoFocus
            />
          </FormRow>

          <FormRow>
            <TextField
              label={formStore.getFieldLabel('description')}
              value={formStore.form.getValue('description') ?? ''}
              onChange={handleFieldChange(formStore, 'description')}
              placeholder={t(`${TRANS_BASE_CREATE}.enterDescription`)}
              isRequired={formStore.form.isRequired('description')}
              isInvalid={formStore.form.isInvalid('description')}
              errorMessage={
                formStore.form.getErrorMessage('description') ?? undefined
              }
              testIdKey={
                EhrConnectionRouteSelectors.editOrganizationModal.create
                  .descriptionField
              }
            />
          </FormRow>

          <FormRow>
            <BasicSelect
              label={formStore.getFieldLabel('frequency')}
              selectedKey={formStore.form.getValue('frequency')}
              onSelectionChange={value =>
                handleFieldChange(
                  formStore,
                  'frequency'
                )(value as ConnectionDomain.ConnectionFrequency)
              }
              placeholder={t(`${TRANS_BASE_CREATE}.selectFrequency`)}
              isRequired={formStore.form.isRequired('frequency')}
              isInvalid={formStore.form.isInvalid('frequency')}
              errorMessage={
                formStore.form.getErrorMessage('frequency') ?? undefined
              }
              testIdKey={
                EhrConnectionRouteSelectors.editOrganizationModal.create
                  .transferFrequencySelect
              }
            >
              <ListBoxItem
                id={ensureValue<ConnectionDomain.ConnectionFrequency>('hourly')}
                textValue={t('common.labels.hourly')}
              >
                {t('common.labels.hourly')}
              </ListBoxItem>
              <ListBoxItem
                id={ensureValue<ConnectionDomain.ConnectionFrequency>(
                  'every 12 hours'
                )}
                textValue={t('common.labels.every12Hours')}
              >
                {t('common.labels.every12Hours')}
              </ListBoxItem>
              <ListBoxItem
                id={ensureValue<ConnectionDomain.ConnectionFrequency>('daily')}
                textValue={t('common.labels.daily')}
              >
                {t('common.labels.daily')}
              </ListBoxItem>
            </BasicSelect>
          </FormRow>

          <FormRow>
            <AdminsSelect
              label={formStore.getFieldLabel('administrators')}
              selectedIds={formStore.form.getValue('administrators')}
              onSelectionChange={handleFieldChange(formStore, 'administrators')}
              testIdKey={
                EhrConnectionRouteSelectors.editOrganizationModal.create
                  .adminsSelect
              }
              onInvalidAdminsFiltered={removedIds => {
                toast({
                  title: t(`${TRANS_BASE_EDIT}.invalidAdmins.title`),
                  description: t(
                    `${TRANS_BASE_EDIT}.invalidAdmins.description`,
                    { emails: removedIds.join(', ') }
                  ),
                  variant: 'destructive'
                })
                // Immediately surface the validation error on the admins field so the
                // user sees it without having to attempt a save first.
                formStore.form.validateField('administrators')
              }}
              isInvalid={formStore.form.isInvalid('administrators')}
              errorMessage={
                formStore.form.getErrorMessage('administrators') ?? undefined
              }
            />
          </FormRow>

          <FormRow>
            <BasicSelect
              label={formStore.getFieldLabel('ehrVendorId')}
              selectedKey={formStore.form.getValue('ehrVendorId')}
              onSelectionChange={value =>
                handleFieldChange(formStore, 'ehrVendorId')(String(value))
              }
              placeholder={t(`${TRANS_BASE_CREATE}.selectVendor`)}
              isRequired={formStore.form.isRequired('ehrVendorId')}
              isInvalid={formStore.form.isInvalid('ehrVendorId')}
              errorMessage={
                formStore.form.getErrorMessage('ehrVendorId') ?? undefined
              }
              testIdKey={
                EhrConnectionRouteSelectors.editOrganizationModal.create
                  .ehrVendorSelect
              }
            >
              {ehrVendors.map(vendor => (
                <ListBoxItem
                  key={vendor.id}
                  id={vendor.id}
                  textValue={vendor.name}
                >
                  {vendor.name}
                </ListBoxItem>
              ))}
            </BasicSelect>
          </FormRow>

          {!readOnly && footer}
        </FormContainer>
        {isSaving && <LoadingAnimation block="parent" />}
      </div>
    )
  }
)
