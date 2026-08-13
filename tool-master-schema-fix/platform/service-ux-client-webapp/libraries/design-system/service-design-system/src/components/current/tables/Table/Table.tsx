import type React from 'react'
import { createContext, type RefObject, useContext } from 'react'
import { spacing } from '@/service-design-system/lib'
import {
  type ResponsiveStyleVariables,
  type ResponsiveValue,
  resolveResponsiveMap,
  setResponsiveVariable
} from '@/service-design-system/lib/responsive'
import {
  getSemanticToneBackgroundClasses,
  type SemanticTone,
  type SemanticToneIntensity
} from '@/service-design-system/lib/themeVariants'
import { cn } from '@/service-design-system/lib/utils'
import { TableSelectors } from '@/service-design-system/selectors/components'

const STRIPE_CLASSES = 'border-b border-[#cacaca]'
const TABLE_BREAKPOINTS = ['xs', 'sm', 'md', 'lg', 'xl', '2xl'] as const
const NON_XS_TABLE_BREAKPOINTS = ['sm', 'md', 'lg', 'xl', '2xl'] as const
const TABLE_DEFAULT_SPACING = 2

const STACK_TABLE_CLASS: Record<TableStackBreakpoint, string> = {
  sm: 'block sm:table',
  md: 'block md:table',
  lg: 'block lg:table',
  xl: 'block xl:table',
  '2xl': 'block 2xl:table'
}

const STACK_HEADER_CLASS: Record<TableStackBreakpoint, string> = {
  sm: 'sr-only sm:not-sr-only sm:table-header-group',
  md: 'sr-only md:not-sr-only md:table-header-group',
  lg: 'sr-only lg:not-sr-only lg:table-header-group',
  xl: 'sr-only xl:not-sr-only xl:table-header-group',
  '2xl': 'sr-only 2xl:not-sr-only 2xl:table-header-group'
}

const STACK_SECTION_CLASS: Record<TableStackBreakpoint, string> = {
  sm: 'block sm:table-row-group',
  md: 'block md:table-row-group',
  lg: 'block lg:table-row-group',
  xl: 'block xl:table-row-group',
  '2xl': 'block 2xl:table-row-group'
}

const STACK_ROW_CLASS: Record<TableStackBreakpoint, string> = {
  sm: 'block w-full sm:table-row',
  md: 'block w-full md:table-row',
  lg: 'block w-full lg:table-row',
  xl: 'block w-full xl:table-row',
  '2xl': 'block w-full 2xl:table-row'
}

const STACK_CELL_CLASS: Record<TableStackBreakpoint, string> = {
  sm: 'block w-full sm:table-cell',
  md: 'block w-full md:table-cell',
  lg: 'block w-full lg:table-cell',
  xl: 'block w-full xl:table-cell',
  '2xl': 'block w-full 2xl:table-cell'
}

const STACK_LABEL_CLASS: Record<TableStackBreakpoint, string> = {
  sm: 'block sm:hidden',
  md: 'block md:hidden',
  lg: 'block lg:hidden',
  xl: 'block xl:hidden',
  '2xl': 'block 2xl:hidden'
}

const TABLE_ALIGN_CLASS: Record<TableCellAlign, string> = {
  start: 'text-left',
  center: 'text-center',
  end: 'text-right'
}

const TABLE_LAYOUT_CLASS: Record<TableLayout, string> = {
  auto: 'table-auto',
  fixed: 'table-fixed'
}

const TABLE_OVERFLOW_CLASS: Record<TableOverflowBehavior, string> = {
  auto: 'overflow-auto',
  visible: 'overflow-visible',
  hidden: 'overflow-hidden',
  scroll: 'overflow-scroll'
}

const TABLE_VERTICAL_ALIGN_CLASS: Record<TableCellVerticalAlign, string> = {
  top: 'align-top',
  middle: 'align-middle',
  bottom: 'align-bottom'
}

