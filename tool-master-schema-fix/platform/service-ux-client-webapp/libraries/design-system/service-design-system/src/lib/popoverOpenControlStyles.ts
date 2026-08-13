import { cn } from '@/service-design-system/lib/utils'

const POPOVER_OPEN_TRIGGER_ATTRIBUTE_CLASSES =
  'group-data-[open]:ring-1 group-data-[open]:ring-ring [&[aria-expanded=true]]:ring-1 [&[aria-expanded=true]]:ring-ring'

const POPOVER_OPEN_COMPOSITE_ATTRIBUTE_CLASSES =
  '[&:has([aria-expanded=true])]:ring-1 [&:has([aria-expanded=true])]:ring-ring'

export function getPopoverOpenTriggerClasses(isOpen = false) {
  return cn(
    POPOVER_OPEN_TRIGGER_ATTRIBUTE_CLASSES,
    isOpen && 'ring-1 ring-ring'
  )
}

export function getPopoverOpenCompositeControlClasses(isOpen = false) {
  return cn(
    POPOVER_OPEN_COMPOSITE_ATTRIBUTE_CLASSES,
    isOpen && 'ring-1 ring-ring'
  )
}
