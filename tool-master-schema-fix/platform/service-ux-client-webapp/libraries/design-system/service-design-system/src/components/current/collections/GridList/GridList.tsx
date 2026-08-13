import type {
  GridListItemProps as AriaGridListItemProps,
  GridListProps as AriaGridListProps,
  DragAndDropHooks
} from 'react-aria-components'
import {
  GridList as JollyGridList,
  GridListItem as JollyGridListItem
} from '@/service-design-system/components/ui/grid-list'
import { GridListSelectors } from '@/service-design-system/selectors/components'

// Enhanced GridList props that properly supports dragAndDropHooks
export interface GridListProps<T extends object = object>
  extends AriaGridListProps<T> {
  dragAndDropHooks?: DragAndDropHooks
}

// Wrapper component that properly handles dragAndDropHooks
export function GridList<T extends object>({
  dragAndDropHooks,
  testId,
  testIdKey,
  ...props
}: GridListProps<T> & { testId?: string; testIdKey?: string }) {
  return (
    <JollyGridList
      data-testid={testId ?? GridListSelectors.container}
      data-testid-key={testIdKey ?? props.id}
      {...props}
      dragAndDropHooks={dragAndDropHooks}
    />
  )
}

// Export JollyUI GridListItem component directly
export const GridListItem = JollyGridListItem

// Re-export types for convenience
export type GridListItemProps = AriaGridListItemProps
