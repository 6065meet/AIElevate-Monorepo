import { observer } from 'mobx-react-lite'
import { BasicSelect, FormRow, ListBoxItem } from '@/service-design-system'
import { useStores } from '@/src/hooks/useStores'
import {
  EmailDigestDrawerSelectors,
  TRANS_BASE_FIELDS
} from './FormFields.constants'
import { TimezoneSelectOptions } from './TimezoneSelectOptions'

export const FormFieldsScheduleTimingRow = observer(
  function FormFieldsScheduleTimingRow() {
    const { rootStore, emailDigestStore } = useStores()
    const { t } = rootStore.i18nHelpers

    return (
      <FormRow className="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
        <div
          className="lg:col-span-2"
          data-testid={EmailDigestDrawerSelectors.timezoneFieldWrapper}
        >
          <BasicSelect
            testIdKey={EmailDigestDrawerSelectors.timezoneSelectKey}
            label={t(`${TRANS_BASE_FIELDS}.timezone.label`)}
            placeholder={t(`${TRANS_BASE_FIELDS}.timezone.placeholder`)}
            selectedKey={emailDigestStore.drawerFormStore.getValue('timezone')}
            onSelectionChange={value => {
              if (typeof value === 'string') {
                emailDigestStore.drawerFormStore.setValue('timezone', value)
              }
            }}
            isRequired
            isInvalid={emailDigestStore.drawerFormStore.isInvalid('timezone')}
            errorMessage={
              emailDigestStore.drawerFormStore.getErrorMessage('timezone') ??
              undefined
            }
          >
            <TimezoneSelectOptions />
          </BasicSelect>
        </div>

        <div data-testid={EmailDigestDrawerSelectors.timeFieldWrapper}>
          <BasicSelect
            testIdKey={EmailDigestDrawerSelectors.timeFieldKey}
            label={t(`${TRANS_BASE_FIELDS}.time.label`)}
            placeholder={t(`${TRANS_BASE_FIELDS}.time.placeholder`)}
            selectedKey={emailDigestStore.drawerFormStore.getValue('time')}
            onSelectionChange={value => {
              if (typeof value === 'string') {
                emailDigestStore.drawerFormStore.setValue('time', value)
              }
            }}
            isRequired
            isInvalid={emailDigestStore.drawerFormStore.isInvalid('time')}
            errorMessage={
              emailDigestStore.drawerFormStore.getErrorMessage('time') ??
              undefined
            }
          >
            {emailDigestStore.timeOptionsWithDisabledState.map(option => (
              <ListBoxItem
                key={option.value}
                id={option.value}
                isDisabled={option.isDisabled}
              >
                {option.label}
              </ListBoxItem>
            ))}
          </BasicSelect>
        </div>
      </FormRow>
    )
  }
)
