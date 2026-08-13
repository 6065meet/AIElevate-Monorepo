// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AlertSelectors } from '@/service-design-system/selectors/components/Alert'
import { Alert } from './Alert'

describe('Alert', () => {
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => {
      root.unmount()
    })

    container.remove()
  })

  it('keeps dismissable success alerts on the forced light theme and avoids a dark-mode icon override', () => {
    const onDismiss = vi.fn()

    act(() => {
      root.render(
        <Alert variant="success" isDismissable onDismiss={onDismiss}>
          Alert content
        </Alert>
      )
    })

    const alert = container.querySelector(
      `[data-testid="${AlertSelectors.container}"]`
    ) as HTMLElement | null
    const dismissButton = container.querySelector(
      `[data-testid="${AlertSelectors.dismissButton}"]`
    ) as HTMLButtonElement | null
    const dismissIcon = dismissButton?.querySelector('svg')

    // Alerts follow the active mode since the Banner retarget (D2) — no
    // forced-light data-theme pinning.
    expect(alert?.getAttribute('data-theme')).toBeNull()
    expect(alert?.className).toContain('bg-token-success-bg')
    expect(dismissButton?.getAttribute('aria-label')).toBe('Dismiss alert')
    expect(dismissButton?.textContent).toContain('Dismiss alert')
    expect(dismissIcon).toBeTruthy()
    expect(dismissIcon?.getAttribute('class') ?? '').not.toContain(
      'dark:text-white'
    )

    act(() => {
      dismissButton?.click()
    })

    expect(onDismiss).toHaveBeenCalledTimes(1)
  })
})
