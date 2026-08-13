import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import {
  BasicSelect,
  Button,
  ListBoxItem,
  Paragraph,
  TextField,
  useFormContext
} from '@/service-design-system'
import { useStores } from '@/src/hooks/useStores'
import type { EmailDigestStore } from '@/src/stores/EmailDigestStore'
import { WEEKDAYS_SELECTOR } from '../constants'
import { isCustomMonthlyPattern, isCustomUnit } from '../utils/typeGuards'

const EmailDigestDrawerSelectors =
  TestSelectors.webapp.EmailDigestDrawerSelectors

const TRANS_BASE = 'routes.emailDigest.drawer.fields.custom' as const

/**
 * Maximum number of intervals for custom frequency (weeks or months)
 * Can be configured based on business requirements
 */
const MAX_CUSTOM_INTERVALS = 12

const INTERVAL_OPTIONS = Array.from(
  { length: MAX_CUSTOM_INTERVALS },
  (_, i) => ({
    value: i + 1,
    label: String(i + 1)
  })
)

interface CustomDaysSelectorProps {
  emailDigestStore: EmailDigestStore
  isLoading?: boolean
}

export const CustomDaysSelector = observer(function CustomDaysSelector({
  emailDigestStore,
  isLoading = false
}: CustomDaysSelectorProps) {
  const { rootStore } = useStores()
  const { t, tPlural } = rootStore.i18nHelpers
  const formContext = useFormContext()
  const selectedDays = emailDigestStore.drawerFormStore.getValue('customDays')
  const customInterval =
    emailDigestStore.drawerFormStore.getValue('customInterval')
  const customUnit = emailDigestStore.drawerFormStore.getValue('customUnit')
  const customMonthlyPattern = emailDigestStore.drawerFormStore.getValue(
    'customMonthlyPattern'
  )
  const isSaving = emailDigestStore.drawerIsSaving

  const showDayButtons = customUnit === 'week'
  const showMonthlyPattern = customUnit === 'month'
  const isStaticReadOnly =
    formContext?.isReadOnly && formContext.readOnlyMode === 'static'

  // Get translated labels directly from store
  const monthlyDayOfMonthLabel =
    emailDigestStore.drawerCustomMonthlyDayOfMonthLabel
  const monthlyDayOfWeekLabel =
    emailDigestStore.drawerCustomMonthlyDayOfWeekLabel

  const customUnitLabel =
    customUnit === 'month'
      ? tPlural(`${TRANS_BASE}.unit.month`, {
          count: customInterval
        })
      : customUnit === 'week'
        ? tPlural(`${TRANS_BASE}.unit.week`, {
            count: customInterval
          })
        : undefined

  const selectedDayLabels = WEEKDAYS_SELECTOR.filter(day =>
    selectedDays.includes(day.value)
  )
    .map(day => t(day.labelFullKey))
    .join(', ')

  const selectedMonthlyPatternLabel =
    customMonthlyPattern === 'dayOfWeek'
      ? monthlyDayOfWeekLabel
      : monthlyDayOfMonthLabel

  // Static read-only cannot reuse the inline selects/buttons layout because
  // those controls either lose their visible labels or remain interactive.
  if (isStaticReadOnly) {
    return (
      <div
        className="border-l-4 border-gray-300 pl-4"
        data-testid={EmailDigestDrawerSelectors.customDaysWrapper}
      >
        <div className="space-y-3">
          <TextField
            label={t(`${TRANS_BASE}.repeatsEvery`)}
            value={
              customUnitLabel
                ? `${customInterval} ${customUnitLabel}`
                : String(customInterval)
            }
            isReadOnly
            readOnlyMode="static"
            testIdKey={EmailDigestDrawerSelectors.customIntervalSelectKey}
          />

          {showDayButtons && selectedDayLabels && (
            <div data-testid={EmailDigestDrawerSelectors.customDaysButtons}>
              <TextField
                label={t(`${TRANS_BASE}.on`)}
                value={selectedDayLabels}
                isReadOnly
                readOnlyMode="static"
              />
            </div>
          )}

          {showMonthlyPattern && selectedMonthlyPatternLabel && (
            <TextField
              label={t(`${TRANS_BASE}.monthlyPatternLabel`)}
              value={selectedMonthlyPatternLabel}
              isReadOnly
              readOnlyMode="static"
              testIdKey={
                EmailDigestDrawerSelectors.customMonthlyPatternSelectKey
              }
            />
          )}
        </div>
      </div>
    )
  }

  return (
    <div
      className="border-l-4 border-gray-300 pl-4"
      data-testid={EmailDigestDrawerSelectors.customDaysWrapper}
    >
      <fieldset
        className="space-y-3"
        aria-label={t(`${TRANS_BASE}.repeatsEvery`)}
      >
        <legend className="sr-only">{t(`${TRANS_BASE}.repeatsEvery`)}</legend>
        <div className="flex items-center gap-2">
          <Paragraph
            testIdKey={EmailDigestDrawerSelectors.customRepeatsEveryLabelKey}
            variant="sub-text"
          >
            {t(`${TRANS_BASE}.repeatsEvery`)}
          </Paragraph>
          <BasicSelect
            testIdKey={EmailDigestDrawerSelectors.customIntervalSelectKey}
            selectedKey={String(customInterval)}
            onSelectionChange={value => {
              if (typeof value === 'string') {
                emailDigestStore.drawerFormStore.setValue(
                  'customInterval',
                  Number(value)
                )
              }
            }}
            isLoading={isLoading}
            isDisabled={isSaving || isLoading}
            aria-label={t(`${TRANS_BASE}.intervalLabel`)}
            className="w-20"
          >
            {INTERVAL_OPTIONS.map(option => (
              <ListBoxItem key={option.value} id={String(option.value)}>
                {option.label}
              </ListBoxItem>
            ))}
          </BasicSelect>
          <BasicSelect
            testIdKey={EmailDigestDrawerSelectors.customUnitSelectKey}
            selectedKey={customUnit}
            onSelectionChange={value => {
              if (typeof value === 'string' && isCustomUnit(value)) {
                emailDigestStore.setDrawerCustomUnit(value)
              }
            }}
            isLoading={isLoading}
            isDisabled={isSaving || isLoading}
            aria-label={t(`${TRANS_BASE}.unitLabel`)}
            className="w-32"
          >
            <ListBoxItem id="week">
              {tPlural(`${TRANS_BASE}.unit.week`, {
                count: customInterval
              })}
            </ListBoxItem>
            <ListBoxItem id="month">
              {tPlural(`${TRANS_BASE}.unit.month`, {
                count: customInterval
              })}
            </ListBoxItem>
          </BasicSelect>
        </div>

        {showDayButtons && (
          <div className="flex items-center gap-3">
            <Paragraph
              testIdKey={EmailDigestDrawerSelectors.customOnLabelKey}
              noWrap
              id="custom-days-label"
              variant="sub-text"
            >
              {t(`${TRANS_BASE}.on`)}
            </Paragraph>
            <fieldset
              aria-labelledby="custom-days-label"
              className="grid grid-cols-7 gap-2 flex-1"
              data-testid={EmailDigestDrawerSelectors.customDaysButtons}
            >
              {WEEKDAYS_SELECTOR.map(day => {
                const isSelected = selectedDays.includes(day.value)
                return (
                  <Button
                    key={day.value}
                    testIdKey={`${EmailDigestDrawerSelectors.customDayButtonKey}-${day.value}`}
                    variant={isSelected ? 'secondary' : 'outline'}
                    onClick={() =>
                      emailDigestStore.toggleDrawerCustomDay(day.value)
                    }
                    isDisabled={isSaving || isLoading}
                    aria-label={t(day.labelFullKey)}
                    aria-pressed={isSelected}
                  >
                    {t(day.labelShortKey)}
                  </Button>
                )
              })}
            </fieldset>
          </div>
        )}

        {showMonthlyPattern &&
          monthlyDayOfMonthLabel &&
          monthlyDayOfWeekLabel && (
            <div className="flex items-start gap-3">
              <BasicSelect
                testIdKey={
                  EmailDigestDrawerSelectors.customMonthlyPatternSelectKey
                }
                selectedKey={customMonthlyPattern}
                onSelectionChange={value => {
                  if (
                    typeof value === 'string' &&
                    isCustomMonthlyPattern(value)
                  ) {
                    emailDigestStore.drawerFormStore.setValue(
                      'customMonthlyPattern',
                      value
                    )
                  }
                }}
                isLoading={isLoading}
                isDisabled={isSaving || isLoading}
                aria-label={t(`${TRANS_BASE}.monthlyPatternLabel`)}
                className="flex-1"
              >
                <ListBoxItem id="dayOfMonth">
                  {monthlyDayOfMonthLabel}
                </ListBoxItem>
                <ListBoxItem id="dayOfWeek">
                  {monthlyDayOfWeekLabel}
                </ListBoxItem>
              </BasicSelect>
            </div>
          )}
      </fieldset>
    </div>
  )
})
