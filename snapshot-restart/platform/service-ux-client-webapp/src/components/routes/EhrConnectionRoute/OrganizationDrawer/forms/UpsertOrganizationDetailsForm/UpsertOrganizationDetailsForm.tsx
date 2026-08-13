import { useParams } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { ensureValue } from '@/library-common-resources/utils/guards/ensureValue'
import type { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import {
  BasicSelect,
  Button,
  FormButtonRow,
  FormContainer,
  FormRow,
  ListBoxItem,
  LoadingAnimation,
  TextField
} from '@/service-design-system'
import { DefaultError } from '@/src/components/ui/LoaderDefaults'
import { StandardIcon } from '@/src/components/ui/StandardIcon'
import { useToast } from '@/src/hooks/useToast'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { useGetEhrVendorDataQuery } from '@/src/queries/useGetEhrVendorDataQuery'
import { Route as EditRoute } from '@/src/routes/ehr-connection/organization/$organizationId/edit/route'
import { useCreateOrganizationDrawerContext } from '../../../CreateOrganizationDrawer/CreateOrganizationDrawerLayout'
import { useOrganizationDrawerContext } from '../../OrganizationDrawerContext'
import { AdminsSelect } from './AdminsSelect'
import {
  handleCancelEdit,
  handleFieldChange,
  handleSave
} from './UpsertOrganizationDetailsForm.handlers'

const TRANS_BASE = 'routes.ehrConnection' as const
const TRANS_BASE_CREATE =
  `${TRANS_BASE}.createOrganization.steps.create` as const
const TRANS_BASE_EDIT = `${TRANS_BASE}.editOrganization` as const

interface UpsertOrganizationDetailsFormProps {
  readOnly?: boolean
}

/**
 * Form component for upserting (creating or updating) organization details
 */
export const UpsertOrganizationDetailsForm = observer(
  function UpsertOrganizationDetailsForm({
    readOnly = false
  }: UpsertOrganizationDetailsFormProps) {
    const { t, tUnsafe } = useTypedI18n()
    const { toast } = useToast()
    const navigateInEditRoute = EditRoute.useNavigate()

    // Try to get context from either edit or create drawer
    const editDrawerContext = useOrganizationDrawerContext()
    const createDrawerContext = useCreateOrganizationDrawerContext()

    // Determine mode based on context
    const mode = editDrawerContext ? 'edit' : 'create'

    // Get organizationId - from store if in edit drawer context, otherwise from params
    const { organizationId: paramOrgId } = useParams({ strict: false })
    const organizationId =
      editDrawerContext?.editOrganizationStore?.organizationEntity?.id ??
      paramOrgId

    // Get form store - from appropriate context
    const formStore =
      editDrawerContext?.editOrganizationStore?.detailsFormStore ??
      createDrawerContext?.createOrganizationStore?.detailsFormStore

    // Fetch EHR vendor data (must be called unconditionally per React hooks rules)
    const {
      data: ehrVendorData,
      isLoading: isEhrVendorLoading,
      isError: isEhrVendorError,
      error: ehrVendorError
    } = useGetEhrVendorDataQuery({})

    // During hot reload, context may be temporarily unavailable
    if (!formStore) {
      return null
    }
    const hasError = formStore.loader.isError || isEhrVendorError
    if (hasError) {
      const theError = formStore.loader.error ?? ehrVendorError
      return (
        <DefaultError
          error={theError ?? new Error('Unknown Form load error')}
        />
      )
    }

    const ehrVendors = ehrVendorData ?? []
    const isSaving = formStore.saver.isLoading

    // Show loading when actively loading, when form hasn't been initialized yet, or while EHR vendor data is loading
    // Note: we intentionally omit !organization / !organizationId here - the store's
    // isInitialized flag is the source of truth. Checking !organization causes the form
    // to get stuck in loading when organizationEntity is transiently undefined (e.g. HMR).
    const isFormLoading =
      isEhrVendorLoading ||
      (mode === 'edit'
        ? formStore.loader.isLoading || !formStore.isInitialized
        : false)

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
              onInvalidAdminsFiltered={removedIds => {
                toast({
                  title: tUnsafe(`${TRANS_BASE_EDIT}.invalidAdmins.title`),
                  description: tUnsafe(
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

          {/* Save/Cancel buttons - only show in edit mode */}
          {mode === 'edit' && !readOnly && (
            <FormButtonRow>
              <Button
                variant="outline"
                onPress={handleCancelEdit(formStore, navigateInEditRoute)}
                isDisabled={isSaving}
              >
                {t('common.labels.cancel')}
              </Button>
              <Button
                onPress={handleSave(formStore, navigateInEditRoute)}
                isDisabled={isFormDisabled}
                iconBefore={<StandardIcon type="save" />}
              >
                {isSaving
                  ? t('common.labels.saving')
                  : t('common.labels.saveChanges')}
              </Button>
            </FormButtonRow>
          )}
        </FormContainer>
        {isSaving && <LoadingAnimation block="parent" />}
      </div>
    )
  }
)