const TABLE_STACK_LABEL_ALIGN_CLASS: Record<TableCellAlign, string> = {
  start: 'items-start',
  center: 'items-center',
  end: 'items-end'
}

const TABLE_INLINE_CONTENT_ALIGN_CLASS: Record<TableCellAlign, string> = {
  start: 'justify-start',
  center: 'justify-center',
  end: 'justify-end'
}

export type TableBreakpoint = (typeof TABLE_BREAKPOINTS)[number]
export type TableStackBreakpoint = Exclude<TableBreakpoint, 'xs'>
export type TableResponsiveValue<T> = ResponsiveValue<T, TableBreakpoint>
export type TableSpacing = number | string
export type TableLength = number | string
export type TableVariant = 'default' | 'comparison'
export type TableResponsiveMode = 'scroll' | 'stack'
export type TableLayout = 'auto' | 'fixed'
export type TableOverflowBehavior = 'auto' | 'visible' | 'hidden' | 'scroll'
export type TableCellAlign = 'start' | 'center' | 'end'
export type TableCellVerticalAlign = 'top' | 'middle' | 'bottom'
export type TableComparisonPaddingMode = 'flush' | 'inset'

// Table Context
interface TableContextValue {
  isStriped: boolean
  isHeaderEmphasized: boolean
  variant: TableVariant
  responsiveMode: TableResponsiveMode
  stackAt: TableStackBreakpoint
  comparisonPaddingMode: TableComparisonPaddingMode
}

const TableContext = createContext<TableContextValue>({
  isStriped: false,
  isHeaderEmphasized: false,
  variant: 'default',
  responsiveMode: 'scroll',
  stackAt: 'md',
  comparisonPaddingMode: 'flush'
})

function toSpacingCssValue(value: TableSpacing): string {
  if (typeof value === 'number') {
    return spacing(value)
  }

  return value
}

function toLengthCssValue(value: TableLength): string {
  if (typeof value === 'number') {
    return `${value}px`
  }

  return value
}

function getStackClass(
  responsiveMode: TableResponsiveMode,
  stackAt: TableStackBreakpoint,
  classes: Record<TableStackBreakpoint, string>
): string | undefined {
  if (responsiveMode !== 'stack') {
    return undefined
  }

  return classes[stackAt]
}

function resolveVerticalAlign(
  variant: TableVariant,
  verticalAlign: TableCellVerticalAlign | undefined
): TableCellVerticalAlign {
  if (verticalAlign) {
    return verticalAlign
  }

  return variant === 'comparison' ? 'top' : 'middle'
}

function resolveTableLayout(
  variant: TableVariant,
  layout: TableLayout | undefined
): TableLayout {
  if (layout) {
    return layout
  }

  return variant === 'comparison' ? 'fixed' : 'auto'
}

function resolveTableOverflowBehavior(
  variant: TableVariant,
  overflowBehavior: TableOverflowBehavior | undefined
): TableOverflowBehavior {
  if (overflowBehavior) {
    return overflowBehavior
  }

  return variant === 'comparison' ? 'visible' : 'auto'
}

function resolveResponsiveWidthStyle(
  width: TableResponsiveValue<TableLength> | undefined
): ResponsiveStyleVariables | undefined {
  if (width === undefined) {
    return undefined
  }

  const resolvedWidth = resolveResponsiveMap<TableLength, TableBreakpoint>(
    width,
    TABLE_BREAKPOINTS,
    'auto'
  )

  const widthCssValues = TABLE_BREAKPOINTS.reduce(
    (accumulator, breakpoint) => {
      accumulator[breakpoint] = toLengthCssValue(resolvedWidth[breakpoint])

      return accumulator
    },
    {} as Record<TableBreakpoint, string>
  )

  const widthStyleVars: ResponsiveStyleVariables = {}

  setResponsiveVariable(
    widthStyleVars,
    'table-column-width',
    widthCssValues,
    'xs',
    NON_XS_TABLE_BREAKPOINTS,
    'auto'
  )

  return Object.keys(widthStyleVars).length > 0 ? widthStyleVars : undefined
}

