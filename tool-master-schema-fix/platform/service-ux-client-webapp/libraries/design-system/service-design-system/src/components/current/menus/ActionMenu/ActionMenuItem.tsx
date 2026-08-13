import type { LucideIcon } from 'lucide-react'
import { createElement, isValidElement, type ReactNode } from 'react'
import { Stack } from '@/service-design-system/components/current/layout/Stack'
import { MenuItem } from '@/service-design-system/components/current/menus/Menu'
import {
  Tooltip,
  TooltipTrigger
} from '@/service-design-system/components/current/tooltips/Tooltip'
import type { ActionMenuIcon } from './types'

export interface ActionMenuItemProps {
  id: string
  label: string
  onAction: () => void
  icon?: ActionMenuIcon
  isDisabled?: boolean
  tooltip?: ReactNode
  testId?: string
  testIdKey?: string
}

function renderMenuIcon(icon: ActionMenuIcon | undefined): ReactNode {
  if (!icon) {
    return null
  }

  if (isValidElement(icon)) {
    return icon
  }

  if (
    typeof icon !== 'function' &&
    !(typeof icon === 'object' && icon !== null && '$$typeof' in icon)
  ) {
    return icon
  }

  const IconComponent = icon as LucideIcon

  return createElement(IconComponent, { size: 16 })
}

export function ActionMenuItem({
  id,
  label,
  onAction,
  icon,
  isDisabled,
  tooltip,
  testId,
  testIdKey
}: ActionMenuItemProps) {
  const menuItem = (
    <MenuItem
      id={id}
      textValue={label}
      onAction={onAction}
      isDisabled={isDisabled}
      {...(testId ? { 'data-testid': testId } : {})}
      {...(testIdKey ? { 'data-testid-key': testIdKey } : {})}
    >
      <Stack component="span" direction="row" spacing={1} alignItems="center">
        {renderMenuIcon(icon)}
        <span>{label}</span>
      </Stack>
    </MenuItem>
  )

  if (!tooltip) {
    return menuItem
  }

  return (
    <TooltipTrigger>
      {menuItem}
      <Tooltip>{tooltip}</Tooltip>
    </TooltipTrigger>
  )
}
