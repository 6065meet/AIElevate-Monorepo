import type { ReactNode } from 'react'
import { Grid } from '@/service-design-system/components/current/layout/Grid'
import { ActionMenu } from './ActionMenu'
import { ActionMenuItem } from './ActionMenuItem'
import type { ActionMenuCellRendererParams, ActionsMenuItem } from './types'

export interface ActionMenuCellRendererProps<TData = unknown> {
  params: ActionMenuCellRendererParams<TData>
  menuItems: ActionsMenuItem<TData>[]
  testId?: string
  testIdKey?: string
  menuTestIdKey?: string
  menuTooltipContent?: ReactNode
}

function resolveRowCondition<TData>(
  condition: boolean | ((rowData: TData) => boolean) | undefined,
  rowData: TData,
  fallbackValue: boolean
): boolean {
  if (condition === undefined) {
    return fallbackValue
  }

  if (typeof condition === 'boolean') {
    return condition
  }

  return condition(rowData)
}

function getDefaultTestIdKey(rowData: unknown): string | undefined {
  if (typeof rowData !== 'object' || rowData === null) {
    return undefined
  }

  const rowId = Reflect.get(rowData, 'id')

  if (typeof rowId !== 'string') {
    return undefined
  }

  return rowId
}

export const ActionMenuCellRenderer = <TData = unknown>({
  params,
  menuItems,
  testId,
  testIdKey,
  menuTestIdKey,
  menuTooltipContent
}: ActionMenuCellRendererProps<TData>) => {
  const rowData = params.data

  if (!rowData) {
    return null
  }

  const visibleMenuItems = menuItems.filter(item =>
    resolveRowCondition(item.show, rowData, true)
  )

  if (visibleMenuItems.length === 0) {
    return null
  }

  return (
    <Grid
      container
      justifyContent="flex-end"
      fullWidth
      testId={testId}
      testIdKey={testIdKey ?? getDefaultTestIdKey(rowData)}
    >
      <ActionMenu
        align="flex-end"
        testIdKey={menuTestIdKey}
        tooltipContent={menuTooltipContent}
      >
        {visibleMenuItems.map(item => (
          <ActionMenuItem
            key={item.id}
            id={item.id}
            label={item.label}
            onAction={() => item.onAction(rowData)}
            icon={item.icon}
            isDisabled={resolveRowCondition(item.isDisabled, rowData, false)}
            tooltip={item.tooltip}
          />
        ))}
      </ActionMenu>
    </Grid>
  )
}
