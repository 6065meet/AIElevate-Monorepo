import type { EmailDigestDomain } from '@/library-common-resources/validators/domains/EmailDigest'
import {
  FREQUENCY_OPTIONS,
  WEEKDAY_SHORT_KEYS
} from '@/src/libs/emailDigest/constants'

export { FREQUENCY_OPTIONS, WEEKDAY_SHORT_KEYS }

/**
 * Shared constants for Email Digest components
 */

/**
 * Maps each scheduler status enum value to its typed translation key.
 * Use this instead of dynamic template-literal key construction so that
 * all status label lookups are type-checked against known translation keys.
 */
export const STATUS_LABEL_KEY_MAP: Record<
  EmailDigestDomain.EmailDigestSchedulerStatusEnum,
  | 'routes.emailDigest.status.active'
  | 'routes.emailDigest.status.inactive'
  | 'routes.emailDigest.status.error'
> = {
  active: 'routes.emailDigest.status.active',
  inactive: 'routes.emailDigest.status.inactive',
  error: 'routes.emailDigest.status.error'
}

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
