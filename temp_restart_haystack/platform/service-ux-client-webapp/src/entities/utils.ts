import { isNotEmptyString } from '@/library-common-resources/utils/predicates'
export const MISSING_FROM_SOURCE_VALUE = 'missing_from_source'

/**
 * Type guard that returns true when `id` is a valid patient ID string.
 */
export function isValidPatientId(id: unknown): id is string {
  return (
    typeof id === 'string' &&
    isNotEmptyString(id) &&
    id !== MISSING_FROM_SOURCE_VALUE
  )
}
