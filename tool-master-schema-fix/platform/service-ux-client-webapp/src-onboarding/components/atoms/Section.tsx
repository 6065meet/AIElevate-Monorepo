import type { HTMLAttributes } from 'react'

/**
 * Semantic section wrapper for onboarding content blocks.
 */
export function Section(
  props: HTMLAttributes<HTMLElement>
): React.ReactElement {
  return <section {...props} />
}
