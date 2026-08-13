import { isDefined } from '@/service-design-system/lib/predicates'

/**
 * Props object that may contain identifiable keys
 */
export type PropsWithIdentifiers = {
  'aria-label'?: string
  name?: string
  id?: string
  value?: string | number | number[] | unknown
  [key: string]: unknown
}

/**
 * Extract a test ID key from component props using a priority fallback chain.
 * Priority: testIdKey override > aria-label > name > id > value
 *
 * @param testIdKey - Optional explicit override for the test ID key
 * @param props - Props object to extract identifiers from
 *
 * @example
 * getTestIdKey('custom-key', { 'aria-label': 'Save changes' })
 * // => 'custom-key'
 *
 * getTestIdKey(undefined, { 'aria-label': 'Save changes', name: 'saveBtn' })
 * // => 'Save changes'
 *
 * getTestIdKey(undefined, { name: 'email', id: 'user-email' })
 * // => 'email'
 *
 * getTestIdKey(undefined, { id: 'submit-btn' })
 * // => 'submit-btn'
 *
 * getTestIdKey(undefined, {})
 * // => undefined
 */
export function getTestIdKey(
  testIdKey: string | undefined,
  props: PropsWithIdentifiers
): string | undefined
export function getTestIdKey(props: PropsWithIdentifiers): string | undefined
export function getTestIdKey(
  testIdKeyOrProps: string | undefined | PropsWithIdentifiers,
  maybeProps?: PropsWithIdentifiers
): string | undefined {
  // Handle overloaded signatures
  let testIdKey: string | undefined
  let props: PropsWithIdentifiers

  if (typeof testIdKeyOrProps === 'string' || testIdKeyOrProps === undefined) {
    testIdKey = testIdKeyOrProps
    props = maybeProps || {}
  } else {
    testIdKey = undefined
    props = testIdKeyOrProps
  }

  // Priority: explicit testIdKey > aria-label > name > id > value
  if (isDefined(testIdKey)) return testIdKey
  if (props['aria-label']) return String(props['aria-label'])
  if (props.name) return String(props.name)
  if (props.id) return String(props.id)
  if (isDefined(props.value)) {
    // Handle array values (e.g., multi-range sliders)
    if (Array.isArray(props.value)) {
      return props.value.join(',')
    }
    return String(props.value)
  }
  return undefined
}
