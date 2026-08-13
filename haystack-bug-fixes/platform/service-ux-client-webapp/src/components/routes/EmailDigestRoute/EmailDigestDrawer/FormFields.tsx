import { parseDate } from '@internationalized/date'
import { Mail } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useEffect, useRef } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import {
  Alert,
  BasicDatePicker,
  BasicSelect,
  BasicTag,
  BasicTagGroup,
  ListBoxItem,
  TextField
} from '@/service-design-system'
import { TextAndInfoTooltip } from '@/src/components/common/TextAndInfoTooltip'
import { FieldCounter } from '@/src/components/ui/FieldCounter'
import { useStores } from '@/src/hooks/useStores'
import type { EmailDigestStore } from '@/src/stores/EmailDigestStore'
import { FREQUENCY_OPTIONS } from '../constants'
import { CustomDaysSelector } from './CustomDaysSelector'
import { TimezoneSelectOptions } from './TimezoneSelectOptions'

const EmailDigestDrawerSelectors =
  TestSelectors.webapp.EmailDigestDrawerSelectors

const TRANS_BASE = 'routes.emailDigest.drawer' as const
const TRANS_BASE_FIELDS = `${TRANS_BASE}.fields` as const

interface FormFieldsProps {
  emailDigestStore: EmailDigestStore
}

