// @vitest-environment jsdom

import { getByRole } from '@testing-library/dom'
import { act, type ReactNode, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { PositionableLabel } from './PositionableLabel'

const INLINE_LABEL_TEST_ID = 'inline-label'
const PORTAL_LABEL_TEST_ID = 'portal-label'
const REQUIRED_INDICATOR_TEST_ID = 'required-indicator'

const getByTestId = (container: ParentNode, testId: string): HTMLElement => {
  const element = container.querySelector(
    `[data-testid="${testId}"]`
  ) as HTMLElement | null

  if (!element) {
    throw new Error(`Unable to find element with test id: ${testId}`)
  }

  return element
}

const clickElement = (element: HTMLElement) => {
  act(() => {
    element.click()
  })
}

const RequiredLabel = ({ text }: { text: string }) => (
  <>
    <span>{text}</span>
    <span data-testid={REQUIRED_INDICATOR_TEST_ID} aria-hidden="true">
      *
    </span>
  </>
)

const FocusHarness = ({
  labelPortalTarget,
  labelTestId
}: {
  labelPortalTarget?: Element | null
  labelTestId: string
}) => (
  <div>
    <PositionableLabel
      label="Email"
      htmlFor="focus-control"
      onLabelClick={() => {
        const control = document.getElementById('focus-control')

        if (control instanceof HTMLElement) {
          control.focus()
        }
      }}
      labelPortalTarget={labelPortalTarget}
      testId={labelTestId}
    />
    <input id="focus-control" />
  </div>
)

const OpenHarness = ({
  labelPortalTarget,
  labelTestId
}: {
  labelPortalTarget?: Element | null
  labelTestId: string
}) => {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <div>
      <PositionableLabel
        label="Status"
        htmlFor="open-control"
        onLabelClick={() => {
          const control = document.getElementById('open-control')

          if (control instanceof HTMLElement) {
            control.click()
          }
        }}
        labelPortalTarget={labelPortalTarget}
        testId={labelTestId}
      />

      <button type="button" id="open-control" onClick={() => setIsOpen(true)}>
        Open control
      </button>

      <div data-testid="open-state">{isOpen ? 'open' : 'closed'}</div>
    </div>
  )
}

const RequiredLabelHarness = ({
  labelPortalTarget,
  labelTestId
}: {
  labelPortalTarget?: Element | null
  labelTestId: string
}) => {
  const label: ReactNode = <RequiredLabel text="Email" />

  return (
    <div>
      <PositionableLabel
        label={label}
        htmlFor="required-control"
        labelPortalTarget={labelPortalTarget}
        testId={labelTestId}
      />

      <input id="required-control" />
    </div>
  )
}

describe('PositionableLabel', () => {
  let container: HTMLDivElement
  let portalContainer: HTMLDivElement
  let root: Root

  const renderComponent = (component: ReactNode) => {
    act(() => {
      root.render(component)
    })
  }

  beforeEach(() => {
    container = document.createElement('div')
    portalContainer = document.createElement('div')

    document.body.appendChild(container)
    document.body.appendChild(portalContainer)

    root = createRoot(container)
  })

  afterEach(() => {
    act(() => {
      root.unmount()
    })

    container.remove()
    portalContainer.remove()
  })

  it('focuses the associated control when the inline label is clicked', () => {
    renderComponent(<FocusHarness labelTestId={INLINE_LABEL_TEST_ID} />)

    const label = getByTestId(container, INLINE_LABEL_TEST_ID)
    const input = container.querySelector('#focus-control') as HTMLInputElement

    clickElement(label)

    expect(document.activeElement).toBe(input)
  })

  it('focuses the associated control when the portal label is clicked', () => {
    renderComponent(
      <FocusHarness
        labelPortalTarget={portalContainer}
        labelTestId={PORTAL_LABEL_TEST_ID}
      />
    )

    const label = getByTestId(portalContainer, PORTAL_LABEL_TEST_ID)
    const input = container.querySelector('#focus-control') as HTMLInputElement

    clickElement(label)

    expect(document.activeElement).toBe(input)
    expect(
      container.querySelector(`[data-testid="${PORTAL_LABEL_TEST_ID}"]`)
    ).toBeNull()
  })

  it('opens the associated control when the inline label is clicked', () => {
    renderComponent(<OpenHarness labelTestId={INLINE_LABEL_TEST_ID} />)

    const label = getByTestId(container, INLINE_LABEL_TEST_ID)

    clickElement(label)

    expect(getByTestId(container, 'open-state').textContent).toBe('open')
  })

  it('opens the associated control when the portal label is clicked', () => {
    renderComponent(
      <OpenHarness
        labelPortalTarget={portalContainer}
        labelTestId={PORTAL_LABEL_TEST_ID}
      />
    )

    const label = getByTestId(portalContainer, PORTAL_LABEL_TEST_ID)

    clickElement(label)

    expect(getByTestId(container, 'open-state').textContent).toBe('open')
    expect(
      container.querySelector(`[data-testid="${PORTAL_LABEL_TEST_ID}"]`)
    ).toBeNull()
  })

  it('renders required indicator and computes accessible name in inline mode', () => {
    renderComponent(<RequiredLabelHarness labelTestId={INLINE_LABEL_TEST_ID} />)

    const input = container.querySelector(
      '#required-control'
    ) as HTMLInputElement
    const elementByAccessibleName = getByRole(document.body, 'textbox', {
      name: 'Email'
    })

    expect(elementByAccessibleName).toBe(input)
    expect(getByTestId(container, REQUIRED_INDICATOR_TEST_ID)).toBeTruthy()
    expect(getByTestId(container, INLINE_LABEL_TEST_ID)).toBeTruthy()
  })

  it('renders required indicator and computes accessible name in portal mode', () => {
    renderComponent(
      <RequiredLabelHarness
        labelPortalTarget={portalContainer}
        labelTestId={PORTAL_LABEL_TEST_ID}
      />
    )

    const input = container.querySelector(
      '#required-control'
    ) as HTMLInputElement
    const elementByAccessibleName = getByRole(document.body, 'textbox', {
      name: 'Email'
    })

    expect(elementByAccessibleName).toBe(input)
    expect(
      getByTestId(portalContainer, REQUIRED_INDICATOR_TEST_ID)
    ).toBeTruthy()
    expect(getByTestId(portalContainer, PORTAL_LABEL_TEST_ID)).toBeTruthy()
    expect(
      container.querySelector(`[data-testid="${PORTAL_LABEL_TEST_ID}"]`)
    ).toBeNull()
  })
})
