import type { ReactNode } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'

type DashboardWidgetContentProps = {
  /** Content to display */
  children: ReactNode
  /** Mode of display - affects data-testid-key */
  mode: 'print' | 'dashboard'
}

/**
 * Shared wrapper component for dashboard widget content.
 * Provides consistent layout and test selectors for both print and dashboard modes.
 */
export const DashboardWidgetContent = ({
  children,
  mode
}: DashboardWidgetContentProps) => {
  return (
    <div
      className="flex flex-col gap-4"
      data-testid={
        TestSelectors.webapp.DashboardWidgetContentSelectors.container
      }
      data-testid-key={TestSelectors.helpers.formatTestIdKey(
        TestSelectors.webapp.DashboardWidgetContentSelectors.containerKeyFormat,
        { mode }
      )}
    >
      {children}
    </div>
  )
}
