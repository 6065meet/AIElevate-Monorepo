import type React from 'react'
import { cn } from '@/src/libs/utils'

interface DataGridCellContentProps {
  children: React.ReactNode
  verticalAlignment?: 'top' | 'middle' | 'bottom'
  horizontalAlignment?: 'left' | 'center' | 'right'
  className?: string
}

/**
 * A wrapper component for DataGrid cell content that provides flexible
 * vertical alignment ('top' is the default, 'middle' centers, 'bottom'
 * bottom-aligns) and horizontal alignment ('left' is the default, 'center'
 * centers, 'right' right-aligns) of the content within the cell.
 */
export const DataGridCellContent: React.FC<DataGridCellContentProps> = ({
  children,
  verticalAlignment = 'top',
  horizontalAlignment = 'left',
  className
}) => {
  const alignmentClasses = {
    top: '', // Default behavior, no additional classes needed
    middle: 'ag-grid-cell-contents--middle',
    bottom: 'ag-grid-cell-contents--bottom'
  }

  const horizontalAlignmentClasses = {
    left: '', // Default behavior, no additional classes needed
    center: 'ag-grid-cell-contents--center',
    right: 'ag-grid-cell-contents--right'
  }

  const verticalClass = alignmentClasses[verticalAlignment]
  const horizontalClass = horizontalAlignmentClasses[horizontalAlignment]

  return (
    <div className={cn(verticalClass, horizontalClass, className)}>
      {children}
    </div>
  )
}

export default DataGridCellContent
