import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import {
  BasicSelect,
  Button,
  ListBoxItem,
  Paragraph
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

  // Get translated labels directly from store
  const monthlyDayOfMonthLabel =
    emailDigestStore.drawerCustomMonthlyDayOfMonthLabel
  const monthlyDayOfWeekLabel =
    emailDigestStore.drawerCustomMonthlyDayOfWeekLabel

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
            className="text-sm font-normal"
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
              className="text-sm whitespace-nowrap"
              id="custom-days-label"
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
