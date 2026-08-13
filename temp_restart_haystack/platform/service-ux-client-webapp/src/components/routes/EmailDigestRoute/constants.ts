import { EmailDigestDomain } from '@/library-common-resources/validators/domains/EmailDigest'

/**
 * Shared constants for Email Digest components
 */

/**
 * Short weekday abbreviations mapped by their numeric value (0 = Sunday, 1 = Monday, etc.)
 * Note: These are translation keys for UI display in tags/labels.
 * Actual translations are in translation.json under routes.emailDigest.weekdays.short
 */
export const WEEKDAY_SHORT_KEYS = [
  'routes.emailDigest.weekdays.short.sun',
  'routes.emailDigest.weekdays.short.mon',
  'routes.emailDigest.weekdays.short.tue',
  'routes.emailDigest.weekdays.short.wed',
  'routes.emailDigest.weekdays.short.thu',
  'routes.emailDigest.weekdays.short.fri',
  'routes.emailDigest.weekdays.short.sat'
] as const

/**
 * Full weekday names for accessibility labels
 * These are translation keys for full weekday names
 */
export const WEEKDAY_FULL_KEYS = [
  'routes.emailDigest.weekdays.full.sunday',
  'routes.emailDigest.weekdays.full.monday',
  'routes.emailDigest.weekdays.full.tuesday',
  'routes.emailDigest.weekdays.full.wednesday',
  'routes.emailDigest.weekdays.full.thursday',
  'routes.emailDigest.weekdays.full.friday',
  'routes.emailDigest.weekdays.full.saturday'
] as const

/**
 * Weekday data for custom frequency selector (starts with Monday, ends with Sunday)
 * Uses translation keys for labels
 */
export const WEEKDAYS_SELECTOR = [
  {
    value: 1,
    labelShortKey: WEEKDAY_SHORT_KEYS[1],
    labelFullKey: WEEKDAY_FULL_KEYS[1]
  },
  {
    value: 2,
    labelShortKey: WEEKDAY_SHORT_KEYS[2],
    labelFullKey: WEEKDAY_FULL_KEYS[2]
  },
  {
    value: 3,
    labelShortKey: WEEKDAY_SHORT_KEYS[3],
    labelFullKey: WEEKDAY_FULL_KEYS[3]
  },
  {
    value: 4,
    labelShortKey: WEEKDAY_SHORT_KEYS[4],
    labelFullKey: WEEKDAY_FULL_KEYS[4]
  },
  {
    value: 5,
    labelShortKey: WEEKDAY_SHORT_KEYS[5],
    labelFullKey: WEEKDAY_FULL_KEYS[5]
  },
  {
    value: 6,
    labelShortKey: WEEKDAY_SHORT_KEYS[6],
    labelFullKey: WEEKDAY_FULL_KEYS[6]
  },
  {
    value: 0,
    labelShortKey: WEEKDAY_SHORT_KEYS[0],
    labelFullKey: WEEKDAY_FULL_KEYS[0]
  }
] as const

/**
 * Translation key shape for a frequency value.
 * The template-literal type ensures the key namespace matches the domain enum —
 * TypeScript will error here if a new enum member lacks a corresponding key.
 * Note: translation.json still needs a matching entry for any new value.
 */
type FrequencyTranslationKey =
  `routes.emailDigest.frequency.${EmailDigestDomain.EmailDigestSchedulerFrequencyEnum}`

/**
 * Available frequency options for email digest schedules.
 * Derived at runtime from the Zod enum's `.options` array so that new enum
 * members are automatically included here without any manual list updates.
 * The only remaining manual step is adding the matching translation key.
 */
export const FREQUENCY_OPTIONS =
  EmailDigestDomain.validators.EmailDigestSchedulerFrequencyEnum.options.map(
    (
      value
    ): {
      value: EmailDigestDomain.EmailDigestSchedulerFrequencyEnum
      labelKey: FrequencyTranslationKey
    } => ({
      value,
      labelKey: `routes.emailDigest.frequency.${value}`
    })
  ) satisfies ReadonlyArray<{
    value: EmailDigestDomain.EmailDigestSchedulerFrequencyEnum
    labelKey: FrequencyTranslationKey
  }>