//  Table Container (replaces ResizableTableContainer)
interface TableContainerProps extends React.HTMLAttributes<HTMLDivElement> {
  overflowBehavior?: TableOverflowBehavior
  ref?: RefObject<HTMLDivElement>
  /** Override the default container testId. Defaults to TableSelectors.container. */
  testId?: string
}

function TableContainer({
  className,
  overflowBehavior = 'auto',
  ref,
  testId,
  ...props
}: TableContainerProps) {
  return (
    <div
      data-testid={testId ?? TableSelectors.container}
      data-overflow-behavior={overflowBehavior}
      ref={ref}
      className={cn(
        'w-full',
        TABLE_OVERFLOW_CLASS[overflowBehavior],
        className
      )}
      {...props}
    />
  )
}

//  Table (replaces Table)
interface TableProps extends React.HTMLAttributes<HTMLTableElement> {
  containerProps?: TableContainerProps
  ref?: RefObject<HTMLTableElement>
  isStriped?: boolean
  isHeaderEmphasized?: boolean
  variant?: TableVariant
  responsiveMode?: TableResponsiveMode
  stackAt?: TableStackBreakpoint
  layout?: TableLayout
  overflowBehavior?: TableOverflowBehavior
  comparisonPaddingMode?: TableComparisonPaddingMode
  spacing?: TableResponsiveValue<TableSpacing>
  rowSpacing?: TableResponsiveValue<TableSpacing>
  columnSpacing?: TableResponsiveValue<TableSpacing>
  testId?: string
  testIdKey?: string
}

function Table({
  className,
  containerProps,
  ref,
  isStriped = false,
  isHeaderEmphasized = false,
  variant = 'default',
  responsiveMode = 'scroll',
  stackAt = 'md',
  layout,
  overflowBehavior,
  comparisonPaddingMode = 'flush',
  spacing: tableSpacing,
  rowSpacing,
  columnSpacing,
  style,
  testId,
  testIdKey,
  ...props
}: TableProps) {
  const { overflowBehavior: containerOverflowBehavior, ...restContainerProps } =
    containerProps ?? {}
  const resolvedRowSpacing = resolveResponsiveMap<
    TableSpacing,
    TableBreakpoint
  >(rowSpacing ?? tableSpacing, TABLE_BREAKPOINTS, TABLE_DEFAULT_SPACING)
  const resolvedColumnSpacing = resolveResponsiveMap<
    TableSpacing,
    TableBreakpoint
  >(columnSpacing ?? tableSpacing, TABLE_BREAKPOINTS, TABLE_DEFAULT_SPACING)

  const rowSpacingCssValues = TABLE_BREAKPOINTS.reduce(
    (accumulator, breakpoint) => {
      accumulator[breakpoint] = toSpacingCssValue(
        resolvedRowSpacing[breakpoint]
      )

      return accumulator
    },
    {} as Record<TableBreakpoint, string>
  )
  const columnSpacingCssValues = TABLE_BREAKPOINTS.reduce(
    (accumulator, breakpoint) => {
      accumulator[breakpoint] = toSpacingCssValue(
        resolvedColumnSpacing[breakpoint]
      )

      return accumulator
    },
    {} as Record<TableBreakpoint, string>
  )

  const tableStyleVars: ResponsiveStyleVariables = {}

  setResponsiveVariable(
    tableStyleVars,
    'table-cell-padding-block',
    rowSpacingCssValues,
    'xs',
    NON_XS_TABLE_BREAKPOINTS,
    spacing(TABLE_DEFAULT_SPACING)
  )
  setResponsiveVariable(
    tableStyleVars,
    'table-cell-padding-inline',
    columnSpacingCssValues,
    'xs',
    NON_XS_TABLE_BREAKPOINTS,
    spacing(TABLE_DEFAULT_SPACING)
  )

  const resolvedStyle =
    Object.keys(tableStyleVars).length > 0 || style
      ? { ...tableStyleVars, ...style }
      : undefined
  const resolvedLayout = resolveTableLayout(variant, layout)
  const resolvedOverflowBehavior = resolveTableOverflowBehavior(
    variant,
    overflowBehavior ?? containerOverflowBehavior
  )

  const contextValue = {
    isStriped,
    isHeaderEmphasized,
    variant,
    responsiveMode,
    stackAt,
    comparisonPaddingMode
  }

  return (
    <TableContext.Provider value={contextValue}>
      <TableContainer
        overflowBehavior={resolvedOverflowBehavior}
        {...restContainerProps}
      >
        <table
          data-testid={testId ?? TableSelectors.table}
          data-testid-key={testIdKey}
          ref={ref}
          data-layout={resolvedLayout}
          data-responsive-mode={responsiveMode}
          data-stack-at={stackAt}
          data-variant={variant}
          className={cn(
            'w-full caption-bottom text-sm ailevate-table',
            TABLE_LAYOUT_CLASS[resolvedLayout],
            getStackClass(responsiveMode, stackAt, STACK_TABLE_CLASS),
            className
          )}
          style={resolvedStyle}
          {...props}
        />
      </TableContainer>
    </TableContext.Provider>
  )
}

