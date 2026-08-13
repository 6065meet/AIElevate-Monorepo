import { observer } from 'mobx-react-lite'
import {
  BasicPicker,
  BasicTag,
  BasicTagGroup,
  FormRow,
  TextField,
  useFormContext
} from '@/service-design-system'
import { useStores } from '@/src/hooks/useStores'
import {
  EmailDigestDrawerSelectors,
  TRANS_BASE_FIELDS
} from './FormFields.constants'

export const FormFieldsOrganizationsSection = observer(
  function FormFieldsOrganizationsSection() {
    const { rootStore, emailDigestStore } = useStores()
    const { t, tPlural } = rootStore.i18nHelpers
    const ctx = useFormContext()
    const selectedOrganizationIds =
      emailDigestStore.drawerFormStore.getValue('organizationIds')

    if (ctx?.isReadOnly && ctx?.readOnlyMode === 'static') {
      const selectedOrganizations = selectedOrganizationIds.map(id => {
        const trimmedName = emailDigestStore.organizationById
          ?.get(id)
          ?.name?.trim()

        return {
          id,
          name: trimmedName || id
        }
      })

      return (
        <FormRow
          testIdKey={EmailDigestDrawerSelectors.organizationsFieldWrapperKey}
        >
          {selectedOrganizations.length === 0 ? (
            <TextField
              testIdKey={EmailDigestDrawerSelectors.organizationsPickerKey}
              label={t(`${TRANS_BASE_FIELDS}.organizations.label`)}
              isReadOnly
              readOnlyMode="static"
            />
          ) : (
            <BasicTagGroup
              testIdKey={EmailDigestDrawerSelectors.organizationsPickerKey}
              label={t(`${TRANS_BASE_FIELDS}.organizations.label`)}
              items={selectedOrganizations}
            >
              {(item: { id: string; name: string }) => (
                <BasicTag shape="pill" variant="outline">
                  {item.name}
                </BasicTag>
              )}
            </BasicTagGroup>
          )}
        </FormRow>
      )
    }

    return (
      <FormRow
        testIdKey={EmailDigestDrawerSelectors.organizationsFieldWrapperKey}
      >
        <BasicPicker
          testIdKey={EmailDigestDrawerSelectors.organizationsPickerKey}
          label={t(`${TRANS_BASE_FIELDS}.organizations.label`)}
          options={emailDigestStore.allOrganizations ?? []}
          optionKey="id"
          optionLabel="name"
          placeholder={t(`${TRANS_BASE_FIELDS}.organizations.placeholder`)}
          triggerLabelMode="tags"
          tagVariant="light"
          tagShape="pill"
          isClearable
          tagMaxWidth={null}
          selectedCountLabel={count =>
            tPlural(`${TRANS_BASE_FIELDS}.organizations.selectedCountLabel`, {
              count
            })
          }
          totalCountLabel={count =>
            tPlural(`${TRANS_BASE_FIELDS}.organizations.totalCountLabel`, {
              count
            })
          }
          selectedIds={selectedOrganizationIds}
          isDisabled={emailDigestStore.hasNoOrganizationsAvailable}
          onChange={items => {
            emailDigestStore.drawerFormStore.setValue(
              'organizationIds',
              items.map(item => item.id)
            )
          }}
          isInvalid={
            emailDigestStore.hasNoOrganizationsAvailable ||
            emailDigestStore.drawerFormStore.isInvalid('organizationIds')
          }
          errorMessage={
            emailDigestStore.hasNoOrganizationsAvailable
              ? t(`${TRANS_BASE_FIELDS}.organizations.noOrganizationsAvailable`)
              : emailDigestStore.drawerFormStore.getErrorMessage(
                  'organizationIds'
                )
          }
        />
      </FormRow>
    )
  }
)