export const FormFields = observer(function FormFields({
  emailDigestStore
}: FormFieldsProps) {
  const { rootStore } = useStores()
  const { t, tUnsafe } = rootStore.i18nHelpers
  const scrollContainerRef = useRef<HTMLDivElement>(null)

  // Use centralized recipient count from store (matches parsing/validation logic)
  const recipientCount = emailDigestStore.drawerRecipientsCount
  const recipientMaxEmails = emailDigestStore.drawerMaxRecipients

  // Auto-scroll to bottom when the user actively selects custom frequency
  useEffect(() => {
    if (
      emailDigestStore.drawerShouldScrollToCustom &&
      scrollContainerRef.current
    ) {
      // Using requestAnimationFrame ensures the CustomDaysSelector is fully rendered
      // before calculating scroll position, preventing scroll to the wrong location
      const rafId = requestAnimationFrame(() => {
        scrollContainerRef.current?.scrollTo({
          top: scrollContainerRef.current.scrollHeight,
          behavior: 'smooth'
        })
        emailDigestStore.clearDrawerScrollToCustom()
      })

      return () => cancelAnimationFrame(rafId)
    }
  }, [emailDigestStore.drawerShouldScrollToCustom])

  return (
    <div
      ref={scrollContainerRef}
      className="flex-1 overflow-y-auto overflow-x-hidden px-6 py-6"
      data-testid={EmailDigestDrawerSelectors.content}
    >
      <div className="space-y-6">
        {/* Title */}
        <div data-testid={EmailDigestDrawerSelectors.titleFieldWrapper}>
          <TextField
            testIdKey={EmailDigestDrawerSelectors.titleFieldKey}
            label={t(`${TRANS_BASE_FIELDS}.title.label`)}
            placeholder={t(`${TRANS_BASE_FIELDS}.title.placeholder`)}
            value={emailDigestStore.drawerTitle}
            onChange={value => emailDigestStore.setDrawerTitle(value)}
            isRequired
            isDisabled={emailDigestStore.drawerIsSaving}
            isInvalid={emailDigestStore.hasDrawerFieldError('title')}
            errorMessage={emailDigestStore.getDrawerFieldError('title')}
            autoFocus
          />
        </div>

        {/* Email Subject Line */}
        <div data-testid={EmailDigestDrawerSelectors.emailSubjectFieldWrapper}>
          <TextField
            testIdKey={EmailDigestDrawerSelectors.emailSubjectFieldKey}
            label={t(`${TRANS_BASE_FIELDS}.emailSubject.label`)}
            placeholder={t(`${TRANS_BASE_FIELDS}.emailSubject.placeholder`)}
            value={emailDigestStore.drawerEmailSubject}
            onChange={value => emailDigestStore.setDrawerEmailSubject(value)}
            isRequired
            isDisabled={emailDigestStore.drawerIsSaving}
            isInvalid={emailDigestStore.hasDrawerFieldError('emailSubject')}
            errorMessage={emailDigestStore.getDrawerFieldError('emailSubject')}
          />
        </div>

        {/* Recipient Emails */}
        <div data-testid={EmailDigestDrawerSelectors.recipientsFieldWrapper}>
          <TextField
            testIdKey={EmailDigestDrawerSelectors.recipientsFieldKey}
            label={
              <TextAndInfoTooltip
                testIdKey={EmailDigestDrawerSelectors.recipientsFieldKey}
                label={t(`${TRANS_BASE_FIELDS}.recipients.label`)}
                tooltip={t(`${TRANS_BASE_FIELDS}.recipients.description`)}
              />
            }
            placeholder={t(`${TRANS_BASE_FIELDS}.recipients.placeholder`)}
            value={emailDigestStore.drawerRecipients}
            onChange={(value: string) =>
              emailDigestStore.setDrawerRecipients(value)
            }
            isRequired
            isDisabled={emailDigestStore.drawerIsSaving}
            isInvalid={emailDigestStore.hasDrawerFieldError('recipients')}
            errorMessage={emailDigestStore.getDrawerFieldError('recipients')}
            textArea
          />
          <FieldCounter
            testIdKey={EmailDigestDrawerSelectors.recipientsCounterKey}
            current={recipientCount}
            max={recipientMaxEmails}
            unit="emails"
            show={!emailDigestStore.hasDrawerFieldError('recipients')}
            className="mt-1"
          />
        </div>

        {/* Error Status Alert - shown when backend status is 'error' */}
        {emailDigestStore.drawerHasBackendError && (
          <Alert
            data-testid={EmailDigestDrawerSelectors.errorAlertContainer}
            variant="error"
            icon={<Mail className="h-5 w-5" />}
            header={tUnsafe(`${TRANS_BASE_FIELDS}.errorAlert.title`)}
          >
            {tUnsafe(`${TRANS_BASE_FIELDS}.errorAlert.description`)}
          </Alert>
        )}

        {/* Status */}
        <div data-testid={EmailDigestDrawerSelectors.statusFieldWrapper}>
          <BasicSelect
            testIdKey={EmailDigestDrawerSelectors.statusFieldKey}
            label={t(`${TRANS_BASE_FIELDS}.status.label`)}
            placeholder="Select status"
            selectedKey={emailDigestStore.drawerStatus}
            onSelectionChange={value => {
              if (
                typeof value === 'string' &&
                (value === 'active' || value === 'inactive')
              ) {
                emailDigestStore.setDrawerStatus(value)
              }
            }}
            isRequired
            isDisabled={emailDigestStore.drawerIsSaving}
            isInvalid={emailDigestStore.hasDrawerFieldError('status')}
            errorMessage={emailDigestStore.getDrawerFieldError('status')}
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
        </div>

        {/* Start On Date */}
        <div data-testid={EmailDigestDrawerSelectors.startOnDateFieldWrapper}>
          <BasicDatePicker
            testIdKey={EmailDigestDrawerSelectors.startOnDateFieldKey}
            label={t(`${TRANS_BASE_FIELDS}.startOnDate.label`)}
            aria-label={t(`${TRANS_BASE_FIELDS}.startOnDate.label`)}
            value={
              emailDigestStore.drawerStartOnDate
                ? parseDate(emailDigestStore.drawerStartOnDate)
                : null
            }
            onChange={value =>
              emailDigestStore.setDrawerStartOnDate(
                value ? value.toString() : null
              )
            }
            isRequired
            isDisabled={emailDigestStore.drawerIsSaving}
            isInvalid={emailDigestStore.hasDrawerFieldError('startOnDate')}
            errorMessage={emailDigestStore.getDrawerFieldError('startOnDate')}
          />
        </div>

        {/* Time and Timezone - Side by Side */}
        <div className="grid grid-cols-[1fr_2fr] gap-4">
          {/* Time */}
          <div data-testid={EmailDigestDrawerSelectors.timeFieldWrapper}>
            <BasicSelect
              testIdKey={EmailDigestDrawerSelectors.timeFieldKey}
              label={t(`${TRANS_BASE_FIELDS}.time.label`)}
              placeholder={t(`${TRANS_BASE_FIELDS}.time.placeholder`)}
              selectedKey={emailDigestStore.drawerTime}
              onSelectionChange={value => {
                if (typeof value === 'string') {
                  emailDigestStore.setDrawerTime(value)
                }
              }}
              isRequired
              isDisabled={emailDigestStore.drawerIsSaving}
              isInvalid={emailDigestStore.hasDrawerFieldError('time')}
              errorMessage={emailDigestStore.getDrawerFieldError('time')}
            >
              {emailDigestStore.timeOptions.map(option => (
                <ListBoxItem key={option.value} id={option.value}>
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
              selectedKey={emailDigestStore.drawerTimezone}
              onSelectionChange={value => {
                if (typeof value === 'string') {
                  emailDigestStore.setDrawerTimezone(value)
                }
              }}
              isRequired
              isDisabled={emailDigestStore.drawerIsSaving}
              isInvalid={emailDigestStore.hasDrawerFieldError('timezone')}
              errorMessage={emailDigestStore.getDrawerFieldError('timezone')}
            >
              <TimezoneSelectOptions />
            </BasicSelect>
          </div>
        </div>

        {/* Frequency */}
        <div data-testid={EmailDigestDrawerSelectors.frequencyFieldWrapper}>
          <BasicSelect
            testIdKey={EmailDigestDrawerSelectors.frequencySelectKey}
            label={t(`${TRANS_BASE_FIELDS}.frequency.label`)}
            placeholder={t(`${TRANS_BASE_FIELDS}.frequency.placeholder`)}
            selectedKey={emailDigestStore.drawerFrequency}
            onSelectionChange={value => {
              if (typeof value === 'string') {
                emailDigestStore.setDrawerFrequency(value)
              }
            }}
            isRequired
            isDisabled={emailDigestStore.drawerIsSaving}
            isInvalid={emailDigestStore.hasDrawerFieldError('frequency')}
            errorMessage={emailDigestStore.getDrawerFieldError('frequency')}
          >
            {FREQUENCY_OPTIONS.map(option => (
              <ListBoxItem key={option.value} id={option.value}>
                {t(option.labelKey)}
              </ListBoxItem>
            ))}
          </BasicSelect>
        </div>

        {/* Custom Days Selector - Only shown when frequency is custom */}
        {emailDigestStore.drawerFrequency === 'custom' && (
          <CustomDaysSelector emailDigestStore={emailDigestStore} />
        )}
      </div>
    </div>
  )
})
