import { AlertTriangleIcon } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import type { ReactNode } from 'react'
import { EhrConnectionRouteSelectors } from '@/library-common-resources/testing/selectors/pages/EhrConnectionRoute'
import { ensureValue } from '@/library-common-resources/utils/guards/ensureValue'
import type { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import {
  Alert,
  AlertContent,
  AlertDescription,
  AlertHeader,
  AlertIcon,
  BasicSelect,
  DefaultError,
  FormContainer,
  FormRow,
  ListBoxItem,
  LoadingSpinner,
  TextField
} from '@/service-design-system'
import { TextAndInfoTooltip } from '@/src/components/common'
import { useIsAdmin } from '@/src/hooks/useIsAdmin'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { UpsertOrganizationDetailsFormStore } from '@/src/stores/EhrConnectionStore/UpsertOrganizationDetailsFormStore'
import { getEhrVendorDisplayName } from '@/src/utils/ehrVendorDisplayName'
import { AdminsSelect } from './AdminsSelect'
import {
  handleFieldChange,
  handleKnownAdminEmailsChanged
} from './UpsertOrganizationDetailsForm.handlers'

const TRANS_BASE = 'routes.ehrConnection.2' as const
const TRANS_BASE_CREATE =
  `${TRANS_BASE}.createOrganization.steps.create` as const

interface UpsertOrganizationDetailsFormProps {
  formStore: UpsertOrganizationDetailsFormStore
  readOnly?: boolean
  /**
   * Locks the EHR System Vendor field (disabled + explanatory info icon) while the
   * section is being edited. Used on the confirm step and the edit drawer, where
   * switching vendors would invalidate the connection setup. Left off in create
   * step 1, where the vendor must be selectable.
   */
  isVendorLocked?: boolean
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
    isVendorLocked = false,
    footer
  }: UpsertOrganizationDetailsFormProps) {
    const { t, tUnsafe } = useTypedI18n()
    // Technical error details are only shown to admins
    const isAdmin = useIsAdmin()

    const hasError =
      formStore.loader.isError || Boolean(formStore.ehrVendorError)
    if (hasError) {
      const theError = formStore.loader.error ?? formStore.ehrVendorError
      return (
        <DefaultError
          error={theError ?? new Error('Unknown Form load error')}
          showDetails={isAdmin}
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
        {formStore.showSectionErrorBanner && (
          <Alert
            variant="error"
            className="my-4"
            testIdKey={
              EhrConnectionRouteSelectors.editOrganizationModal.create
                .organizationErrorMessage
            }
          >
            <AlertIcon>
              <AlertTriangleIcon size={20} />
            </AlertIcon>
            <AlertContent>
              <AlertHeader>{t('dialogs.errorDetails.title')}</AlertHeader>
              <AlertDescription>
                {formStore.sectionErrorMessage}
              </AlertDescription>
            </AlertContent>
          </Alert>
        )}

        <FormContainer
          id={formStore.form.validationScopeId}
          isReadOnly={readOnly}
          readOnlyMode={readOnly ? 'static' : undefined}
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
              // Kept assertion: react-aria's onSelectionChange emits Key | null
              // while the form field takes the frequency enum. The listbox
              // items are built from the enum values, so the narrowing holds;
              // a runtime guard would have no sensible fallback for the
              // (unreachable) invalid case.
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
              onKnownAdminEmailsChanged={handleKnownAdminEmailsChanged(
                formStore
              )}
              isInvalid={formStore.form.isInvalid('administrators')}
              errorMessage={
                formStore.form.getErrorMessage('administrators') ?? undefined
              }
            />
          </FormRow>

          <FormRow>
            <BasicSelect
              label={
                isVendorLocked && !readOnly ? (
                  <TextAndInfoTooltip
                    label={formStore.getFieldLabel('ehrVendorId')}
                    tooltip={t('common.ehrVendorLockedTooltip')}
                  />
                ) : (
                  formStore.getFieldLabel('ehrVendorId')
                )
              }
              isDisabled={isVendorLocked}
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
              {ehrVendors.map(vendor => {
                const displayName = getEhrVendorDisplayName(
                  tUnsafe,
                  vendor.id,
                  vendor.name
                )
                return (
                  <ListBoxItem
                    key={vendor.id}
                    id={vendor.id}
                    textValue={displayName}
                  >
                    {displayName}
                  </ListBoxItem>
                )
              })}
            </BasicSelect>
          </FormRow>

          {!readOnly && footer}
        </FormContainer>
        {isSaving && <LoadingSpinner block="parent" />}
      </div>
    )
  }
)
