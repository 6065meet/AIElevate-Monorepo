import { BotIcon, BugIcon, MoreVerticalIcon } from 'lucide-react'
import type { ReactElement, ReactNode } from 'react'
import React from 'react'
import { expect, within } from 'storybook/test'

const BugIconInstance = <BugIcon data-testid="bug" />
const BotIconInstance = <BotIcon data-testid="bot" />
const MoreVerticalIconInstance = (
  <MoreVerticalIcon data-testid="more-vertical" />
)
export const TEST_ICON_LIST = {
  undefined,
  null: null,
  BotIconInstance,
  BugIconInstance,
  MoreVerticalIconInstance
} as const
export const TEST_ICON_1 = Object.keys(TEST_ICON_LIST)[2]
export const TEST_ICON_2 = Object.keys(TEST_ICON_LIST)[3]
export const TEST_ICON_LIST_LABELS = {
  // 'labels' maps option values to string labels
  undefined: 'undefined',
  null: 'Null',
  BugIconInstance: '<BugIcon />',
  BotIconInstance: '<BotIcon />',
  MoreVerticalIconInstance: '<MoreVerticalIcon />'
} as const

const getElementWithinContainer = (
  container: HTMLElement,
  element: ReactElement
) => {
  const canvas = within(container)
  const props = element.props as any
  const testId = props['data-testid'] as string
  if (testId) return canvas.queryByTestId(testId)
  return null
}
export const expectIconIsWithinContainer = (
  message: string,
  container: HTMLElement,
  icon: string | React.ReactNode
) => {
  if (!icon) throw new Error('Icon is not defined')
  if (React.isValidElement(icon)) {
    // check if the icon is rendered
    expect(getElementWithinContainer(container, icon), message).toBeTruthy()
  } else {
    expect(icon.toString(), message).toBeInTheDocument()
  }
}
