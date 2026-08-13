import {
  Children,
  type ComponentProps,
  isValidElement,
  type ReactElement,
  type ReactNode
} from 'react'
import { Table } from '@/service-design-system'
import { ComparisonTableHeaderLabelsContext } from './ComparisonTable.context'
import { ComparisonTableHeader } from './ComparisonTableHeader'

type ComparisonTableProps = Omit<ComponentProps<typeof Table>, 'variant'>

// Safe: React types the props of an arbitrary element as unknown, and no
// runtime check can recover the real prop types. We only read the standard
// optional `children` prop, which every element type accepts, so the cast is
// confined to this helper.
function getElementChildren(element: ReactElement): ReactNode {
  return (element.props as { children?: ReactNode }).children
}

function resolveHeaderLabels(children: ReactNode): ReactNode[] {
  for (const child of Children.toArray(children)) {
    if (!isValidElement(child)) {
      continue
    }

    if (child.type === ComparisonTableHeader) {
      return Children.toArray(getElementChildren(child)).map(headerChild => {
        if (!isValidElement(headerChild)) {
          return headerChild
        }

        return getElementChildren(headerChild) ?? null
      })
    }
  }

  return []
}

/**
 * Platform-level recipe for a stacked comparison-table layout.
 * Kept outside the design system while the interaction and presentation details are still evolving.
 */
export function ComparisonTable({
  comparisonPaddingMode = 'inset',
  responsiveMode = 'stack',
  spacing = 1,
  stackAt = 'md',
  children,
  ...props
}: ComparisonTableProps) {
  const headerLabels = resolveHeaderLabels(children)

  return (
    <ComparisonTableHeaderLabelsContext.Provider value={headerLabels}>
      <Table
        comparisonPaddingMode={comparisonPaddingMode}
        responsiveMode={responsiveMode}
        spacing={spacing}
        stackAt={stackAt}
        variant="comparison"
        {...props}
      >
        {children}
      </Table>
    </ComparisonTableHeaderLabelsContext.Provider>
  )
}
