import type {
  CellFocusedEvent,
  Column,
  ITooltipParams
} from 'ag-grid-community'
import {
  type ComponentType,
  type CSSProperties,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState
} from 'react'
import { createPortal } from 'react-dom'
import { TooltipSurface } from '@/service-design-system'

interface FocusTooltipAnchor {
  top: number
  bottom: number
  left: number
}

interface FocusTooltipState {
  key: string
  anchor: FocusTooltipAnchor
  content: ReactNode
}

const VIEWPORT_MARGIN = 8
const ANCHOR_OFFSET = 4

function isColumn(value: CellFocusedEvent['column']): value is Column {
  return value !== null && typeof value !== 'string'
}

/**
 * Shows a column's configured tooltip when its cell receives **keyboard**
 * focus. ag-grid's own `tooltipTrigger` is grid-wide and exclusive
 * (hover OR focus); this keeps the built-in hover tooltips and adds focus
 * support on top, reusing the same column definition config: a custom
 * `tooltipComponent` renders as-is, otherwise the `tooltipValueGetter` /
 * `tooltipField` text renders on the design-system tooltip surface.
 *
 * Pointer-driven focus (clicking a cell) is ignored so the focus tooltip never
 * doubles up with the hover tooltip.
 */
export function useDataGridFocusTooltip<TData>() {
  const [focusTooltip, setFocusTooltip] = useState<FocusTooltipState | null>(
    null
  )
  // 'keyboard' while the user navigates with keys; pointer interactions reset
  // it, mirroring how focus-visible heuristics distinguish modality.
  const modalityRef = useRef<'keyboard' | 'pointer'>('pointer')

  useEffect(() => {
    const onKeyDown = () => {
      modalityRef.current = 'keyboard'
    }
    const onPointerDown = () => {
      modalityRef.current = 'pointer'
    }
    document.addEventListener('keydown', onKeyDown, true)
    document.addEventListener('pointerdown', onPointerDown, true)
    return () => {
      document.removeEventListener('keydown', onKeyDown, true)
      document.removeEventListener('pointerdown', onPointerDown, true)
    }
  }, [])

  const clearFocusTooltip = useCallback(() => {
    setFocusTooltip(null)
  }, [])

  // Dismissal while open: Escape (without leaving the cell), focus moving
  // outside any grid cell (in-grid moves re-open via onCellFocused right
  // after), any pointer interaction (the hover tooltip takes over), and the
  // window losing focus.
  useEffect(() => {
    if (focusTooltip === null) {
      return
    }
    const clear = () => setFocusTooltip(null)
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        clear()
      }
    }
    const onFocusIn = (event: FocusEvent) => {
      const target = event.target
      if (!(target instanceof Element) || target.closest('.ag-cell') === null) {
        clear()
      }
    }
    document.addEventListener('keydown', onKeyDown, true)
    document.addEventListener('focusin', onFocusIn, true)
    document.addEventListener('pointerdown', clear, true)
    window.addEventListener('blur', clear)
    return () => {
      document.removeEventListener('keydown', onKeyDown, true)
      document.removeEventListener('focusin', onFocusIn, true)
      document.removeEventListener('pointerdown', clear, true)
      window.removeEventListener('blur', clear)
    }
  }, [focusTooltip])

  const handleCellFocusedTooltip = useCallback(
    (event: CellFocusedEvent<TData>) => {
      if (modalityRef.current !== 'keyboard') {
        setFocusTooltip(null)
        return
      }

      const column = event.column
      if (!isColumn(column) || event.rowIndex === null) {
        setFocusTooltip(null)
        return
      }

      const colDef = column.getColDef()
      const node = event.api.getDisplayedRowAtIndex(event.rowIndex)
      if (!node) {
        setFocusTooltip(null)
        return
      }

      const params: ITooltipParams<TData> = {
        location: 'cell',
        api: event.api,
        context: event.context,
        value: event.api.getCellValue({ rowNode: node, colKey: column }),
        colDef,
        column,
        rowIndex: event.rowIndex,
        node,
        data: node.data
      }

      const tooltipValue =
        typeof colDef.tooltipValueGetter === 'function'
          ? colDef.tooltipValueGetter(params)
          : typeof colDef.tooltipField === 'string'
            ? params.value
            : undefined

      if (
        tooltipValue === null ||
        tooltipValue === undefined ||
        tooltipValue === ''
      ) {
        setFocusTooltip(null)
        return
      }

      let content: ReactNode
      if (typeof colDef.tooltipComponent === 'function') {
        // Custom tooltip components own their full presentation (ag-grid leaves
        // them unstyled), exactly as on hover.
        const TooltipComponent: ComponentType<ITooltipParams<TData>> =
          colDef.tooltipComponent
        content = <TooltipComponent {...params} value={tooltipValue} />
      } else {
        content = (
          <TooltipSurface className="max-w-[25rem] whitespace-normal">
            {String(tooltipValue)}
          </TooltipSurface>
        )
      }

      const cellElement =
        document.activeElement instanceof HTMLElement
          ? document.activeElement.closest('.ag-cell')
          : null
      const anchorRect = (cellElement ?? null)?.getBoundingClientRect()
      if (!anchorRect) {
        setFocusTooltip(null)
        return
      }

      setFocusTooltip({
        key: `${event.rowIndex}:${column.getColId()}`,
        anchor: {
          top: anchorRect.top,
          bottom: anchorRect.bottom,
          left: anchorRect.left
        },
        content
      })
    },
    []
  )

  return { focusTooltip, handleCellFocusedTooltip, clearFocusTooltip }
}

/**
 * Fixed-position portal for the focused cell's tooltip: below the cell,
 * flipping above when there is no room, clamped to the viewport horizontally.
 */
export function DataGridFocusTooltipOverlay({
  focusTooltip
}: {
  focusTooltip: FocusTooltipState | null
}) {
  const overlayRef = useRef<HTMLDivElement>(null)
  const [style, setStyle] = useState<CSSProperties>({})

  useLayoutEffect(() => {
    const overlay = overlayRef.current
    if (focusTooltip === null || overlay === null) {
      return
    }

    const rect = overlay.getBoundingClientRect()
    let top = focusTooltip.anchor.bottom + ANCHOR_OFFSET
    if (top + rect.height > window.innerHeight - VIEWPORT_MARGIN) {
      top = Math.max(
        VIEWPORT_MARGIN,
        focusTooltip.anchor.top - rect.height - ANCHOR_OFFSET
      )
    }

    const left = Math.max(
      VIEWPORT_MARGIN,
      Math.min(
        focusTooltip.anchor.left,
        window.innerWidth - rect.width - VIEWPORT_MARGIN
      )
    )

    setStyle({ top, left })
  }, [focusTooltip])

  if (focusTooltip === null) {
    return null
  }

  return createPortal(
    <div
      key={focusTooltip.key}
      ref={overlayRef}
      role="tooltip"
      className="pointer-events-none fixed z-50"
      style={{
        top: focusTooltip.anchor.bottom + ANCHOR_OFFSET,
        left: focusTooltip.anchor.left,
        ...style
      }}
    >
      {focusTooltip.content}
    </div>,
    document.body
  )
}