//  Table Header (replaces TableHeader)
interface TableHeaderProps
  extends React.HTMLAttributes<HTMLTableSectionElement> {
  ref?: RefObject<HTMLTableSectionElement>
  isEmphasized?: boolean
}

function TableHeader({
  className,
  ref,
  isEmphasized,
  ...props
}: TableHeaderProps) {
  const context = useContext(TableContext)
  const emphasized = isEmphasized ?? context.isHeaderEmphasized

  return (
    <thead
      data-testid={TableSelectors.header}
      ref={ref}
      className={cn(
        emphasized && 'bg-[#f6f7f8] dark:bg-[#202124]',
        getStackClass(
          context.responsiveMode,
          context.stackAt,
          STACK_HEADER_CLASS
        ),
        className
      )}
      {...props}
    />
  )
}

//  Column (replaces Column - becomes th)
interface ColumnProps
  extends Omit<React.ThHTMLAttributes<HTMLTableCellElement>, 'align'> {
  ref?: RefObject<HTMLTableCellElement>
  isRowHeader?: boolean
  isColumnHeader?: boolean
  isStriped?: boolean
  align?: TableCellAlign
  verticalAlign?: TableCellVerticalAlign
  width?: TableResponsiveValue<TableLength>
  tone?: SemanticTone
  toneIntensity?: SemanticToneIntensity
  stackLabel?: React.ReactNode
  stackLabelClassName?: string
  testId?: string
  testIdKey?: string
}

