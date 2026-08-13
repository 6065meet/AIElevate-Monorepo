import type { ComponentProps } from 'react'
import { TableBody } from '@/service-design-system'

type ComparisonTableBodyProps = ComponentProps<typeof TableBody>

export function ComparisonTableBody({
  showLastRowDivider = true,
  ...props
}: ComparisonTableBodyProps) {
  return <TableBody showLastRowDivider={showLastRowDivider} {...props} />
}
