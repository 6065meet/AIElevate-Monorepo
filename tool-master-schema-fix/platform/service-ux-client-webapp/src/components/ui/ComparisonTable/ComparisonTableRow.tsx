import {
  Children,
  type ComponentProps,
  cloneElement,
  isValidElement,
  type ReactElement,
  type ReactNode,
  useContext
} from 'react'
import { Cell, Column, Row } from '@/service-design-system'
import { ComparisonTableHeaderLabelsContext } from './ComparisonTable.context'

type ComparisonTableRowProps = ComponentProps<typeof Row>
type ComparisonTableCellElement = ReactElement<ComponentProps<typeof Cell>>
type ComparisonTableColumnElement = ReactElement<ComponentProps<typeof Column>>

function isComparisonTableCell(
  child: ReactNode
): child is ComparisonTableCellElement {
  return (
    isValidElement<ComponentProps<typeof Cell>>(child) && child.type === Cell
  )
}

function isComparisonTableColumn(
  child: ReactNode
): child is ComparisonTableColumnElement {
  return (
    isValidElement<ComponentProps<typeof Column>>(child) &&
    child.type === Column
  )
}

export function ComparisonTableRow({
  children,
  ...props
}: ComparisonTableRowProps) {
  const headerLabels = useContext(ComparisonTableHeaderLabelsContext)
  let columnIndex = 0

  const resolvedChildren = Children.map(children, child => {
    if (!isComparisonTableCell(child) && !isComparisonTableColumn(child)) {
      return child
    }

    const resolvedChild =
      isComparisonTableCell(child) && child.props.stackLabel === undefined
        ? cloneElement(child, {
            stackLabel: headerLabels[columnIndex]
          })
        : child

    columnIndex += 1

    return resolvedChild
  })

  return <Row {...props}>{resolvedChildren}</Row>
}