function Column({
  className,
  children,
  ref,
  isRowHeader = false,
  isColumnHeader = true,
  isStriped,
  align = 'start',
  verticalAlign,
  width,
  tone,
  toneIntensity = 'light',
  stackLabel,
  stackLabelClassName,
  style,
  testId,
  testIdKey,
  ...props
}: ColumnProps) {
  const context = useContext(TableContext)
  const striped = isStriped ?? context.isStriped
  const isComparisonHeader = context.variant === 'comparison' && isColumnHeader
  const isComparisonRowHeader =
    context.variant === 'comparison' && isRowHeader && !isColumnHeader
  const isInsetComparisonPadding =
    context.variant === 'comparison' &&
    context.comparisonPaddingMode === 'inset'
  const resolvedVerticalAlign = resolveVerticalAlign(
    context.variant,
    verticalAlign
  )
  const resolvedWidthStyle = resolveResponsiveWidthStyle(width)
  const resolvedStyle =
    resolvedWidthStyle || style
      ? { ...resolvedWidthStyle, ...style }
      : undefined

  const defaultClassName = isComparisonHeader
    ? cn(
        'h-auto border-b border-[var(--tokens-base-border)] text-[var(--tokens-nav-head)] text-[0.75rem] font-medium leading-[150%]',
        isInsetComparisonPadding
          ? 'px-[var(--table-cell-padding-inline)] py-[var(--table-cell-padding-block)]'
          : 'px-0 pb-3 md:px-[var(--table-cell-padding-inline)]'
      )
    : isComparisonRowHeader
      ? cn(
          'text-[var(--tokens-base-text)] text-[0.875rem] font-medium leading-[150%]',
          isInsetComparisonPadding
            ? 'px-[var(--table-cell-padding-inline)] py-[var(--table-cell-padding-block)]'
            : 'px-0 py-[var(--table-cell-padding-block)] md:pr-[var(--table-cell-padding-inline)]'
        )
      : 'h-12 px-[var(--table-cell-padding-inline)] text-left font-medium text-muted-foreground'

  const defaultContent = (
    <div
      className={cn(
        'flex items-center gap-1 overflow-hidden',
        TABLE_INLINE_CONTENT_ALIGN_CLASS[align]
      )}
    >
      <span className="truncate">{children}</span>
    </div>
  )

  const stackedContent = stackLabel ? (
    <div
      className={cn(
        'flex min-w-0 flex-col gap-1',
        TABLE_STACK_LABEL_ALIGN_CLASS[align],
        TABLE_ALIGN_CLASS[align]
      )}
    >
      <span
        className={cn(
          'ailevate-table__stack-label text-[0.75rem] font-medium leading-[150%] text-[var(--tokens-nav-head)]',
          getStackClass(
            context.responsiveMode,
            context.stackAt,
            STACK_LABEL_CLASS
          ),
          stackLabelClassName
        )}
      >
        {stackLabel}
      </span>
      {children}
    </div>
  ) : (
    defaultContent
  )

  return (
    <th
      data-testid={testId ?? TableSelectors.headerCell}
      data-testid-key={testIdKey ?? props.id}
      ref={ref}
      className={cn(
        defaultClassName,
        TABLE_ALIGN_CLASS[align],
        TABLE_VERTICAL_ALIGN_CLASS[resolvedVerticalAlign],
        width && 'ailevate-table__column-width',
        getStackClass(
          context.responsiveMode,
          context.stackAt,
          STACK_CELL_CLASS
        ),
        striped && STRIPE_CLASSES,
        tone && getSemanticToneBackgroundClasses(tone, toneIntensity),
        className
      )}
      style={resolvedStyle}
      scope={isColumnHeader ? 'col' : isRowHeader ? 'row' : undefined}
      {...props}
    >
      {stackedContent}
    </th>
  )
}

//  Table Body (replaces TableBody)
interface TableBodyProps extends React.HTMLAttributes<HTMLTableSectionElement> {
  ref?: RefObject<HTMLTableSectionElement>
  showLastRowDivider?: boolean
}

function TableBody({
  className,
  ref,
  showLastRowDivider = false,
  ...props
}: TableBodyProps) {
  const context = useContext(TableContext)

  return (
    <tbody
      data-testid={TableSelectors.body}
      ref={ref}
      className={cn(
        !showLastRowDivider && '[&_tr:last-child]:border-0',
        getStackClass(
          context.responsiveMode,
          context.stackAt,
          STACK_SECTION_CLASS
        ),
        className
      )}
      {...props}
    />
  )
}

//  Row (replaces Row)
interface RowProps extends React.HTMLAttributes<HTMLTableRowElement> {
  ref?: RefObject<HTMLTableRowElement>
  highlightOnHover?: boolean
  showDivider?: boolean
  tone?: SemanticTone
  toneIntensity?: SemanticToneIntensity
  testId?: string
  testIdKey?: string
}

