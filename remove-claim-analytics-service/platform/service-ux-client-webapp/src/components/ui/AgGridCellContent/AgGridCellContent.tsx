import type React from 'react'
import { cn } from '@/src/libs/utils'

interface AgGridCellContentProps {
  children: React.ReactNode
  verticalAlignment?: 'top' | 'middle' | 'bottom'
  horizontalAlignment?: 'left' | 'center' | 'right'
  className?: string
}

/**
 * A wrapper component for AG Grid cell content that provides flexible vertical and horizontal alignment options.
 *
 * @param verticalAlignment - Controls vertical alignment of content within the cell
 *   - 'top': Aligns content to the top (default AG Grid behavior)
 *   - 'middle': Centers content vertically
 *   - 'bottom': Aligns content to the bottom
 * @param horizontalAlignment - Controls horizontal alignment of content within the cell
 *   - 'left': Aligns content to the left (default AG Grid behavior)
 *   - 'center': Centers content horizontally
 *   - 'right': Aligns content to the right
 */
export const AgGridCellContent: React.FC<AgGridCellContentProps> = ({
  children,
  verticalAlignment = 'top',
  horizontalAlignment = 'left',
  className
}) => {
  const alignmentClasses = {
    top: '', // Default AG Grid behavior, no additional classes needed
    middle: 'ag-grid-cell-contents--middle',
    bottom: 'ag-grid-cell-contents--bottom'
  }

  const horizontalAlignmentClasses = {
    left: '', // Default AG Grid behavior, no additional classes needed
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

export default AgGridCellContent
