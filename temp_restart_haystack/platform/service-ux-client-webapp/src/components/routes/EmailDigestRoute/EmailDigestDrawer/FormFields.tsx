import { Mail } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useEffect, useRef } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import {
  Alert,
  BasicDatePicker,
  BasicPicker,
  BasicSelect,
  BasicTag,
  BasicTagGroup,
  FormContainer,
  FormRow,
  ListBoxItem,
  TextField
} from '@/service-design-system'
import { TextAndInfoTooltip } from '@/src/components/common/TextAndInfoTooltip'
import { FieldCounter } from '@/src/components/ui/FieldCounter'
import { useStores } from '@/src/hooks/useStores'
import { CustomDaysSelector } from './CustomDaysSelector'
import { TimezoneSelectOptions } from './TimezoneSelectOptions'

const EmailDigestDrawerSelectors =
  TestSelectors.webapp.EmailDigestDrawerSelectors

const TRANS_BASE = 'routes.emailDigest.drawer' as const
const TRANS_BASE_FIELDS = `${TRANS_BASE}.fields` as const

interface FormFieldsProps {
  isLoading?: boolean
  readOnly?: boolean
}

export const FormFields = observer(function FormFields({
  isLoading = false,
  readOnly = false
}: FormFieldsProps) {
  const { rootStore, emailDigestStore } = useStores()
  const { t, tPlural } = rootStore.i18nHelpers

  // Holds the pending RAF ID for the scroll-to-custom animation so it can be
  // cancelled if the component unmounts before the frame fires.
  const scrollRafRef = useRef<number | null>(null)
  useEffect(
    () => () => {
      if (scrollRafRef.current !== null) {
        cancelAnimationFrame(scrollRafRef.current)
      }
    },
    []
  )

  // Use centralized recipient count from store (matches parsing/validation logic)
  const recipientCount = emailDigestStore.drawerRecipientsCount
  const recipientMaxEmails = emailDigestStore.drawerMaxRecipients

  return (
    <div className="px-6 py-6" data-testid={EmailDigestDrawerSelectors.content}>
      <FormContainer
        isLoading={isLoading}
        isDisabled={emailDigestStore.drawerIsSaving}
        isReadOnly={readOnly}
        readOnlyMode={readOnly ? 'interactive' : undefined}
        className="my-0"
      >
        <div className="space-y-6">
          {/* Title */}
          <FormRow testIdKey={EmailDigestDrawerSelectors.titleFieldWrapperKey}>
            <TextField
              testIdKey={EmailDigestDrawerSelectors.titleFieldKey}
              label={t(`${TRANS_BASE_FIELDS}.title.label`)}
              placeholder={t(`${TRANS_BASE_FIELDS}.title.placeholder`)}
              value={emailDigestStore.drawerFormStore.getValue('title')}
              onChange={value =>
                emailDigestStore.drawerFormStore.setValue('title', value)
              }
              isRequired
              isInvalid={emailDigestStore.drawerFormStore.isInvalid('title')}
              errorMessage={
                emailDigestStore.drawerFormStore.getErrorMessage('title') ??
                undefined
              }
              autoFocus
            />
          </FormRow>

          {/* Email Subject Line */}
          <FormRow
            testIdKey={EmailDigestDrawerSelectors.emailSubjectFieldWrapperKey}
          >
            <TextField
              testIdKey={EmailDigestDrawerSelectors.emailSubjectFieldKey}
              label={t(`${TRANS_BASE_FIELDS}.emailSubject.label`)}
              placeholder={t(`${TRANS_BASE_FIELDS}.emailSubject.placeholder`)}
              value={emailDigestStore.drawerFormStore.getValue('emailSubject')}
              onChange={value =>
                emailDigestStore.drawerFormStore.setValue('emailSubject', value)
              }
              isRequired
              isInvalid={emailDigestStore.drawerFormStore.isInvalid(
                'emailSubject'
              )}
              errorMessage={
                emailDigestStore.drawerFormStore.getErrorMessage(
                  'emailSubject'
                ) ?? undefined
              }
            />
          </FormRow>

          {/* Recipient Emails */}
          <FormRow
            className="grid-cols-1"
            testIdKey={EmailDigestDrawerSelectors.recipientsFieldWrapperKey}
          >
            <TextField
              testIdKey={EmailDigestDrawerSelectors.recipientsFieldKey}
              className="w-full"
              label={
                <TextAndInfoTooltip
                  testIdKey={EmailDigestDrawerSelectors.recipientsFieldKey}
                  label={t(`${TRANS_BASE_FIELDS}.recipients.label`)}
                  tooltip={t(`${TRANS_BASE_FIELDS}.recipients.description`)}
                />
              }
              placeholder={t(`${TRANS_BASE_FIELDS}.recipients.placeholder`)}
              value={emailDigestStore.drawerFormStore.getValue('recipients')}
              onChange={(value: string) =>
                emailDigestStore.drawerFormStore.setValue('recipients', value)
              }
              isRequired
              isInvalid={
                emailDigestStore.drawerFormStore.isInvalid('recipients') ||
                emailDigestStore.drawerHasDeliveryFailure ||
                emailDigestStore.drawerHasBackendError
              }
              errorMessage={
                emailDigestStore.drawerFormStore.getErrorMessage(
                  'recipients'
                ) ?? undefined
              }
              textArea
            />
            <FieldCounter
              testIdKey={EmailDigestDrawerSelectors.recipientsCounterKey}
              current={recipientCount}
              max={recipientMaxEmails}
              unit="emails"
              show={!emailDigestStore.drawerFormStore.isInvalid('recipients')}
              className="mt-1"
            />
          </FormRow>

          {/* Delivery failure alert — shown when last_delivery_status is 'failure' or 'partial_success',
            or when the backend status is 'error' (legacy/system-set error with no delivery record) */}
          {(emailDigestStore.drawerHasDeliveryFailure ||
            emailDigestStore.drawerHasBackendError) && (
            <Alert
              data-testid={EmailDigestDrawerSelectors.errorAlertContainer}
              variant="error"
              icon={<Mail className="h-5 w-5" />}
              header={
                emailDigestStore.drawerHasBackendError &&
                emailDigestStore.drawerFormStore.getValue('organizationIds')
                  .length === 0
                  ? t(
                      `${TRANS_BASE_FIELDS}.errorAlert.deletedOrganizationTitle`
                    )
                  : t(`${TRANS_BASE_FIELDS}.errorAlert.title`)
              }
            >
              {emailDigestStore.drawerDeliveryError
                ? t(`${TRANS_BASE_FIELDS}.errorAlert.failedAddresses`, {
                    addresses: emailDigestStore.drawerDeliveryError
                  })
                : emailDigestStore.drawerHasBackendError &&
                    emailDigestStore.drawerFormStore.getValue('organizationIds')
                      .length === 0
                  ? t(`${TRANS_BASE_FIELDS}.errorAlert.deletedOrganization`)
                  : t(`${TRANS_BASE_FIELDS}.errorAlert.description`)}
            </Alert>
          )}

          {/* Organizations */}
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
              selectedCountLabel={count =>
                tPlural(
                  `${TRANS_BASE_FIELDS}.organizations.selectedCountLabel`,
                  {
                    count
                  }
                )
              }
              totalCountLabel={count =>
                tPlural(`${TRANS_BASE_FIELDS}.organizations.totalCountLabel`, {
                  count
                })
              }
              selectedIds={emailDigestStore.drawerFormStore.getValue(
                'organizationIds'
              )}
              onChange={items => {
                emailDigestStore.drawerFormStore.setValue(
                  'organizationIds',
                  items.map(item => item.id)
                )
              }}
              isInvalid={emailDigestStore.drawerFormStore.isInvalid(
                'organizationIds'
              )}
              errorMessage={emailDigestStore.drawerFormStore.getErrorMessage(
                'organizationIds'
              )}
            />
          </FormRow>

          {/* Status */}
          <FormRow testIdKey={EmailDigestDrawerSelectors.statusFieldWrapperKey}>
            <BasicSelect
              testIdKey={EmailDigestDrawerSelectors.statusFieldKey}
              label={t(`${TRANS_BASE_FIELDS}.status.label`)}
              placeholder={t(`${TRANS_BASE_FIELDS}.status.placeholder`)}
              selectedKey={emailDigestStore.drawerFormStore.getValue('status')}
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
          </FormRow>

          {/* Start On Date */}
          <FormRow
            testIdKey={EmailDigestDrawerSelectors.startOnDateFieldWrapperKey}
          >
            <BasicDatePicker
              testIdKey={EmailDigestDrawerSelectors.startOnDateFieldKey}
              label={t(`${TRANS_BASE_FIELDS}.startOnDate.label`)}
              aria-label={t(`${TRANS_BASE_FIELDS}.startOnDate.label`)}
              value={emailDigestStore.startOnDateAsCalendarDate}
              onChange={value => emailDigestStore.setStartOnDate(value)}
              minValue={emailDigestStore.todayInScheduleTimezone}
              isRequired
              isInvalid={emailDigestStore.drawerFormStore.isInvalid(
                'startOnDate'
              )}
              errorMessage={emailDigestStore.drawerFormStore.getErrorMessage(
                'startOnDate'
              )}
            />
          </FormRow>

          {/* Time and Timezone - Side by Side */}
          <FormRow className="grid-cols-[1fr_2fr]">
            {/* Time */}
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

            {/* Timezone */}
            <div data-testid={EmailDigestDrawerSelectors.timezoneFieldWrapper}>
              <BasicSelect
                testIdKey={EmailDigestDrawerSelectors.timezoneSelectKey}
                label={t(`${TRANS_BASE_FIELDS}.timezone.label`)}
                placeholder={t(`${TRANS_BASE_FIELDS}.timezone.placeholder`)}
                selectedKey={emailDigestStore.drawerFormStore.getValue(
                  'timezone'
                )}
                onSelectionChange={value => {
                  if (typeof value === 'string') {
                    emailDigestStore.drawerFormStore.setValue('timezone', value)
                  }
                }}
                isRequired
                isInvalid={emailDigestStore.drawerFormStore.isInvalid(
                  'timezone'
                )}
                errorMessage={
                  emailDigestStore.drawerFormStore.getErrorMessage(
                    'timezone'
                  ) ?? undefined
                }
              >
                <TimezoneSelectOptions />
              </BasicSelect>
            </div>
          </FormRow>

          {/* Frequency */}
          <FormRow
            testIdKey={EmailDigestDrawerSelectors.frequencyFieldWrapperKey}
          >
            <BasicSelect
              testIdKey={EmailDigestDrawerSelectors.frequencySelectKey}
              label={t(`${TRANS_BASE_FIELDS}.frequency.label`)}
              placeholder={t(`${TRANS_BASE_FIELDS}.frequency.placeholder`)}
              selectedKey={emailDigestStore.drawerFormStore.getValue(
                'frequency'
              )}
              onSelectionChange={value => {
                if (typeof value === 'string') {
                  const prev =
                    emailDigestStore.drawerFormStore.getValue('frequency')
                  emailDigestStore.drawerFormStore.setValue('frequency', value)
                  if (value === 'custom' && prev !== 'custom') {
                    if (scrollRafRef.current !== null) {
                      cancelAnimationFrame(scrollRafRef.current)
                    }
                    // Scroll the custom controls into view. The schedule summary is
                    // in the drawer footer and is always visible, so only the
                    // in-form custom controls need scrolling.
                    scrollRafRef.current = requestAnimationFrame(() => {
                      scrollRafRef.current = null
                      document
                        .querySelector<HTMLDivElement>(
                          `[data-testid="${EmailDigestDrawerSelectors.customDaysWrapper}"]`
                        )
                        ?.scrollIntoView({
                          behavior: 'smooth',
                          block: 'nearest'
                        })
                    })
                  }
                }
              }}
              isRequired
              isInvalid={emailDigestStore.drawerFormStore.isInvalid(
                'frequency'
              )}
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
          </FormRow>

          {/* Custom Days Selector - Only shown when frequency is custom */}
          {emailDigestStore.drawerFormStore.getValue('frequency') ===
            'custom' && (
            <CustomDaysSelector
              emailDigestStore={emailDigestStore}
              isLoading={isLoading}
            />
          )}
        </div>
      </FormContainer>
    </div>
  )
})