function Row({
  className,
  ref,
  highlightOnHover = false,
  showDivider,
  tone,
  toneIntensity = 'light',
  testId,
  testIdKey,
  ...props
}: RowProps) {
  const context = useContext(TableContext)
  const resolvedShowDivider = showDivider ?? context.variant === 'comparison'

  return (
    <tr
      data-testid={testId ?? TableSelectors.row}
      data-testid-key={testIdKey ?? props.id}
      ref={ref}
      className={cn(
        'transition-colors',
        getStackClass(context.responsiveMode, context.stackAt, STACK_ROW_CLASS),
        resolvedShowDivider && 'border-b border-[var(--tokens-base-border)]',
        highlightOnHover && 'hover:bg-muted/50',
        tone && getSemanticToneBackgroundClasses(tone, toneIntensity),
        className
      )}
      {...props}
    />
  )
}

//  Cell (replaces Cell)
interface CellProps
  extends Omit<React.TdHTMLAttributes<HTMLTableCellElement>, 'align'> {
  ref?: RefObject<HTMLTableCellElement>
  isStriped?: boolean
  align?: TableCellAlign
  verticalAlign?: TableCellVerticalAlign
  tone?: SemanticTone
  toneIntensity?: SemanticToneIntensity
  stackLabel?: React.ReactNode
  stackLabelClassName?: string
  testId?: string
  testIdKey?: string
}

function Cell({
  className,
  children,
  ref,
  isStriped,
  align = 'start',
  verticalAlign,
  tone,
  toneIntensity = 'light',
  stackLabel,
  stackLabelClassName,
  testId,
  testIdKey,
  ...props
}: CellProps) {
  const context = useContext(TableContext)
  const striped = isStriped ?? context.isStriped
  const isInsetComparisonPadding =
    context.variant === 'comparison' &&
    context.comparisonPaddingMode === 'inset'
  const resolvedVerticalAlign = resolveVerticalAlign(
    context.variant,
    verticalAlign
  )

  const defaultClassName =
    context.variant === 'comparison'
      ? cn(
          'min-w-0 py-[var(--table-cell-padding-block)]',
          isInsetComparisonPadding
            ? 'px-[var(--table-cell-padding-inline)]'
            : 'px-0 md:px-[var(--table-cell-padding-inline)]',
          context.responsiveMode === 'stack' &&
            'border-t border-[var(--tokens-base-border)] md:border-t-0'
        )
      : 'px-[var(--table-cell-padding-inline)] py-[var(--table-cell-padding-block)] [&:has([role=checkbox])]:pr-0'

  const content = stackLabel ? (
    <div
      className={cn(
        'flex min-w-0 flex-col gap-1',
        TABLE_STACK_LABEL_ALIGN_CLASS[align],
        TABLE_ALIGN_CLASS[align]
      )}
    >
      <span
        className={cn(
          'ailevate-table__stack-label text-[0.75rem] font-medium leading-[150%] text-[var(--tokens-nav-head)]',
          getStackClass(
            context.responsiveMode,
            context.stackAt,
            STACK_LABEL_CLASS
          ),
          stackLabelClassName
        )}
      >
        {stackLabel}
      </span>
      {children}
    </div>
  ) : (
    children
  )

  return (
    <td
      data-testid={testId ?? TableSelectors.cell}
      data-testid-key={testIdKey ?? props.id}
      ref={ref}
      className={cn(
        defaultClassName,
        TABLE_ALIGN_CLASS[align],
        TABLE_VERTICAL_ALIGN_CLASS[resolvedVerticalAlign],
        getStackClass(
          context.responsiveMode,
          context.stackAt,
          STACK_CELL_CLASS
        ),
        striped && STRIPE_CLASSES,
        tone && getSemanticToneBackgroundClasses(tone, toneIntensity),
        className
      )}
      {...props}
    >
      {content}
    </td>
  )
}

// Export main Table component and all subcomponents
export { Cell, Column, Row, Table, TableBody, TableContainer, TableHeader }
