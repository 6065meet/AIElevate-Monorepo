import { observer } from 'mobx-react-lite'
import {
  BasicDatePicker,
  BasicSelect,
  BasicTag,
  BasicTagGroup,
  FormRow,
  ListBoxItem,
  useFormContext
} from '@/service-design-system'
import { useStores } from '@/src/hooks/useStores'
import { STATUS_LABEL_KEY_MAP } from '../constants'
import { handleStartOnDateChange } from './EmailDigestDrawerLayout.handlers'
import {
  EmailDigestDrawerSelectors,
  TRANS_BASE_FIELDS
} from './FormFields.constants'

interface FormFieldsSchedulePrimaryRowProps {
  onFrequencyChange: (value: string) => void
}

export const FormFieldsSchedulePrimaryRow = observer(
  function FormFieldsSchedulePrimaryRow({
    onFrequencyChange
  }: FormFieldsSchedulePrimaryRowProps) {
    const { rootStore, emailDigestStore } = useStores()
    const { t } = rootStore.i18nHelpers
    const ctx = useFormContext()
    const selectedStatus = emailDigestStore.drawerFormStore.getValue('status')

    return (
      <FormRow className="grid-cols-[repeat(auto-fit,minmax(12rem,1fr))]">
        <div data-testid={EmailDigestDrawerSelectors.statusFieldWrapper}>
          {ctx?.isReadOnly && ctx?.readOnlyMode === 'static' ? (
            (() => {
              const viewOnlyStatus: 'active' | 'inactive' | 'error' =
                emailDigestStore.drawerShowErrorAlert
                  ? 'error'
                  : selectedStatus === 'inactive'
                    ? 'inactive'
                    : 'active'
              const viewOnlyStatusLabel = t(
                STATUS_LABEL_KEY_MAP[viewOnlyStatus]
              )

              return (
                <BasicTagGroup
                  testIdKey={EmailDigestDrawerSelectors.statusFieldKey}
                  label={t(`${TRANS_BASE_FIELDS}.status.label`)}
                  items={[{ id: viewOnlyStatus }]}
                  aria-label={viewOnlyStatusLabel}
                >
                  {() => (
                    <BasicTag
                      variant={
                        viewOnlyStatus === 'active'
                          ? 'green'
                          : viewOnlyStatus === 'error'
                            ? 'error'
                            : 'light'
                      }
                      size="micro"
                      shape="pill"
                      textValue={viewOnlyStatusLabel}
                    >
                      {viewOnlyStatusLabel}
                    </BasicTag>
                  )}
                </BasicTagGroup>
              )
            })()
          ) : (
            <BasicSelect
              testIdKey={EmailDigestDrawerSelectors.statusFieldKey}
              label={t(`${TRANS_BASE_FIELDS}.status.label`)}
              placeholder={t(`${TRANS_BASE_FIELDS}.status.placeholder`)}
              selectedKey={selectedStatus}
              onSelectionChange={value => {
                if (
                  typeof value === 'string' &&
                  (value === 'active' || value === 'inactive')
                ) {
                  emailDigestStore.drawerFormStore.setValue('status', value)
                }
              }}
              isRequired
              isInvalid={emailDigestStore.drawerFormStore.isInvalid('status')}
              errorMessage={
                emailDigestStore.drawerFormStore.getErrorMessage('status') ??
                undefined
              }
            >
              {emailDigestStore.statusOptions.map(option => (
                <ListBoxItem
                  key={option.id}
                  id={option.id}
                  textValue={option.label}
                >
                  <BasicTagGroup
                    items={[{ id: option.id }]}
                    aria-label={option.label}
                  >
                    {() => (
                      <BasicTag
                        variant={option.variant}
                        size="micro"
                        shape="pill"
                        textValue={option.label}
                      >
                        {option.label}
                      </BasicTag>
                    )}
                  </BasicTagGroup>
                </ListBoxItem>
              ))}
            </BasicSelect>
          )}
        </div>

        <div data-testid={EmailDigestDrawerSelectors.frequencyFieldWrapper}>
          <BasicSelect
            testIdKey={EmailDigestDrawerSelectors.frequencySelectKey}
            label={t(`${TRANS_BASE_FIELDS}.frequency.label`)}
            placeholder={t(`${TRANS_BASE_FIELDS}.frequency.placeholder`)}
            selectedKey={emailDigestStore.drawerFormStore.getValue('frequency')}
            onSelectionChange={value => {
              if (typeof value === 'string') {
                onFrequencyChange(value)
              }
            }}
            isRequired
            isInvalid={emailDigestStore.drawerFormStore.isInvalid('frequency')}
            errorMessage={
              emailDigestStore.drawerFormStore.getErrorMessage('frequency') ??
              undefined
            }
          >
            {emailDigestStore.drawerFrequencyOptions.map(option => (
              <ListBoxItem key={option.value} id={option.value}>
                {t(option.labelKey)}
              </ListBoxItem>
            ))}
          </BasicSelect>
        </div>

        <div data-testid={EmailDigestDrawerSelectors.startOnDateFieldWrapper}>
          <BasicDatePicker
            testIdKey={EmailDigestDrawerSelectors.startOnDateFieldKey}
            label={t(`${TRANS_BASE_FIELDS}.startOnDate.label`)}
            aria-label={t(`${TRANS_BASE_FIELDS}.startOnDate.label`)}
            value={emailDigestStore.startOnDateAsCalendarDate}
            onChange={handleStartOnDateChange(emailDigestStore)}
            minValue={emailDigestStore.drawerMinStartOnDate ?? undefined}
            isRequired
            isInvalid={emailDigestStore.drawerFormStore.isInvalid(
              'startOnDate'
            )}
            errorMessage={emailDigestStore.drawerFormStore.getErrorMessage(
              'startOnDate'
            )}
          />
        </div>
      </FormRow>
    )
  }
)
