import z from 'zod'
import type { Nullish } from '@/library-common-resources/types/helpers'
import { isDefined } from '@/library-common-resources/utils/predicates'

const closeWindowType = z
  .enum([
    'title',
    'description',
    'success',
    'access_denied',
    'account_activation_disabled',
    'cancel',
    'button'
  ])
  .default('title')
export type CloseWindowType = z.infer<typeof closeWindowType>

/**
 * Ensure the value is a valid CloseWindowType, otherwise return the default.
 */
export function ensureCloseWindowType(
  value?: unknown
): Nullish<CloseWindowType> {
  if (!isDefined(value)) {
    return value
  }

  const result = closeWindowType.safeParse(value)
  return result.success ? result.data : closeWindowType.def.defaultValue
}
