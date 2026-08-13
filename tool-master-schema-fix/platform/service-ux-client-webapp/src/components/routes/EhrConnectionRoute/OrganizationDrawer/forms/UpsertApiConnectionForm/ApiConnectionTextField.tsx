import { observer } from 'mobx-react-lite'
import { FormRow, TextField } from '@/service-design-system'
import { TextAndInfoTooltip } from '@/src/components/common'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { TranslationKeysWithoutInterpolations } from '@/src/libs/i18n/types'
import type { UpsertApiConnectionFormStore } from '@/src/stores/EhrConnectionStore/UpsertApiConnectionFormStore'
import { handleApiFieldChange } from './UpsertApiConnectionForm.handlers'

interface ApiConnectionTextFieldProps {
  formStore: UpsertApiConnectionFormStore
  field: 'baseUrl' | 'clientId'
  tooltip: TranslationKeysWithoutInterpolations
  placeholder: TranslationKeysWithoutInterpolations
  testIdKey: string
  isDisabled: boolean
  autoFocus?: boolean
  infoTooltipContentClassName?: string
}

/**
 * Renders a non-secret text field (Base URL, Client ID) for the API connection
 * form, sharing the label/tooltip/value/validation wiring both fields need.
 */
export const ApiConnectionTextField = observer(function ApiConnectionTextField({
  formStore,
  field,
  tooltip,
  placeholder,
  testIdKey,
  isDisabled,
  autoFocus,
  infoTooltipContentClassName
}: ApiConnectionTextFieldProps) {
  const { t } = useTypedI18n()

  // clientId is conditionally required (see isClientIdRequired) rather than
  // unconditionally required by the schema, since a legacy connection can
  // have a blank clientId until the admin actually edits the auth details.
  const isRequired =
    field === 'clientId'
      ? formStore.isClientIdRequired
      : formStore.form.isRequired(field)

  return (
    <FormRow>
      <TextField
        label={
          <TextAndInfoTooltip
            label={formStore.getFieldLabel(field)}
            tooltip={t(tooltip)}
            infoTooltipProps={
              infoTooltipContentClassName
                ? { contentClassName: infoTooltipContentClassName }
                : undefined
            }
          />
        }
        testIdKey={testIdKey}
        value={formStore.form.getValue(field)}
        onChange={handleApiFieldChange(formStore, field)}
        isDisabled={isDisabled}
        isRequired={isRequired}
        isInvalid={formStore.form.isInvalid(field)}
        errorMessage={formStore.form.getErrorMessage(field) ?? undefined}
        placeholder={t(placeholder)}
        autoFocus={autoFocus}
      />
    </FormRow>
  )
})
