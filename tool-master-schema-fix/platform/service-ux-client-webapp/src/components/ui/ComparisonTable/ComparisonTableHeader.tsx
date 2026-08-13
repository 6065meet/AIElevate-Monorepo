import type { ComponentProps, ReactNode } from 'react'
import { Row, TableHeader } from '@/service-design-system'

type ComparisonTableHeaderRowProps = Omit<
  ComponentProps<typeof Row>,
  'children' | 'showDivider'
>

export interface ComparisonTableHeaderProps
  extends Omit<ComponentProps<typeof TableHeader>, 'children'> {
  children: ReactNode
  rowProps?: ComparisonTableHeaderRowProps
}

export function ComparisonTableHeader({
  children,
  rowProps,
  ...props
}: ComparisonTableHeaderProps) {
  return (
    <TableHeader {...props}>
      <Row {...rowProps} showDivider={false}>
        {children}
      </Row>
    </TableHeader>
  )
}
