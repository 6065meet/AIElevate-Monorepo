import { EmailDigestDomain } from '@/library-common-resources/validators/domains/EmailDigest'

/**
 * Translation key shape for a frequency value.
 * The template-literal type ensures the key namespace matches the domain enum —
 * TypeScript will error here if a new enum member lacks a corresponding key.
 * Note: translation.json still needs a matching entry for any new value.
 */
export type FrequencyTranslationKey =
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

/**
 * Short weekday abbreviations mapped by their numeric value (0 = Sunday, 1 = Monday, etc.)
 * These are typed translation keys for display in tags/labels.
 * Actual translations are in translation.json under routes.emailDigest.weekdays.short.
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
