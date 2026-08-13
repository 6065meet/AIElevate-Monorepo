import { Check, Minus, Plus } from 'lucide-react'
import {
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState
} from 'react'
import { Text } from 'react-aria-components'
import { LoadingSpinner } from '@/service-design-system/components/current/animations'
import { Button } from '@/service-design-system/components/current/buttons/Button/Button'
import {
  ClearButton,
  getClearButtonIcon
} from '@/service-design-system/components/current/buttons/ClearButton'
import { SelectionIcon } from '@/service-design-system/components/current/buttons/SelectionIcon'
import { TooltipButton } from '@/service-design-system/components/current/buttons/TooltipButton/TooltipButton'
import { ErrorMessage } from '@/service-design-system/components/current/form'
import { DisplayFormField } from '@/service-design-system/components/current/form/Form/DisplayFormField'
import { useFormContext } from '@/service-design-system/components/current/form/Form/FormContext'
import { TextField } from '@/service-design-system/components/current/form/inputs/TextField/TextField'
import {
  convertButtonSizeToLabelSize,
  getLabelContainerClasses,
  type LabelPosition,
  PositionableLabel,
  useLabelPlacement
} from '@/service-design-system/components/current/labels/PositionableLabel'
import {
  Popover,
  PopoverDialog,
  PopoverTrigger
} from '@/service-design-system/components/current/popovers/Popover/Popover'
import {
  SelectTrigger,
  type SelectTriggerProps
} from '@/service-design-system/components/current/selectors/BasicSelect/BasicSelect'
import {
  BasicTag,
  type BasicTagShape,
  type BasicTagSize,
  type BasicTagVariant
} from '@/service-design-system/components/current/tags/BasicTag/BasicTag'
import { BasicTagGroup } from '@/service-design-system/components/current/tags/BasicTagGroup/BasicTagGroup'
import {
  GridList,
  GridListItem
} from '@/service-design-system/components/ui/grid-list'
import {
  getSelectionControlOverlayInsets,
  getTrailingIconPadding,
  normalizeSize
} from '@/service-design-system/lib/componentSizes'
import { getPopoverOpenTriggerClasses } from '@/service-design-system/lib/popoverOpenControlStyles'
import { useBasicPickerTranslations } from '@/service-design-system/lib/translations/DesignSystemTranslationsContext'
import { cn } from '@/service-design-system/lib/utils'
import { PickerSelectors } from '@/service-design-system/selectors/components'

/**
 * Response type for paginated options in BasicPicker
 */
export interface PaginatedOptionsResponse<T extends object> {
  /** Array of option items for the current page */
  items: T[]
  /** Whether there are more items to load */
  hasMore: boolean
  /** Total number of matching items available across all pages, when known */
  totalCount?: number
}

export interface BasicPickerCountLabelContext {
  loadedCount: number
  totalCount: number
  hasMore: boolean
}

export type BasicPickerTriggerTextMode = 'summary' | 'list'
export type BasicPickerOnChangeBehavior = 'immediate' | 'on-close'

function areSelectedIdsEqual(left: string[], right: string[]) {
  return (
    left.length === right.length &&
    left.every((value, index) => value === right[index])
  )
}

function getDefaultSelectedTagVariant({
  isDisabled,
  textVariant
}: {
  isDisabled: boolean | undefined
  textVariant: 'primary' | 'secondary' | 'destructive' | 'text' | undefined
}): BasicTagVariant {
  if (isDisabled) {
    return 'disabled'
  }

  if (textVariant === 'destructive') {
    return 'destructive'
  }

  if (textVariant === 'secondary') {
    return 'secondary'
  }

  if (textVariant === 'text') {
    return 'muted'
  }

  if (textVariant === 'primary') {
    return 'primary'
  }

  return 'light'
}

export interface BasicPickerProps<T extends object>
  extends Omit<SelectTriggerProps, 'children' | 'style' | 'value'> {
  /**
   * Array of options to display in the picker OR callback function to fetch options dynamically.
   * The callback can return either an array of items or a PaginatedOptionsResponse object with hasMore flag.
   * When returning PaginatedOptionsResponse, infinite scroll is enabled and the picker will load more items
   * as the user scrolls to the bottom.
   */
  options?:
    | T[]
    | ((
        searchTerm: string,
        page?: number
      ) => T[] | Promise<T[]> | Promise<PaginatedOptionsResponse<T>>)
  /** Property name to use as unique key for each option */
  optionKey?: keyof T & string
  /** Property name to use as display label for each option */
  optionLabel?: keyof T & string
  /** Optional label for the picker. Will be rendered above the control if provided */
  label?: ReactNode
  /** Optional id for the internal label element used for external aria-labelledby linkage. */
  labelId?: string
  /** Optional id for the trigger button used for external label htmlFor linkage. */
  controlId?: string
  /** Position of the label relative to the picker control */
  labelPosition?: LabelPosition
  /** Optional portal target for rendering the label container outside its parent tree. */
  labelPortalTarget?: Element | null
  /** Optional class name to apply specifically to text and icons in the trigger button */
  triggerTextClassName?: string
  /** Optional variant to control the color of text and icons (primary, secondary, destructive, or text) */
  textVariant?: 'primary' | 'secondary' | 'destructive' | 'text'
  /** Optional setting to constrain the width of the trigger label so that the control doesn't get too wide */
  triggerLabelMaxWidth?: string
  /**
   * Reserves a fixed flex-basis for the trigger label so the trigger keeps one
   * stable width no matter which option(s) are selected: labels shorter than
   * the reservation leave trailing space, longer ones truncate. Pass the width
   * of the longest expected label (e.g. measured from the option list). The
   * label still shrinks (with ellipsis) when the trigger itself is squeezed by
   * its container, so narrow layouts keep working. Use when the trigger sits
   * in width-sensitive chrome (e.g. a page header) where a selection-driven
   * resize would reflow the layout mid-interaction.
   */
  triggerLabelReservedWidth?: string
  /**
   * Label for "Show all" option. Falls back to translations context or default.
   * When provided, enables a "Show all" option that acts as a toggle for selecting/deselecting all items.
   * Can be either a string or a ReactNode
   */
  showAllLabel?: string | ReactNode
  /**
   * Label for "Select all" button. Falls back to translations context or default.
   * Can be either a string or a ReactNode
   */
  selectAllLabel?: string | ReactNode
  /**
   * Label for "Clear all" button. Falls back to translations context or default.
   * Can be either a string or a ReactNode
   */
  clearAllLabel?: string | ReactNode
  /**
   * Label for selected count. Falls back to translations context or default.
   * Can be either a string or a function that returns a ReactNode.
   * Set to null to hide the selected count.
   * @example
   * // String usage (traditional suffix): 5 selected
   * selectedCountLabel="selected"
   *
   * // Function usage (custom formatting): Selected: 5 items
   * selectedCountLabel={(count) => <>Selected: <strong>{count}</strong> items</>}
   *
   * // Hide the selected count
   * selectedCountLabel={null}
   */
  selectedCountLabel?: string | ((count: number) => ReactNode) | null
  /**
   * Label for total count. Falls back to translations context or default.
   * Can be either a string or a function that returns a ReactNode.
   * Set to null to hide the total count.
   * @example
   * // String usage (traditional suffix): 10 total
   * totalCountLabel="total"
   *
   * // Function usage (custom formatting): Total: 10 items
   * totalCountLabel={(count) => <>Total: <strong>{count}</strong> items</>}
   *
   * // Hide the total count
   * totalCountLabel={null}
   */
  totalCountLabel?:
    | string
    | ((count: number, context?: BasicPickerCountLabelContext) => ReactNode)
    | null
  /**
   * Placeholder text for the search/filter input box.
   * Falls back to translations context or defaults to "Search...".
   */
  placeholder?: string
  /** Callback when selection changes */
  onChange?: (selectedItems: T[]) => void
  /**
   * Controls when user-driven selection changes are emitted through onChange.
   * - 'immediate': emit on every selection update (default)
   * - 'on-close': keep picker UI in sync, but wait to emit until the popover closes
   */
  onChangeBehavior?: BasicPickerOnChangeBehavior
  /**
   * Debounce delay in milliseconds for `onChangeBehavior="immediate"`.
   * Defaults to 250ms so rapid selection changes collapse into one update.
   * Set to 0 to disable the debounce.
   */
  immediateChangeDebounceMs?: number
  /** Additional class name for the component */
  className?: string
  /** Array of IDs for controlled selection */
  selectedIds?: string[]
  /** Alias for selectedIds - Array of IDs for controlled selection */
  value?: string[]
  /** Array of IDs for default selection in uncontrolled mode */
  defaultSelectedIds?: string[]
  /** Alias for defaultSelectedIds - Array of IDs for default selection in uncontrolled mode */
  defaultValue?: string[]
  /**
   * Pre-seed the internal options list with these items before any async fetch completes.
   * Useful when a controlled `selectedIds`/`value` is set on initial render but the dynamic
   * options function hasn't been called yet (e.g. a form loaded in edit mode). Items are
   * merged into `allOptions` so the trigger label can resolve option names immediately.
   * Duplicates (matched by `optionKey`) are never added twice.
   */
  seedOptions?: T[]
  /** Text shown when no results match search. Falls back to translations context or default. */
  noResultsLabel?: string
  /** Props for the 'no results' div */
  noResultsDivProps?: React.HTMLAttributes<HTMLDivElement>
  /** Minimum width for the picker button when menu is open */
  triggerMinWidthMenuOpen?: string
  /** Custom renderer for the button label */
  renderTriggerLabel?: (params: {
    selectedIds: string[]
    selectedItems: T[]
    totalItems: number
    totalSelected: number
    isOpen: boolean
  }) => ReactNode
  /**
   * Text display strategy when triggerLabelMode is 'text'.
   * - 'summary': Shows the first selected item followed by "+N more" (default)
   * - 'list': Shows a comma-delimited list of selected items
   */
  triggerTextMode?: BasicPickerTriggerTextMode
  /**
   * Mode for displaying trigger label content.
   * - 'text': Shows selected items as text (default behavior)
   * - 'tags': Shows selected items as removable tags above the trigger button
   */
  triggerLabelMode?: 'text' | 'tags'
  /**
   * Whether tags should be removable when triggerLabelMode is 'tags'.
   * When undefined (default), tags are removable if there are selections and the component is not disabled.
   * When true, tags are always removable (unless disabled).
   * When false, tags are never removable.
   */
  areTagsRemovable?: boolean
  /**
   * Variant to use for tags when triggerLabelMode is 'tags'.
   * When provided, this overrides the automatic variant selection based on textVariant and disabled state.
   * Defaults to 'light' when no textVariant is set.
   */
  tagVariant?: BasicTagVariant
  /**
   * Resolves the variant for an individual selected tag when triggerLabelMode is 'tags'.
   * When undefined, BasicPicker falls back to tagVariant and the default variant resolution.
   */
  getTagVariant?: (item: T) => BasicTagVariant | undefined
  /**
   * Size to use for tags when triggerLabelMode is 'tags'.
   * Defaults to 'micro' if not specified.
   */
  tagSize?: BasicTagSize
  /**
   * Shape to use for tags when triggerLabelMode is 'tags'.
   * Can be 'tag' (default) or 'pill' for fully rounded tags.
   */
  tagShape?: BasicTagShape
  /**
   * Maximum width for tags when triggerLabelMode is 'tags'.
   * Can be a string (e.g., '20em', '200px') or a number (interpreted as pixels).
   * Set to null to allow tags to grow without constraint.
   * Defaults to '20em' if not specified.
   */
  tagMaxWidth?: string | number | null
  /** Props for the Popover component */
  popoverProps?: Omit<
    React.ComponentProps<typeof Popover>,
    'children' | 'style'
  >
  /**
   * Width for the popover content.
   * When provided, overrides the default behavior of matching the trigger button width.
   * Can be a CSS width value (e.g., '400px', '20rem', 'fit-content') or 'auto'.
   * Defaults to matching the trigger button width if not specified.
   */
  popoverWidth?: string
  /** Whether to show the header above the gridlist at all. This includes the clear buttons and the total & selected text */
  showPopoverHeader?: boolean
  /** Whether to show a clear button above the trigger button when there is a selection and the menu is closed */
  isClearable?: boolean
  /** Whether the clear button should be part of the tab loop. Defaults to false. */
  isClearButtonFocusable?: boolean
  /** Aria label for the clear button. Falls back to translations context or default. */
  clearButtonAriaLabel?: string
  /** Icon for the clear button */
  clearButtonIcon?: ReactNode
  /** Whether to show the "Select all" button in the popover. Defaults to true. */
  showPopoverSelectAll?: boolean
  /**
   * Maximum number of options for which the "Select all" button stays enabled.
   * When the number of currently selectable options exceeds this threshold, the
   * "Select all" button is **disabled** (not hidden) so the user narrows the list
   * with the search filter first. This avoids selecting very large — and, for
   * paginated/server-side filters, only partially loaded — option sets that build
   * unwieldy filter URLs and silently omit unloaded pages.
   *
   * The count is the larger of the currently loaded/filtered options and the
   * backend-reported total (when known). If more pages remain to be loaded
   * (`hasMore`), the button is disabled regardless of the loaded count, because
   * "Select all" can only ever act on the loaded page.
   *
   * Defaults to `20`. Set to `null` (or `Infinity`) to disable the threshold
   * entirely and always allow "Select all" (previous behavior).
   */
  selectAllThreshold?: number | null
  /**
   * Content for the info tooltip shown next to "Select all" whenever a
   * `selectAllThreshold` applies. It explains what "Select all" does and why it
   * may be disabled, and is shown regardless of the current enabled/disabled
   * state.
   *
   * Can be a plain string, or a callback that receives the active threshold so
   * the copy can reference it (e.g. "…when more than 20 match…"). Falls back to
   * the translations context or a sensible default that includes the threshold.
   */
  selectAllDisabledLabel?: string | ((threshold: number) => ReactNode)
  /** Whether to show the "Clear all" button in the popover. Defaults to true. */
  showPopoverClear?: boolean
  /**
   * Label for the "Create new user" action. If provided, enables the feature to create a new user
   * when search doesn't match any results and the search term is a valid email.
   * The search term will be automatically displayed in bold after this label.
   * @example "Create new admin:" will render as "Create new admin: user@example.com"
   */
  createNewUserLabel?: string | null
  /** Handler called when the create new user action is clicked */
  onCreateNewUser?: (email: string) => void
  /** Debounce delay in milliseconds for dynamic options callback. Defaults to 300ms. */
  debounceDelay?: number
  /** External loading state indicator when using dynamic options. When provided, loading is managed externally. */
  isLoading?: boolean
  /**
   * Whether to preload options data before the picker is opened.
   * When false (default), dynamic options will only be fetched when the picker is opened.
   * When true, options will be fetched immediately based on search term changes.
   * This only applies to dynamic options (when options prop is a function).
   */
  preloadOptions?: boolean
  /**
   * When true, disables caching of fetched results.
   * By default (false/undefined), all loaded pages for each search term are cached together,
   * including pagination state. This allows users to return to a previous search term and see
   * all previously loaded data without waiting for it to reload.
   * Set to true to fetch fresh data every time.
   * This only applies to dynamic options (when options prop is a function).
   */
  suppressCache?: boolean
  /**
   * Key to control cache invalidation. When this value changes, the cache will be cleared.
   * This provides a declarative way to clear the cache from the parent component.
   * For example, you can pass a timestamp or counter that you increment when you want to force a refresh.
   * This only applies to dynamic options (when options prop is a function).
   */
  cacheKey?: string | number
  /**
   * Duration in milliseconds for how long cached results should be considered valid.
   * After this time, cached results will be considered stale and refetched.
   * Defaults to 300000ms (5 minutes).
   * Set to Infinity to cache indefinitely (not recommended).
   * Set to 0 to effectively disable caching (same as suppressCache=true).
   * This only applies to dynamic options (when options prop is a function).
   */
  cacheDuration?: number
  /**
   * Minimum number of characters required before triggering a search for dynamic options.
   * When set to 0 (default), search will trigger immediately when the picker opens or on any search term change.
   * When set to a value > 0, search will only trigger once the search term reaches the minimum length.
   * This only applies to dynamic options (when options prop is a function).
   */
  minSearchLength?: number
  /**
   * Maximum number of characters allowed in the search input.
   * Defaults to 50 characters.
   */
  maxSearchLength?: number
  /**
   * Custom loading indicator to display while options are being loaded.
   */
  loadingOptionsDisplay?: ReactNode
  /**
   * Threshold (in pixels) from the bottom of the scrollable area to trigger loading more results.
   * When the user scrolls within this many pixels from the bottom, the next page will be loaded.
   * Defaults to 200 pixels, which triggers loading when the user is about 200px from the bottom.
   * Set to 0 to only load when reaching the exact bottom.
   * Larger values (e.g., 500) will load the next page earlier as the user scrolls.
   * This only applies to dynamic options with pagination (when options prop is a function returning PaginatedOptionsResponse).
   */
  loadMoreThreshold?: number

  /**
   * Invalid state - when true, applies error styling to the control
   */
  isInvalid?: boolean
  /**
   * errorMessage - when provided, shows error validation message below the control
   */
  errorMessage?: ReactNode
  /**
   * An optional description to show below the label and above the control
   */
  description?: ReactNode
  /**
   * Whether to highlight the control with border-control-highlight-border
   */
  isHighlighted?: boolean
  /**
   * Override the default data-testid selector
   */
  testId?: string
  /**
   * Set the data-testid-key attribute
   */
  testIdKey?: string
  /** Whether the picker is in read-only mode. Merged with FormContext. */
  isReadOnly?: boolean
  /**
   * Whether the picker is in a loading state (form-level skeleton loading).
   * When true, renders a skeleton placeholder instead of the control.
   * Falls back to FormContext.isLoading if not provided.
   * Note: This is distinct from the `isLoading` prop which controls async option loading.
   */
  isFormLoading?: boolean
  /**
   * When the field is in read-only mode, formats the selected items to a display string.
   * Receives the array of selected IDs and the currently resolved items.
   * If omitted, falls back to joining item labels with ", ".
   */
  readOnlyDisplayValue?: (
    selectedIds: string[],
    resolvedItems: T[]
  ) => string | undefined
  /**
   * Whether multiple items can be selected at once.
   * Defaults to `true` (current behaviour: checkboxes, select-all, etc.).
   * When `false`, only one item can be selected at a time and the list renders
   * radio-button affordances. The popover closes automatically after a selection
   * and multi-select-only UI (select all, clear all, show all) is hidden.
   */
  multiple?: boolean
}

/**
 * Default `selectAllThreshold`: the number of selectable options above which
 * "Select all" is disabled. Exported so consumers can reason about the default
 * (e.g. to skip the threshold for fixed lists that can never exceed it) instead
 * of duplicating the magic number.
 */
export const DEFAULT_SELECT_ALL_THRESHOLD = 20

/**
 * Shared styling for the popover header's "Select all" / "Clear all" actions.
 * Keeps the ghost variant's bold, base-color text but strips its padding and
 * filled hover box (`p-0`, transparent hover) so the adjacent info icon reads
 * as part of "Select all" instead of floating between the buttons; hover shows
 * an underline instead. The disabled state (only active when the button is
 * actually disabled) is dimmed with a not-allowed cursor — the ghost token
 * alone is too subtle.
 */
const HEADER_ACTION_BUTTON_CLASSES =
  'p-0 h-auto rounded-sm data-[hovered]:bg-transparent data-[hovered]:text-inherit data-[hovered]:underline underline-offset-2 data-[disabled]:opacity-60 data-[disabled]:no-underline data-[disabled]:pointer-events-auto data-[disabled]:cursor-not-allowed'

export function BasicPicker<T extends object>({
  options = [],
  optionKey = 'id' as keyof T & string,
  optionLabel = 'name' as keyof T & string,
  onChange,
  onChangeBehavior = 'immediate',
  immediateChangeDebounceMs = 250,
  selectedIds,
  value,
  defaultSelectedIds,
  defaultValue,
  seedOptions,
  renderTriggerLabel,
  triggerTextMode = 'summary',
  triggerLabelMode = 'text',
  areTagsRemovable,
  tagVariant,
  getTagVariant,
  tagSize,
  tagShape,
  tagMaxWidth,
  noResultsDivProps = {},
  triggerMinWidthMenuOpen,
  id,
  iconAfter,
  className,
  popoverProps = {},
  popoverWidth,
  isClearable = true,
  isClearButtonFocusable = false,
  clearButtonIcon,
  showPopoverSelectAll = true,
  selectAllThreshold = DEFAULT_SELECT_ALL_THRESHOLD,
  showPopoverClear = true,
  showPopoverHeader = true,
  triggerTextClassName,
  textVariant,
  label: labelProp,
  labelId: labelIdProp,
  controlId: controlIdProp,
  labelPosition = 'top-left',
  labelPortalTarget,
  triggerLabelMaxWidth = undefined,
  triggerLabelReservedWidth = undefined,
  createNewUserLabel = null,
  onCreateNewUser,
  debounceDelay = 300,
  isLoading: externalIsLoading,
  preloadOptions = false,
  suppressCache,
  cacheKey,
  cacheDuration = 300000, // 5 minutes default
  minSearchLength = 0,
  maxSearchLength = 50,
  loadMoreThreshold = 200,
  isInvalid = false,
  errorMessage,
  description,
  isHighlighted = false,
  loadingOptionsDisplay = (
    <div
      data-testid={PickerSelectors.loading}
      className="p-4 text-center text-muted-foreground"
    >
      <LoadingSpinner />
    </div>
  ),
  size = 'md',
  isDisabled: isDisabledProp,
  isReadOnly: isReadOnlyProp,
  isFormLoading: isFormLoadingProp,
  multiple = true,
  testId,
  testIdKey,
  readOnlyDisplayValue,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledby,
  // Get translations for defaults, with prop overrides
  ...restProps
}: BasicPickerProps<T>) {
  // Get context values
  const context = useFormContext()

  // Use prop value if provided, otherwise fall back to context
  const label = labelProp
  const isDisabled = isDisabledProp ?? context?.isDisabled
  const isReadOnly = isReadOnlyProp ?? context?.isReadOnly
  const isFormLoading = isFormLoadingProp ?? context?.isLoading

  // Get translations with defaults
  const uniqueControlId = useId()
  const buttonId =
    controlIdProp ?? id ?? `basic-picker-button-${uniqueControlId}`
  // Id for the visually-hidden text describing why "Select all" is disabled, so
  // the disabled button keeps its "Select all" accessible name while still
  // announcing the reason via aria-describedby.
  const selectAllDisabledDescriptionId = `basic-picker-select-all-disabled-${uniqueControlId}`
  const uniqueLabelId = useId()
  const labelId =
    labelIdProp ?? (label ? `basic-picker-label-${uniqueLabelId}` : undefined)
  const resolvedAriaLabelledby = ariaLabelledby || (label ? labelId : undefined)

  const { translations: pickerTranslations } = useBasicPickerTranslations()

  // Use translations with prop overrides
  const showAllLabel = restProps.showAllLabel // Keep undefined if not provided
  const selectAllLabel =
    restProps.selectAllLabel ||
    pickerTranslations.selectAllLabel ||
    'Select all'
  const clearAllLabel =
    restProps.clearAllLabel || pickerTranslations.clearAllLabel || 'Clear all'
  const selectAllDisabledLabel =
    restProps.selectAllDisabledLabel ||
    pickerTranslations.selectAllDisabledLabel ||
    ((threshold: number) =>
      `Selects all matching options. Disabled when more than ${threshold} match — narrow the search to enable it.`)
  // Resolve the label to display content, passing the active numeric threshold
  // when the label is a callback. (The threshold is always a finite number when
  // the info affordance is shown; the fallback is unused.)
  const selectAllDisabledContent =
    typeof selectAllDisabledLabel === 'function'
      ? selectAllDisabledLabel(
          typeof selectAllThreshold === 'number' ? selectAllThreshold : 20
        )
      : selectAllDisabledLabel
  const selectedCountLabel =
    restProps.selectedCountLabel === null
      ? null
      : restProps.selectedCountLabel ||
        pickerTranslations.selectedCountLabel ||
        'selected'
  const totalCountLabel =
    restProps.totalCountLabel === null
      ? null
      : restProps.totalCountLabel ||
        pickerTranslations.totalCountLabel ||
        'total'
  const placeholderText =
    restProps.placeholder || pickerTranslations.searchPlaceholder || 'Search...'
  const placeholder = (
    <span className="text-muted-foreground pointer-events-none text-sm whitespace-nowrap font-normal">
      {placeholderText}
    </span>
  )
  const noResultsLabel =
    restProps.noResultsLabel ||
    pickerTranslations.noResultsLabel ||
    'No results found'
  const gridListAriaProps = ariaLabelledby
    ? { 'aria-labelledby': ariaLabelledby }
    : {
        'aria-label':
          ariaLabel || (typeof label === 'string' ? label : 'Available options')
      }
  const clearButtonAriaLabel =
    restProps.clearButtonAriaLabel ||
    pickerTranslations.clearButtonAriaLabel ||
    'Clear selection'

  // Set default clearButtonIcon based on size if not provided
  const finalClearButtonIcon =
    clearButtonIcon !== undefined
      ? clearButtonIcon
      : getClearButtonIcon(normalizeSize(size))

  const {
    className: popoverClassName,
    placement: explicitPopoverPlacement,
    ...popoverPropsRest
  } = popoverProps
  const popoverPlacement =
    explicitPopoverPlacement ??
    (triggerLabelMode === 'tags' ? 'top start' : 'bottom start')
  const [searchTerm, setSearchTerm] = useState('')
  // Internal state for when selectedIds/value is not provided (uncontrolled mode)
  // Initialize with defaultSelectedIds or defaultValue if provided
  const [internalSelectedIds, setInternalSelectedIds] = useState<string[]>(
    defaultSelectedIds || defaultValue || []
  )
  const [pendingSelectedIds, setPendingSelectedIds] = useState<string[] | null>(
    null
  )
  // State to store the button width when popover opens
  const [triggerWidth, setTriggerWidth] = useState<string>('auto')
  const [isOpen, setIsOpen] = useState(false)
  // When true, shows a loading animation inside the trigger button while doing the
  // initial (cold) async fetch. The popover stays visually closed until data arrives.
  const [isTriggerLoading, setIsTriggerLoading] = useState(false)
  // High-water floor for the popover's height, so it never shrinks as the
  // result set is filtered — and, when it opens upward (trigger near the bottom
  // of the viewport), its top edge doesn't jump.
  const [popoverMinHeight, setPopoverMinHeight] = useState(0)
  // The popover's width at the moment it opened, kept as a min-width floor for
  // the rest of the session so filtering can't shrink it. See the layout effect
  // below for why a single measurement (not an observed one) is what's safe.
  const [lockedPopoverWidth, setLockedPopoverWidth] = useState<number | null>(
    null
  )
  // Track if user has explicitly unchecked Show All (to distinguish from default Show All mode)
  const [hasUncheckedShowAll, setHasUncheckedShowAll] = useState(false)

  // Dynamic options state
  const [dynamicOptions, setDynamicOptions] = useState<T[]>([])
  const dynamicOptionsRef = useRef<T[]>([])
  const [internalIsLoading, setInternalIsLoading] = useState(false)
  const [allOptions, setAllOptions] = useState<T[]>([]) // Combined options for selection tracking

  // Pagination state for infinite scroll
  const [currentPage, setCurrentPage] = useState(0)
  const [hasMore, setHasMore] = useState(false)
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  const [dynamicOptionsTotalCount, setDynamicOptionsTotalCount] = useState<
    number | null
  >(null)

  // Flag to track if we're in the middle of internal state reconciliation
  const isReconciling = useRef(false)
  // Request guards to prevent stale async responses from overwriting latest state
  const latestSearchRequestId = useRef(0)
  const latestLoadMoreRequestId = useRef(0)
  const latestOpenRequestId = useRef(0)
  // Ref to store search term clear timeout for cleanup
  const searchClearTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  // Cache to store fetched results by search term to prevent unnecessary reloads
  // Stores items, pagination state (hasMore, page), and timestamp for each search term
  const fetchedResultsCache = useRef<
    Map<
      string,
      {
        items: T[]
        hasMore: boolean
        page: number
        timestamp: number
        totalCount: number | null
      }
    >
  >(new Map())
  // Ref for the sentinel element used for infinite scroll detection
  const sentinelRef = useRef<HTMLDivElement>(null)
  // Ref to store the latest loadMoreItems function to avoid recreating the observer
  const loadMoreItemsRef = useRef<(() => Promise<void>) | null>(null)
  // Ref for the scrollable container to attach scroll listener
  const scrollContainerRef = useRef<HTMLDivElement>(null)
  // Ref for the options container used by the ResizeObserver that enforces min-height.
  const optionsContainerRef = useRef<HTMLDivElement>(null)
  // Flag to track if we've already triggered loading on scroll for this search term
  const hasTriggeredScrollLoad = useRef(false)
  // Timeout to detect when scrolling has stopped
  const scrollEndTimeout = useRef<NodeJS.Timeout | null>(null)
  const deferredSelectionBaselineRef = useRef<string[] | null>(null)
  const debouncedSelectionChangeTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const debouncedSelectedIdsRef = useRef<string[] | null>(null)
  const lastEmittedSelectedIdsRef = useRef<string[] | null>(null)

  // Determine if we're using dynamic options
  const isDynamicOptions = typeof options === 'function'
  // Use external loading state if provided, otherwise use internal state
  const isLoading =
    externalIsLoading !== undefined ? externalIsLoading : internalIsLoading

  // Determine if we're in controlled mode by checking if selectedIds or value is defined
  // value is an alias for selectedIds for compatibility with other components
  const isControlled = selectedIds !== undefined || value !== undefined
  // Use either the controlled value (preferring value over selectedIds) or the internal state
  const committedSelectedIds = isControlled
    ? (value ?? selectedIds ?? [])
    : internalSelectedIds
  const effectiveSelectedIds = pendingSelectedIds ?? committedSelectedIds
  const previousCommittedSelectedIdsRef = useRef(committedSelectedIds)

  const getOptionTextValue = useCallback(
    (item: T): string => {
      if ('stringLabel' in item && typeof item.stringLabel === 'string') {
        return item.stringLabel
      }

      return String(item[optionLabel])
    },
    [optionLabel]
  )

  // Get the current options array
  const currentOptions = isDynamicOptions ? dynamicOptions : options

  const resolveSelectedItemsFromIds = useCallback(
    (ids: string[]) =>
      ids
        .map(id => allOptions.find(opt => String(opt[optionKey]) === id))
        .filter((item): item is T => item !== undefined),
    [allOptions, optionKey]
  )

  const emitSelectionChange = useCallback(
    (ids: string[]) => {
      if (onChange && !isReconciling.current) {
        onChange(resolveSelectedItemsFromIds(ids))
      }
    },
    [onChange, resolveSelectedItemsFromIds]
  )

  const clearScheduledImmediateSelectionChange = useCallback(() => {
    if (debouncedSelectionChangeTimeoutRef.current) {
      clearTimeout(debouncedSelectionChangeTimeoutRef.current)
      debouncedSelectionChangeTimeoutRef.current = null
    }
  }, [])

  const flushScheduledImmediateSelectionChange = useCallback(() => {
    const nextSelectedIds = debouncedSelectedIdsRef.current

    clearScheduledImmediateSelectionChange()
    debouncedSelectedIdsRef.current = null

    if (!nextSelectedIds) {
      return
    }

    lastEmittedSelectedIdsRef.current = nextSelectedIds
    emitSelectionChange(nextSelectedIds)
  }, [clearScheduledImmediateSelectionChange, emitSelectionChange])

  const queueOrEmitSelectionChange = useCallback(
    (ids: string[]) => {
      if (onChangeBehavior === 'on-close' && isOpen) {
        if (deferredSelectionBaselineRef.current === null) {
          deferredSelectionBaselineRef.current = effectiveSelectedIds
        }

        setPendingSelectedIds(ids)
        return
      }

      setPendingSelectedIds(ids)

      if (immediateChangeDebounceMs <= 0) {
        clearScheduledImmediateSelectionChange()
        debouncedSelectedIdsRef.current = null
        lastEmittedSelectedIdsRef.current = ids
        emitSelectionChange(ids)
        return
      }

      debouncedSelectedIdsRef.current = ids
      clearScheduledImmediateSelectionChange()
      debouncedSelectionChangeTimeoutRef.current = setTimeout(() => {
        flushScheduledImmediateSelectionChange()
      }, immediateChangeDebounceMs)
    },
    [
      clearScheduledImmediateSelectionChange,
      effectiveSelectedIds,
      emitSelectionChange,
      flushScheduledImmediateSelectionChange,
      immediateChangeDebounceMs,
      isOpen,
      onChangeBehavior
    ]
  )

  const flushPendingSelectionChange = useCallback(() => {
    if (onChangeBehavior !== 'on-close') {
      deferredSelectionBaselineRef.current = null
      return
    }

    if (pendingSelectedIds === null) {
      deferredSelectionBaselineRef.current = null
      return
    }

    const nextSelectedIds = pendingSelectedIds
    const baselineSelectedIds =
      deferredSelectionBaselineRef.current ?? committedSelectedIds

    deferredSelectionBaselineRef.current = null

    if (areSelectedIdsEqual(nextSelectedIds, baselineSelectedIds)) {
      setPendingSelectedIds(null)
      return
    }

    lastEmittedSelectedIdsRef.current = nextSelectedIds
    emitSelectionChange(nextSelectedIds)
  }, [
    committedSelectedIds,
    emitSelectionChange,
    onChangeBehavior,
    pendingSelectedIds
  ])

  // Filter options based on search term (only for static options)
  const filteredOptions = isDynamicOptions
    ? currentOptions
    : options.filter((option: T) =>
        getOptionTextValue(option)
          .toLowerCase()
          .includes(searchTerm.toLowerCase())
      )

  // Check if all filtered options are selected
  // Memoized to avoid expensive recomputation
  const allFilteredSelected = useMemo(
    () =>
      showAllLabel &&
      filteredOptions.length > 0 &&
      filteredOptions.every(option =>
        effectiveSelectedIds.includes(String(option[optionKey]))
      ),
    [showAllLabel, filteredOptions, effectiveSelectedIds, optionKey]
  )

  // The "Select all" button is disabled once the number of selectable options
  // grows past `selectAllThreshold`. This keeps bulk selection tractable and,
  // for paginated/server-side filters, prevents selecting only the loaded page
  // while implying "everything" was captured (AI-14322 / AI-14321).
  const selectAllThresholdActive =
    selectAllThreshold != null && Number.isFinite(selectAllThreshold)
  const isSelectAllDisabledByThreshold = useMemo(() => {
    if (!selectAllThresholdActive) {
      return false
    }

    // More pages remain, so "Select all" could only ever grab the loaded page.
    if (hasMore) {
      return true
    }

    // Compare against the larger of the loaded/filtered count and any
    // backend-reported total so the threshold reflects the true selectable size.
    const loadedFilteredCount = filteredOptions.length
    const selectableOptionCount = Math.max(
      loadedFilteredCount,
      dynamicOptionsTotalCount ?? loadedFilteredCount
    )

    return selectableOptionCount > (selectAllThreshold as number)
  }, [
    selectAllThresholdActive,
    selectAllThreshold,
    hasMore,
    filteredOptions.length,
    dynamicOptionsTotalCount
  ])

  // "Select all" is disabled when there are no options to select (nothing
  // showing) — always, independent of the threshold — or when the threshold
  // applies.
  const isSelectAllDisabled =
    filteredOptions.length === 0 || isSelectAllDisabledByThreshold

  // When showAllLabel is defined:
  // - Empty array + !hasUncheckedShowAll means "Show All" is checked (all items selected)
  // - Empty array + hasUncheckedShowAll means nothing is selected
  // - Non-empty array means specific items are selected
  const isShowAllMode =
    showAllLabel && effectiveSelectedIds.length === 0 && !hasUncheckedShowAll

  // Normalize the effective selected IDs to always be empty when all items are selected
  // This ensures consistent behavior for the clear button icon while the popover is open
  const normalizedSelectedIds = useMemo(() => {
    // If showAllLabel is not provided, just return the effective IDs as-is
    if (!showAllLabel) return effectiveSelectedIds

    // If all filtered options are selected (full array), normalize to empty array
    // This makes it behave like Show All mode for UI purposes (showing ChevronDown instead of X)
    if (allFilteredSelected && effectiveSelectedIds.length > 0) {
      return []
    }

    return effectiveSelectedIds
  }, [showAllLabel, effectiveSelectedIds, allFilteredSelected])

  // Debounced search effect for dynamic options
  useEffect(() => {
    // Skip if not using dynamic options
    if (!isDynamicOptions) return

    let isCancelled = false

    // If preloadOptions is false (default), only fetch when picker is open
    if (!preloadOptions && !isOpen) {
      if (externalIsLoading === undefined) {
        setInternalIsLoading(false)
      }
      return
    }

    const activeRequestId = ++latestSearchRequestId.current

    // Check if search term meets minimum length requirement
    if (searchTerm.length < minSearchLength) {
      if (isCancelled || activeRequestId !== latestSearchRequestId.current) {
        return
      }
      // Clear options when search term is too short
      setDynamicOptions([])
      setHasMore(false)
      setCurrentPage(0)
      setDynamicOptionsTotalCount(null)
      // Only set internal loading if external loading is not provided
      if (externalIsLoading === undefined) {
        setInternalIsLoading(false)
      }
      return
    }

    // Check if this search term has already been fetched (if caching is not suppressed)
    if (!suppressCache) {
      const cachedResults = fetchedResultsCache.current.get(searchTerm)
      if (cachedResults !== undefined) {
        // Check if cache is still valid based on cacheDuration
        const now = Date.now()
        const cacheAge = now - cachedResults.timestamp
        if (cacheAge < cacheDuration) {
          if (
            isCancelled ||
            activeRequestId !== latestSearchRequestId.current
          ) {
            return
          }
          // Cache is still valid - restore cached results with pagination state
          setDynamicOptions(cachedResults.items)
          setCurrentPage(cachedResults.page)
          setHasMore(cachedResults.hasMore)
          setDynamicOptionsTotalCount(cachedResults.totalCount)
          return // Skip fetching if already loaded
        }
        // Cache is stale - remove it and continue to fetch fresh data
        fetchedResultsCache.current.delete(searchTerm)
      }
    }

    const timeoutId = setTimeout(async () => {
      if (isCancelled || activeRequestId !== latestSearchRequestId.current) {
        return
      }
      // Double-check after debounce delay to avoid race conditions (if caching is not suppressed)
      if (!suppressCache) {
        const cachedResultsAfterDelay =
          fetchedResultsCache.current.get(searchTerm)
        if (cachedResultsAfterDelay !== undefined) {
          // Check if cache is still valid based on cacheDuration
          const now = Date.now()
          const cacheAge = now - cachedResultsAfterDelay.timestamp
          if (cacheAge < cacheDuration) {
            if (
              isCancelled ||
              activeRequestId !== latestSearchRequestId.current
            ) {
              return
            }
            // Cache is still valid
            setDynamicOptions(cachedResultsAfterDelay.items)
            setCurrentPage(cachedResultsAfterDelay.page)
            setHasMore(cachedResultsAfterDelay.hasMore)
            setDynamicOptionsTotalCount(cachedResultsAfterDelay.totalCount)
            return
          }
          // Cache is stale - remove it and continue to fetch
          fetchedResultsCache.current.delete(searchTerm)
        }
      }

      // Reset pagination state for new search
      setCurrentPage(0)
      setHasMore(false)

      // Only set internal loading if external loading is not provided
      if (externalIsLoading === undefined) {
        setInternalIsLoading(true)
      }

      try {
        const result = Array.isArray(options)
          ? options
          : await options(searchTerm, 0) // Pass page 0 for initial fetch

        if (isCancelled || activeRequestId !== latestSearchRequestId.current) {
          return
        }

        // Check if result is a paginated response
        const isPaginated =
          !Array.isArray(result) &&
          typeof result === 'object' &&
          'items' in result &&
          'hasMore' in result

        const items = isPaginated
          ? (result as PaginatedOptionsResponse<T>).items
          : (result as T[])
        const hasMoreItems = isPaginated
          ? (result as PaginatedOptionsResponse<T>).hasMore
          : false
        const totalCount = isPaginated
          ? ((result as PaginatedOptionsResponse<T>).totalCount ??
            (hasMoreItems ? null : items.length))
          : items.length

        setDynamicOptions(items)
        setHasMore(hasMoreItems)
        setDynamicOptionsTotalCount(totalCount)

        // Cache the fetched results with pagination state and timestamp (if caching is not suppressed)
        if (!suppressCache) {
          fetchedResultsCache.current.set(searchTerm, {
            items,
            hasMore: hasMoreItems,
            page: 0,
            timestamp: Date.now(),
            totalCount
          })
        }

        // Update allOptions to include new options for selection tracking
        setAllOptions(prevAll => {
          const newOptions = items
          const combined = [...prevAll]
          newOptions.forEach(newOpt => {
            if (
              !combined.find(
                existing =>
                  String(existing[optionKey]) === String(newOpt[optionKey])
              )
            ) {
              combined.push(newOpt)
            }
          })
          return combined
        })
      } catch (error) {
        if (isCancelled || activeRequestId !== latestSearchRequestId.current) {
          return
        }
        console.error('Error fetching dynamic options:', error)
        setDynamicOptions([])
        setHasMore(false)
        setDynamicOptionsTotalCount(null)
      } finally {
        if (
          !isCancelled &&
          activeRequestId === latestSearchRequestId.current &&
          externalIsLoading === undefined
        ) {
          // Only set internal loading if external loading is not provided
          setInternalIsLoading(false)
        }
      }
    }, debounceDelay)

    return () => {
      isCancelled = true
      clearTimeout(timeoutId)
    }
  }, [
    searchTerm,
    isDynamicOptions,
    options,
    debounceDelay,
    externalIsLoading,
    optionKey,
    preloadOptions,
    isOpen,
    minSearchLength,
    suppressCache,
    cacheDuration
  ])

  // Invalidate any in-flight load-more request when search term changes
  useEffect(() => {
    latestLoadMoreRequestId.current += 1
    setIsLoadingMore(false)
  }, [searchTerm])

  useEffect(() => {
    dynamicOptionsRef.current = dynamicOptions
  }, [dynamicOptions])

  // Clear cache when options function changes or when suppressCache is toggled
  useEffect(() => {
    if (isDynamicOptions) {
      fetchedResultsCache.current.clear()
    }
  }, [options, isDynamicOptions, suppressCache])

  // Clear cache when cacheKey changes (provides declarative cache invalidation)
  useEffect(() => {
    if (isDynamicOptions && cacheKey !== undefined) {
      fetchedResultsCache.current.clear()
    }
  }, [cacheKey, isDynamicOptions])

  // Function to load more items for infinite scroll
  const loadMoreItems = useCallback(async () => {
    if (
      !isDynamicOptions ||
      !hasMore ||
      isLoadingMore ||
      typeof options !== 'function'
    )
      return

    const requestId = ++latestLoadMoreRequestId.current
    setIsLoadingMore(true)
    try {
      const nextPage = currentPage + 1
      const result = await options(searchTerm, nextPage)

      if (requestId !== latestLoadMoreRequestId.current) {
        return
      }

      // Check if result is a paginated response
      const isPaginated =
        !Array.isArray(result) &&
        typeof result === 'object' &&
        'items' in result &&
        'hasMore' in result

      const items = isPaginated
        ? (result as PaginatedOptionsResponse<T>).items
        : (result as T[])
      const hasMoreItems = isPaginated
        ? (result as PaginatedOptionsResponse<T>).hasMore
        : false

      // Append new items to existing options, avoiding duplicates
      const mergedDynamicOptions = [...dynamicOptionsRef.current]
      items.forEach(newItem => {
        if (
          !mergedDynamicOptions.find(
            existing =>
              String(existing[optionKey]) === String(newItem[optionKey])
          )
        ) {
          mergedDynamicOptions.push(newItem)
        }
      })
      dynamicOptionsRef.current = mergedDynamicOptions
      setDynamicOptions(mergedDynamicOptions)
      setHasMore(hasMoreItems)
      setCurrentPage(nextPage)
      const totalCount = isPaginated
        ? ((result as PaginatedOptionsResponse<T>).totalCount ??
          (hasMoreItems
            ? dynamicOptionsTotalCount
            : mergedDynamicOptions.length))
        : mergedDynamicOptions.length
      setDynamicOptionsTotalCount(totalCount ?? null)

      // Update cache with accumulated results (if caching is not suppressed)
      if (!suppressCache) {
        // Update cache with the full accumulated state and current timestamp
        fetchedResultsCache.current.set(searchTerm, {
          items: mergedDynamicOptions,
          hasMore: hasMoreItems,
          page: nextPage,
          timestamp: Date.now(),
          totalCount: totalCount ?? null
        })
      }

      // Update allOptions to include new options for selection tracking
      setAllOptions(prevAll => {
        const combined = [...prevAll]
        items.forEach(newOpt => {
          if (
            !combined.find(
              existing =>
                String(existing[optionKey]) === String(newOpt[optionKey])
            )
          ) {
            combined.push(newOpt)
          }
        })
        return combined
      })
    } catch (error) {
      if (requestId !== latestLoadMoreRequestId.current) {
        return
      }
      console.error('Error loading more options:', error)
      setHasMore(false)
    } finally {
      if (requestId === latestLoadMoreRequestId.current) {
        setIsLoadingMore(false)
      }
    }
  }, [
    isDynamicOptions,
    hasMore,
    isLoadingMore,
    options,
    currentPage,
    searchTerm,
    optionKey,
    suppressCache
  ])

  // Update the ref whenever loadMoreItems changes
  useEffect(() => {
    loadMoreItemsRef.current = loadMoreItems
  }, [loadMoreItems])

  // Set up scroll event listener to trigger loading on any scroll
  useEffect(() => {
    const scrollContainer = scrollContainerRef.current
    if (!scrollContainer || !hasMore || !isOpen) return

    const handleScroll = () => {
      // Trigger loading on transition from not scrolling to scrolling
      if (
        !hasTriggeredScrollLoad.current &&
        !isLoadingMore &&
        loadMoreItemsRef.current
      ) {
        hasTriggeredScrollLoad.current = true
        loadMoreItemsRef.current()
      }

      // Clear existing timeout
      if (scrollEndTimeout.current) {
        clearTimeout(scrollEndTimeout.current)
      }

      // Set timeout to detect when scrolling has stopped
      scrollEndTimeout.current = setTimeout(() => {
        // Reset flag after scrolling stops (150ms of no scroll events)
        hasTriggeredScrollLoad.current = false
      }, 150)
    }

    scrollContainer.addEventListener('scroll', handleScroll, { passive: true })

    return () => {
      scrollContainer.removeEventListener('scroll', handleScroll)
      if (scrollEndTimeout.current) {
        clearTimeout(scrollEndTimeout.current)
      }
    }
  }, [hasMore, isOpen, isLoadingMore])

  // Reset scroll load flag when search term changes or when starting fresh
  useEffect(() => {
    hasTriggeredScrollLoad.current = false
  }, [searchTerm, isOpen])

  // Set up IntersectionObserver for infinite scroll (fallback for when content is already visible)
  useEffect(() => {
    if (!sentinelRef.current || !hasMore || !isOpen) return

    const observer = new IntersectionObserver(
      entries => {
        if (
          entries[0].isIntersecting &&
          !isLoadingMore &&
          loadMoreItemsRef.current
        ) {
          loadMoreItemsRef.current()
        }
      },
      {
        threshold: 0.1,
        // Use rootMargin to trigger loading before reaching the sentinel
        // Positive bottom margin brings the intersection point higher
        rootMargin: `0px 0px ${loadMoreThreshold}px 0px`
      }
    )

    observer.observe(sentinelRef.current)

    return () => {
      observer.disconnect()
    }
  }, [hasMore, isOpen, isLoadingMore, loadMoreThreshold])

  // Initialize allOptions with static options
  useEffect(() => {
    if (!isDynamicOptions) {
      setAllOptions(options)
    }
  }, [options, isDynamicOptions])

  // Merge seed options into allOptions so that controlled selectedIds can be resolved
  // to display names before the dynamic options function has been called (e.g. edit mode).
  useEffect(() => {
    if (seedOptions && seedOptions.length > 0) {
      setAllOptions(prevAll => {
        const existingIds = new Set(prevAll.map(opt => String(opt[optionKey])))
        const newOpts = seedOptions.filter(
          opt => !existingIds.has(String(opt[optionKey]))
        )
        return newOpts.length > 0 ? [...newOpts, ...prevAll] : prevAll
      })
    }
  }, [seedOptions, optionKey])

  // Get the selected options as array of objects
  // Use normalizedSelectedIds so that when all items are selected, we treat it as empty (Show All mode)
  const selectedItems: T[] = normalizedSelectedIds
    .map(id => allOptions.find(opt => String(opt[optionKey]) === id))
    .filter((item): item is T => item !== undefined)

  const renderSelectedCountText = (count: number): ReactNode => {
    if (selectedCountLabel === null) {
      return `${count}`
    }

    if (typeof selectedCountLabel === 'function') {
      return selectedCountLabel(count)
    }

    return `${count} ${selectedCountLabel}`
  }

  const renderTotalCountText = (): ReactNode => {
    const loadedCount = filteredOptions.length
    const totalCount = dynamicOptionsTotalCount ?? loadedCount
    const context: BasicPickerCountLabelContext = {
      loadedCount,
      totalCount,
      hasMore: hasMore || loadedCount < totalCount
    }

    if (typeof totalCountLabel === 'function') {
      return totalCountLabel(totalCount, context)
    }

    if (context.hasMore && loadedCount < totalCount) {
      return `${loadedCount}/${totalCount} ${totalCountLabel}`
    }

    return `${totalCount} ${totalCountLabel}`
  }

  const selectedOptionNames = () => {
    const totalSelected = normalizedSelectedIds.length
    const totalItems = dynamicOptionsTotalCount ?? currentOptions.length

    // In tags mode with selected items, visible content is rendered in the tag
    // overlay. Empty tags mode still uses the normal trigger label so placeholder
    // alignment, color, and size match non-tags mode.
    if (showingTags && totalSelected > 0) {
      // Dynamic pickers can have selected IDs before any of their labels have
      // resolved (e.g. a filter restored from a URL before the options list —
      // or an external label lookup — has loaded). The tag overlay only
      // renders once at least one tag resolves, so without this fallback the
      // trigger sits blank with nothing indicating it's still working.
      if (selectedItems.length === 0 && isDynamicOptions) {
        const countLabel = renderSelectedCountText(totalSelected)

        return isLoading ? (
          <span
            className="inline-flex items-center gap-1"
            data-testid={PickerSelectors.triggerTagsLoading}
          >
            {countLabel}
            <LoadingSpinner width="16px" />
          </span>
        ) : (
          countLabel
        )
      }

      return '' // No visible text
    }

    // If the renderTriggerLabel prop is provided, use it
    if (renderTriggerLabel) {
      return renderTriggerLabel({
        selectedIds: normalizedSelectedIds,
        selectedItems,
        totalItems,
        totalSelected,
        isOpen
      })
    }
    // For icon size with selections, show the icon instead of text
    if (size === 'icon' && iconAfter) {
      return iconAfter
    }

    // Default rendering logic
    // If showAllLabel is provided and either in Show All mode OR nothing is selected, show the showAllLabel
    if (showAllLabel && (isShowAllMode || totalSelected === 0)) {
      return showAllLabel
    }

    if (totalSelected === 0) {
      return placeholder
    }

    const selectedLabels = selectedItems.map((item: T) =>
      getOptionTextValue(item)
    )
    const hasUnresolvedSelectedItems = selectedLabels.length !== totalSelected

    // Dynamic pickers can legitimately start with selected IDs before their
    // option labels have been hydrated. In that case, fall back to a count.
    // For static pickers, a mismatch means the selected option no longer
    // exists and the trigger should reflect only the still-resolved labels.
    if (hasUnresolvedSelectedItems && isDynamicOptions) {
      return renderSelectedCountText(totalSelected)
    }

    const displaySelectedCount = selectedLabels.length

    if (displaySelectedCount === 0) {
      return placeholder
    }

    if (displaySelectedCount === 1) {
      // If only one option is selected, show its name
      return selectedLabels[0]
    }

    if (displaySelectedCount > 1) {
      if (triggerTextMode === 'list') {
        return selectedLabels.join(', ')
      }

      // If more than one option is selected, show "First option, +X more"
      return `${selectedLabels[0]}, +${displaySelectedCount - 1} more`
    }

    return placeholder
  }

  // Handle tag removal
  const handleTagRemove = useCallback(
    (keys: Set<React.Key>) => {
      const removedIds = Array.from(keys)
      // Use effectiveSelectedIds (the actual internal state) for removal logic
      const remainingIds = effectiveSelectedIds.filter(
        id => !removedIds.includes(id)
      )

      // Update internal state if we're in uncontrolled mode
      if (!isControlled) {
        setInternalSelectedIds(remainingIds)
      }

      queueOrEmitSelectionChange(remainingIds)
    },
    [effectiveSelectedIds, isControlled, queueOrEmitSelectionChange]
  )

  // handleToggleSelect is now handled directly by GridList's onSelectionChange

  const handleSelectAllFiltered = () => {
    // Select only the filtered items
    const filteredIds = filteredOptions.map(option => String(option[optionKey]))
    const mergedIds = [...effectiveSelectedIds]

    filteredIds.forEach(id => {
      if (!mergedIds.includes(id)) {
        mergedIds.push(id)
      }
    })

    // Update internal state if we're in uncontrolled mode
    if (!isControlled) {
      setInternalSelectedIds(mergedIds)
    }

    queueOrEmitSelectionChange(mergedIds)
  }

  const handleClearFiltered = () => {
    // Get IDs of filtered options to remove
    const filteredIds = filteredOptions.map(option => String(option[optionKey]))
    const remainingIds = effectiveSelectedIds.filter(
      id => !filteredIds.includes(id)
    )

    // Update internal state if we're in uncontrolled mode
    if (!isControlled) {
      setInternalSelectedIds(remainingIds)
    }

    queueOrEmitSelectionChange(remainingIds)
  }

  // Handler for the clear button that sits above the picker button
  const handleClearSelection = () => {
    // Clear all selections
    if (!isControlled) {
      setInternalSelectedIds([])
    }

    queueOrEmitSelectionChange([])
  }

  // Handler for toggling "Show all" option (only used when showAllLabel is provided)
  const handleToggleShowAll = () => {
    // If Show All is checked (isShowAllMode or allFilteredSelected), uncheck everything
    if (isShowAllMode || allFilteredSelected) {
      if (!isControlled) {
        setInternalSelectedIds([])
      }
      setHasUncheckedShowAll(true) // Mark that user explicitly unchecked
      queueOrEmitSelectionChange([])
    } else {
      // Otherwise, select all (go to Show All mode - empty array)
      if (!isControlled) {
        setInternalSelectedIds([])
      }
      setHasUncheckedShowAll(false) // Reset the flag
      queueOrEmitSelectionChange([])
    }
  }
  const textFontWeightClass = 'font-medium'
  // Define text variant classes for use in all text and interactive elements
  const textVariantClasses = textVariant
    ? {
        'text-primary': textVariant === 'primary',
        'text-secondary': textVariant === 'secondary',
        'text-destructive': textVariant === 'destructive',
        'text-foreground': textVariant === 'text'
      }
    : undefined

  // Stable ref callback that assigns the options container div to both
  // scrollContainerRef and optionsContainerRef simultaneously. Using useCallback
  // avoids an inline arrow function that biome's noParameterAssign rule rejects.
  const setOptionsContainerRef = useCallback((node: HTMLDivElement | null) => {
    scrollContainerRef.current = node
    optionsContainerRef.current = node
  }, [])

  // Create refs for measuring the rendered tags and positioning their overlay.
  const tagsContainerRef = useRef<HTMLDivElement>(null)
  const tagsRef = useRef<HTMLDivElement>(null)
  const [tagsModeContentHeight, setTagsModeContentHeight] = useState<
    string | undefined
  >(undefined)
  const [tagsModeMinHeight, setTagsModeMinHeight] = useState<
    string | undefined
  >(undefined)
  const [hasTagsScrollbar, setHasTagsScrollbar] = useState(false)
  const showingTags = triggerLabelMode === 'tags'
  const hasSelectedTags = showingTags && selectedItems.length > 0
  const normalizedTriggerSize = normalizeSize(size)
  // Show clear button only when:
  // - isClearable is true
  // - NOT disabled
  // - NOT in Show All mode (empty array)
  // - Has selections (normalizedSelectedIds.length > 0)
  // Use normalizedSelectedIds which treats "all selected" as empty for consistent UI behavior
  const showClearButton =
    isClearable &&
    normalizedSelectedIds.length > 0 &&
    !isDisabled &&
    !isShowAllMode
  const tagsModeTriggerInsets = useMemo(
    () => getSelectionControlOverlayInsets(normalizedTriggerSize),
    [normalizedTriggerSize]
  )

  // Use ResizeObserver to adjust button size based on the visible tags overlay.
  useLayoutEffect(() => {
    if (!hasSelectedTags) {
      setTagsModeContentHeight(undefined)
      setTagsModeMinHeight(undefined)
      setHasTagsScrollbar(false)
      return
    }

    const visibleTags = tagsRef.current

    if (!visibleTags) {
      return
    }

    const updateButtonSize = () => {
      // Get the dimensions of the rendered tags reference
      const rect = visibleTags.getBoundingClientRect()
      const nextContentHeight = `${rect.height}px`

      // Size classes own the baseline height. Tags mode only raises min-height
      // when wrapped tags need more vertical room.
      const contentHeight = Math.max(
        16,
        rect.height + tagsModeTriggerInsets.verticalPadding
      )
      const nextMinHeight = `${contentHeight}px`
      const nextHasScrollbar =
        visibleTags.scrollHeight > visibleTags.clientHeight

      setTagsModeContentHeight(previous =>
        previous === nextContentHeight ? previous : nextContentHeight
      )
      setTagsModeMinHeight(previous =>
        previous === nextMinHeight ? previous : nextMinHeight
      )
      setHasTagsScrollbar(previous =>
        previous === nextHasScrollbar ? previous : nextHasScrollbar
      )
    }

    // Create ResizeObserver to watch for changes in rendered tags
    const resizeObserver = new ResizeObserver(() => {
      // Use requestAnimationFrame to ensure the DOM has updated
      requestAnimationFrame(updateButtonSize)
    })

    resizeObserver.observe(visibleTags)

    // Initial update happens before paint to avoid a visible height snap.
    updateButtonSize()

    return () => {
      resizeObserver.disconnect()
    }
  }, [hasSelectedTags, selectedItems, isOpen, tagsModeTriggerInsets])

  // Cleanup search clear timeout on unmount
  useEffect(() => {
    return () => {
      if (searchClearTimeoutRef.current) {
        clearTimeout(searchClearTimeoutRef.current)
      }

      if (debouncedSelectionChangeTimeoutRef.current) {
        clearTimeout(debouncedSelectionChangeTimeoutRef.current)
      }
    }
  }, [])

  useEffect(() => {
    const previousCommittedSelectedIds = previousCommittedSelectedIdsRef.current

    previousCommittedSelectedIdsRef.current = committedSelectedIds

    if (pendingSelectedIds === null) {
      return
    }

    if (isOpen) {
      return
    }

    if (
      onChangeBehavior === 'on-close' &&
      deferredSelectionBaselineRef.current !== null
    ) {
      return
    }

    if (areSelectedIdsEqual(pendingSelectedIds, committedSelectedIds)) {
      setPendingSelectedIds(null)
      lastEmittedSelectedIdsRef.current = null
      return
    }

    const lastEmittedSelectedIds = lastEmittedSelectedIdsRef.current

    if (
      lastEmittedSelectedIds !== null &&
      !areSelectedIdsEqual(
        previousCommittedSelectedIds,
        committedSelectedIds
      ) &&
      !areSelectedIdsEqual(lastEmittedSelectedIds, committedSelectedIds)
    ) {
      setPendingSelectedIds(null)
      lastEmittedSelectedIdsRef.current = null
    }
  }, [committedSelectedIds, isOpen, onChangeBehavior, pendingSelectedIds])

  // Record the tallest options height so the popover doesn't shrink (and, when
  // it opens upward, jump) as the result set is filtered. The height is only
  // trustworthy at the popover's full width: whenever the popover is narrower
  // than it has been, a long option wraps to an extra line and reports a bogus
  // taller height. That happens both while it animates open (it widens frame by
  // frame) and while filtering (removing the widest option narrows it, then
  // clearing widens it back). So we (a) wait for the open animation to go quiet
  // before banking anything, and (b) thereafter only bank when the popover is
  // at least as wide as it has ever been. Height alone is written back, so this
  // can't feed the min-width resize loop removed for AI-14920.
  useEffect(() => {
    const el = optionsContainerRef.current
    if (!el || !isOpen) {
      setPopoverMinHeight(0)
      return
    }

    setPopoverMinHeight(0)

    // Height only, deliberately. Nothing here may write a width back: the
    // popover's width is intrinsic (max-content, see the Popover below), and
    // feeding a measured width back into it is what caused AI-14920.
    const observer = new ResizeObserver(entries => {
      const height = entries[0]?.contentRect.height ?? 0
      setPopoverMinHeight(prev => (height > prev ? height : prev))
    })

    observer.observe(el)
    return () => observer.disconnect()
  }, [isOpen])

  // Bank the popover's opening width as a min-width floor, so filtering to
  // fewer (or shorter) results can't shrink it — and, when it opens upward,
  // can't move its top edge.
  //
  // This is safe only because the popover's width is pinned to max-content (see
  // the Popover's style below). While the width was shrink-to-fit, it depended
  // on react-aria's `left`, and writing a width back fed the loop that AI-14920
  // was really about. With max-content the width is intrinsic — a constant
  // floor can't push it anywhere, so this is inert with respect to positioning.
  //
  // Measured one frame after opening, not synchronously: react-aria portals the
  // popover and positions it after this effect runs, so a synchronous read
  // still sees the trigger-width floor rather than the resolved content width.
  // One frame is enough precisely because max-content settles the width in a
  // single pass — there is no longer a convergence to wait out.
  //
  // offsetWidth, not getBoundingClientRect().width: the latter is transform-
  // aware and would bank ~95% of the true width mid `zoom-in-95`.
  useLayoutEffect(() => {
    if (!isOpen) {
      setLockedPopoverWidth(null)
      return
    }
    // An explicit popoverWidth already fixes the width; nothing to measure.
    if (popoverWidth) {
      return
    }
    const frame = requestAnimationFrame(() => {
      // PopoverDialog doesn't take a ref, so reach it from the options
      // container it wraps.
      const el = optionsContainerRef.current?.closest<HTMLElement>(
        `[data-testid="${PickerSelectors.dialog}"]`
      )
      const openingWidth = el?.offsetWidth ?? 0
      if (openingWidth > 0) {
        setLockedPopoverWidth(openingWidth)
      }
    })
    return () => cancelAnimationFrame(frame)
  }, [isOpen, popoverWidth])

  // Synchronize selected IDs with available options
  useEffect(() => {
    // Use a Set for O(1) lookup performance
    const validIdSet = new Set(allOptions.map(opt => String(opt[optionKey])))
    // Filter out any selected IDs that are no longer valid
    const filteredSelectedIds = effectiveSelectedIds.filter(id =>
      validIdSet.has(id)
    )
    if (filteredSelectedIds.length !== effectiveSelectedIds.length) {
      // Set reconciliation flag to prevent onChange call during internal sync
      isReconciling.current = true

      // Update internal state if uncontrolled
      if (!isControlled) {
        setInternalSelectedIds(filteredSelectedIds)
      }

      // For controlled mode, we should NOT call onChange here as this is internal reconciliation
      // The parent component should handle the options change and update selectedIds accordingly
      // Calling onChange here would create an unwanted side effect during passive effects

      // Release the reconciliation guard on the next task to preserve the
      // existing passive-effect timing semantics for downstream onChange calls.
      setTimeout(() => {
        isReconciling.current = false
      }, 0)
    }
  }, [allOptions, effectiveSelectedIds, isControlled, optionKey])

  const tagsId = useId()
  const shouldRenderTriggerLabelContent =
    !isReadOnly && !isFormLoading && !isTriggerLoading && !hasSelectedTags
  const triggerLabelContent = shouldRenderTriggerLabelContent
    ? selectedOptionNames()
    : null
  const shouldTruncateTriggerLabel =
    shouldRenderTriggerLabelContent &&
    (!renderTriggerLabel ||
      typeof triggerLabelContent === 'string' ||
      typeof triggerLabelContent === 'number')

  // Determine if tags should be removable
  const allowTagsRemoving = (() => {
    // If disabled, never allow removing
    if (isDisabled) return false

    // If areTagsRemovable is explicitly set, use that value (but still respect disabled state)
    if (areTagsRemovable !== undefined) return areTagsRemovable

    // Default behavior: removable if in tags mode and there are selected items
    return triggerLabelMode === 'tags' && selectedItems.length > 0
  })()

  // Use the label placement hook to determine positioning
  const labelPlacement = useLabelPlacement(labelPosition)

  const getTriggerButtonElement = () => {
    const buttonElement = document.getElementById(buttonId)

    return buttonElement instanceof HTMLElement ? buttonElement : null
  }

  const clearPendingSearchClear = () => {
    if (searchClearTimeoutRef.current) {
      clearTimeout(searchClearTimeoutRef.current)
      searchClearTimeoutRef.current = null
    }
  }

  function openPopover() {
    clearPendingSearchClear()
    deferredSelectionBaselineRef.current = null
    setPendingSelectedIds(currentPendingSelectedIds => {
      return currentPendingSelectedIds ?? effectiveSelectedIds
    })

    const buttonElement = getTriggerButtonElement()

    if (buttonElement) {
      setTriggerWidth(`${buttonElement.getBoundingClientRect().width}px`)
    }

    if (
      isDynamicOptions &&
      externalIsLoading === undefined &&
      minSearchLength === 0 &&
      dynamicOptions.length === 0 &&
      !suppressCache &&
      !isTriggerLoading
    ) {
      const cached = fetchedResultsCache.current.get('')
      const isCacheValid =
        cached !== undefined && Date.now() - cached.timestamp < cacheDuration

      if (!isCacheValid) {
        if (cached !== undefined) {
          fetchedResultsCache.current.delete('')
        }

        const openRequestId = ++latestOpenRequestId.current
        setIsTriggerLoading(true)

        if (effectiveSelectedIds.length === 0 && hasUncheckedShowAll) {
          setHasUncheckedShowAll(false)
        }

        ;(async () => {
          try {
            const result =
              typeof options === 'function' ? await options('', 0) : options
            const isPaginated =
              !Array.isArray(result) &&
              typeof result === 'object' &&
              result !== null &&
              'items' in result &&
              'hasMore' in result
            const items = isPaginated
              ? (result as PaginatedOptionsResponse<T>).items
              : (result as T[])
            const hasMoreItems = isPaginated
              ? (result as PaginatedOptionsResponse<T>).hasMore
              : false
            const totalCount = isPaginated
              ? ((result as PaginatedOptionsResponse<T>).totalCount ??
                (hasMoreItems ? null : items.length))
              : items.length

            if (openRequestId !== latestOpenRequestId.current) {
              return
            }

            setDynamicOptions(items)
            setHasMore(hasMoreItems)
            setDynamicOptionsTotalCount(totalCount)
            fetchedResultsCache.current.set('', {
              items,
              hasMore: hasMoreItems,
              page: 0,
              timestamp: Date.now(),
              totalCount
            })
            setAllOptions(prevAll => {
              const existingIds = new Set(
                prevAll.map(opt => String(opt[optionKey]))
              )
              const newOpts = items.filter(
                opt => !existingIds.has(String(opt[optionKey]))
              )

              return newOpts.length > 0 ? [...newOpts, ...prevAll] : prevAll
            })
          } catch (error) {
            if (openRequestId !== latestOpenRequestId.current) {
              return
            }

            console.error('Error during trigger-loading fetch:', error)
            setDynamicOptions([])
            setHasMore(false)
            setDynamicOptionsTotalCount(null)
            fetchedResultsCache.current.delete('')
          } finally {
            if (openRequestId === latestOpenRequestId.current) {
              setIsTriggerLoading(false)
              setIsOpen(true)
            }
          }
        })()

        return
      }
    }

    if (effectiveSelectedIds.length === 0 && hasUncheckedShowAll) {
      setHasUncheckedShowAll(false)
    }

    setIsOpen(true)
  }

  function closePopover() {
    clearPendingSearchClear()
    flushScheduledImmediateSelectionChange()
    flushPendingSelectionChange()
    latestOpenRequestId.current += 1
    setIsOpen(false)
    setIsTriggerLoading(false)
    searchClearTimeoutRef.current = setTimeout(() => {
      setSearchTerm('')
      searchClearTimeoutRef.current = null
    }, 200)
  }

  const isClickWithinScrollbar = (element: HTMLDivElement, clientX: number) => {
    const scrollbarWidth = element.offsetWidth - element.clientWidth

    if (scrollbarWidth <= 0) {
      return false
    }

    const rect = element.getBoundingClientRect()

    return clientX >= rect.right - scrollbarWidth
  }

  // Function to handle label click
  const handleLabelClick = () => {
    const buttonElement = getTriggerButtonElement()

    if (!buttonElement) {
      return
    }

    buttonElement.focus()
  }

  const handleTagsOverlayClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) {
      return
    }

    if (isClickWithinScrollbar(event.currentTarget, event.clientX)) {
      return
    }

    const buttonElement = getTriggerButtonElement()

    if (!buttonElement) {
      return
    }

    buttonElement.focus()

    if (isOpen) {
      closePopover()
      return
    }

    openPopover()
  }

  // Compute display value for read-only modes
  const computeReadOnlyDisplay = () => {
    if (readOnlyDisplayValue) {
      return readOnlyDisplayValue(effectiveSelectedIds, currentOptions ?? [])
    }
    const labels = selectedItems.map((item: T) => getOptionTextValue(item))
    return labels.length > 0 ? labels.join(', ') : undefined
  }

  // Read-only: unified short-circuit to DisplayFormField (handles both static and interactive modes)
  if (isReadOnly) {
    return (
      <DisplayFormField
        readOnlyMode={context?.readOnlyMode}
        label={label}
        value={computeReadOnlyDisplay() ?? undefined}
        labelPosition={labelPosition}
        size={size === 'icon' ? 'md' : size}
        testIdKey={testIdKey}
      />
    )
  }

  // Form-level loading: short-circuit to DisplayFormField in loading state
  if (isFormLoading) {
    return (
      <DisplayFormField
        label={label}
        value={undefined}
        isLoading
        labelPosition={labelPosition}
        size={size === 'icon' ? 'md' : size}
        testIdKey={testIdKey}
      />
    )
  }

  return (
    <div
      className={cn(getLabelContainerClasses(labelPosition))}
      data-testid={testId || PickerSelectors.container}
      data-testid-key={testIdKey}
    >
      {/* Render label for top positions and inline-before */}
      {labelPlacement.shouldRenderBefore && (
        <PositionableLabel
          label={label}
          position={labelPosition}
          labelPortalTarget={labelPortalTarget}
          size={convertButtonSizeToLabelSize(size)}
          labelId={labelId}
          testId={PickerSelectors.label}
          testIdKey={testIdKey}
          onLabelClick={handleLabelClick}
        />
      )}

      <div
        className={cn('relative flex flex-col gap-2 w-full', className)}
        data-testid={PickerSelectors.container}
      >
        {/* Tags display - positioned absolutely over the button, outside PopoverTrigger */}
        {hasSelectedTags && (
          <div
            ref={tagsContainerRef}
            className="absolute inset-0 pointer-events-none z-10 flex items-start justify-start"
            style={{
              left: tagsModeTriggerInsets.left,
              right: tagsModeTriggerInsets.right,
              top: tagsModeTriggerInsets.top,
              bottom: tagsModeTriggerInsets.bottom
            }}
          >
            {/* biome-ignore lint/a11y/noStaticElementInteractions: this overlay forwards pointer clicks to the existing trigger button and should not create a second accessible control */}
            <div
              className={cn(
                'flex max-h-[360px] w-full items-start overflow-y-auto',
                hasTagsScrollbar ? 'pointer-events-auto' : 'pointer-events-none'
              )}
              ref={tagsRef}
              onClick={hasTagsScrollbar ? handleTagsOverlayClick : undefined}
            >
              <BasicTagGroup
                id={tagsId}
                allowsRemoving={allowTagsRemoving}
                onRemove={allowTagsRemoving ? handleTagRemove : undefined}
                isInteractive={allowTagsRemoving === true}
                aria-label="Selected items"
                className="pointer-events-none flex flex-wrap w-full gap-0"
                tagListClassName="w-full"
                isDisabled={isDisabled}
              >
                {selectedItems.map(item => {
                  const optionTextValue = getOptionTextValue(item)
                  const resolvedTagVariant =
                    getTagVariant?.(item) ??
                    tagVariant ??
                    getDefaultSelectedTagVariant({
                      isDisabled,
                      textVariant
                    })

                  return (
                    <BasicTag
                      key={String(item[optionKey])}
                      id={String(item[optionKey])}
                      textValue={optionTextValue}
                      isDisabled={isDisabled}
                      className={
                        allowTagsRemoving === true
                          ? 'pointer-events-auto'
                          : undefined
                      }
                      variant={resolvedTagVariant}
                      size={tagSize}
                      shape={tagShape}
                      maxWidth={tagMaxWidth}
                    >
                      {optionTextValue}
                    </BasicTag>
                  )
                })}
              </BasicTagGroup>
            </div>
          </div>
        )}

        <PopoverTrigger
          isOpen={isOpen}
          onOpenChange={open => {
            if (open) {
              openPopover()
              return
            }

            closePopover()
          }}
        >
          <SelectTrigger
            data-testid={PickerSelectors.button}
            data-testid-key={testIdKey}
            iconAfter={
              showClearButton ? (
                <SelectionIcon size={normalizedTriggerSize} isInvisible />
              ) : hasSelectedTags ? null : showingTags ? (
                <SelectionIcon size={normalizedTriggerSize} />
              ) : undefined
            }
            aria-label={ariaLabel}
            aria-labelledby={resolvedAriaLabelledby}
            id={buttonId}
            isDisabled={isDisabled}
            style={{
              ...(isOpen && triggerMinWidthMenuOpen
                ? { minWidth: triggerMinWidthMenuOpen }
                : {}),
              ...(hasSelectedTags
                ? {
                    minHeight: tagsModeMinHeight
                  }
                : {})
            }}
            className={cn(
              'justify-between',
              getPopoverOpenTriggerClasses(isOpen),
              {
                // Only selected tags need top alignment for the absolute overlay;
                // empty tags mode keeps the normal size-driven centered placeholder.
                'items-start': hasSelectedTags,
                'w-full': showingTags // Ensure button takes full width in tags mode
              },
              // Always apply padding for trailing icon (chevron or clear button)
              getTrailingIconPadding(normalizedTriggerSize),
              className
            )}
            size={normalizedTriggerSize}
            isInvalid={isInvalid}
            isHighlighted={isHighlighted}
          >
            {/* Trigger-loading spinner / invisible box for tags mode sizing */}
            {isTriggerLoading ? (
              <span
                className={cn(
                  textFontWeightClass,
                  textVariantClasses,
                  triggerTextClassName
                )}
              >
                <LoadingSpinner />
              </span>
            ) : hasSelectedTags ? (
              <span
                className="invisible flex flex-wrap items-start gap-1"
                aria-hidden
                role="presentation"
                style={{
                  width: '100%',
                  height: tagsModeContentHeight || tagsModeMinHeight || 'auto'
                }}
              />
            ) : (
              <span
                className={cn(
                  textFontWeightClass,
                  textVariantClasses,
                  triggerTextClassName,
                  'min-w-0 flex-1 text-left',
                  shouldTruncateTriggerLabel && 'block truncate'
                )}
                style={
                  triggerLabelMaxWidth || triggerLabelReservedWidth
                    ? {
                        ...(triggerLabelMaxWidth
                          ? { maxWidth: triggerLabelMaxWidth }
                          : {}),
                        // A definite `width` (with flex-basis:auto so it's the
                        // flex base size) reserves the slot in the shrink-to-fit
                        // trigger — flex-basis alone collapses to content here.
                        // flex-grow:0 stops it stretching; min-w-0 (class) +
                        // flex-shrink:1 + truncate still let it shrink and
                        // ellipsize when the trigger is squeezed by its
                        // container, so narrow layouts keep working.
                        ...(triggerLabelReservedWidth
                          ? {
                              width: triggerLabelReservedWidth,
                              flexBasis: 'auto',
                              flexGrow: 0,
                              flexShrink: 1
                            }
                          : {})
                      }
                    : undefined
                }
              >
                {triggerLabelContent}
              </span>
            )}
          </SelectTrigger>

          {/* The popover uses the same width as the button to prevent shifting */}
          <Popover
            className={cn(
              // No bg override: the popover's base/bg surface is mode-aware
              // (the old hardcoded dark #3A3A3A predates the token system).
              'overflow-hidden flex flex-col',
              popoverClassName
            )}
            placement={popoverPlacement}
            // width: max-content is load-bearing, not cosmetic (AI-14920).
            //
            // react-aria positions the popover absolutely with only `left` set,
            // so without an explicit width the browser shrink-to-fits it against
            // the space still available to its right: width = f(left). react-aria
            // then derives `left` from that width to keep the popover anchored —
            // left = f(width). The two chase each other: each resize makes the
            // popover wider, which moves `left` further left, which frees more
            // space, which makes it wider again. It only stops once the width
            // reaches its intrinsic maximum, so the number of round trips grows
            // with how much wider the content is than the trigger — which is why
            // long option labels were the trigger, and why it took a renderer
            // down under Cypress (the iteration is what QA saw as a crash).
            //
            // Pinning width to max-content resolves the intrinsic width in a
            // single layout pass, so `left` is computed once from a width that
            // never depended on it. maxWidth keeps that from running off-screen.
            style={
              {
                '--trigger-width': triggerWidth,
                ...(popoverWidth
                  ? null
                  : { width: 'max-content', maxWidth: 'calc(100vw - 1rem)' })
              } as React.CSSProperties
            }
            {...popoverPropsRest}
          >
            <PopoverDialog
              data-testid={PickerSelectors.dialog}
              className={cn(
                'flex flex-col gap-2 p-2 overflow-hidden flex-1 min-h-0',
                // max-w-full keeps the pinned width from ever exceeding the box
                // react-aria fitted to the viewport.
                'max-w-full',
                popoverWidth ? '' : 'min-w-[var(--trigger-width)]'
              )}
              style={
                popoverWidth
                  ? { width: popoverWidth }
                  : lockedPopoverWidth !== null
                    ? { minWidth: `${lockedPopoverWidth}px` }
                    : undefined
              }
            >
              <TextField
                data-testid={PickerSelectors.searchInput}
                autoFocus
                type="search"
                placeholder={placeholderText}
                aria-label={placeholderText}
                value={searchTerm}
                onChange={(value: string) => setSearchTerm(value)}
                maxLength={maxSearchLength}
              />
              {showPopoverHeader && !showAllLabel && multiple && (
                // Horizontal + vertical padding lives on the row (not the
                // padding-less action buttons or the count text) so the count on
                // the left and the actions on the right are inset consistently
                // and the header keeps its original height: pt-2 mirrors the
                // buttons' former top padding, pb-3 their bottom padding plus the
                // row's original pb-1, px-2 the former per-element horizontal
                // padding.
                <div className="flex items-center px-2 pt-2 pb-3 gap-1 border-b border-gray-200">
                  {/* Only show the span if at least one of the count labels is not null */}
                  {(effectiveSelectedIds.length > 0 &&
                    selectedCountLabel !== null) ||
                  (effectiveSelectedIds.length === 0 &&
                    totalCountLabel !== null) ? (
                    <span className="text-sm font-medium text-[#7E7E7E] dark:text-[#E4E4E4] w-[150px] max-w-[150px] truncate inline-block">
                      {effectiveSelectedIds.length > 0 &&
                      selectedCountLabel !== null ? (
                        typeof selectedCountLabel === 'function' ? (
                          selectedCountLabel(effectiveSelectedIds.length)
                        ) : (
                          <>
                            {effectiveSelectedIds.length} {selectedCountLabel}
                          </>
                        )
                      ) : (
                        totalCountLabel !== null && renderTotalCountText()
                      )}
                    </span>
                  ) : null}
                  {(showPopoverSelectAll || showPopoverClear) && (
                    <span className="flex items-center gap-3 ml-auto">
                      {multiple && showPopoverSelectAll && (
                        <span className="inline-flex items-center gap-1">
                          <Button
                            onClick={handleSelectAllFiltered}
                            variant="ghost"
                            isDisabled={isSelectAllDisabled}
                            // Keep the accessible name ("Select all") and expose
                            // the disabled reason as a description, so screen
                            // readers announce both when the disabled button is
                            // reached — not only via the adjacent info icon.
                            aria-describedby={
                              isSelectAllDisabledByThreshold
                                ? selectAllDisabledDescriptionId
                                : undefined
                            }
                            className={HEADER_ACTION_BUTTON_CLASSES}
                            data-testid={PickerSelectors.selectAllButton}
                          >
                            {selectAllLabel}
                          </Button>
                          {/* Whenever a threshold applies, always show a small
                              info affordance that explains what Select all does
                              and why it may be disabled — regardless of the
                              current state. Rendering it unconditionally (rather
                              than toggling with the disabled state) keeps the row
                              stable, avoids show/hide UX, and keeps the
                              explanation reachable by mouse, keyboard, and screen
                              reader. */}
                          {selectAllThresholdActive && (
                            <TooltipButton
                              tooltip={selectAllDisabledContent}
                              className="size-4"
                              testId={PickerSelectors.selectAllDisabledInfo}
                            />
                          )}
                          {isSelectAllDisabledByThreshold && (
                            <span
                              id={selectAllDisabledDescriptionId}
                              className="sr-only"
                            >
                              {selectAllDisabledContent}
                            </span>
                          )}
                        </span>
                      )}

                      {multiple && showPopoverClear && (
                        <Button
                          onClick={handleClearFiltered}
                          variant="ghost"
                          // Nothing to clear when there is no active selection.
                          isDisabled={effectiveSelectedIds.length === 0}
                          className={HEADER_ACTION_BUTTON_CLASSES}
                          data-testid={PickerSelectors.clearAllButton}
                        >
                          {clearAllLabel}
                        </Button>
                      )}
                    </span>
                  )}
                </div>
              )}

              <div
                ref={setOptionsContainerRef}
                data-testid={PickerSelectors.options}
                className="flex-1 overflow-y-auto overflow-x-hidden relative min-h-0"
                // min-height only: the high-water floor, so filtering to fewer
                // results can't collapse the popover (or, when it opens upward,
                // move its top edge). Width needs no floor — it is pinned
                // outright for the whole open session, and deliberately so:
                // writing a width back from a measurement of this element is
                // what caused AI-14920. Height falls back to a floor while the
                // first page loads so it doesn't collapse to a tiny spinner box.
                style={{
                  minHeight:
                    popoverMinHeight > 0
                      ? `${popoverMinHeight}px`
                      : isLoading && filteredOptions.length === 0
                        ? '120px'
                        : undefined
                }}
              >
                {/* Loading overlay: keep stale results visible while a new fetch is in
                    progress so the popover doesn't collapse to a tiny spinner box. */}
                {isLoading && filteredOptions.length > 0 && (
                  <div
                    data-testid={PickerSelectors.loading}
                    className="absolute inset-0 flex items-center justify-center bg-background/60 backdrop-blur-[1px] z-10 rounded pointer-events-auto"
                  >
                    <LoadingSpinner />
                  </div>
                )}
                {isLoading && filteredOptions.length === 0 ? (
                  loadingOptionsDisplay
                ) : (
                  <>
                    {/* Show all option - only visible when showAllLabel is provided AND no search term is active */}
                    {multiple && showAllLabel && searchTerm.length === 0 && (
                      <>
                        <div className="p-2">
                          {/* biome-ignore lint/a11y/useSemanticElements: Custom checkbox control with button for enhanced styling and behavior */}
                          <button
                            type="button"
                            onClick={handleToggleShowAll}
                            className={cn(
                              'font-medium leading-[150%] text-[0.875rem] px-2 py-1.5 flex items-center gap-3 w-full text-left outline-none cursor-default rounded-md',
                              'focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
                              /* Same state tokens as a GridListItem option:
                                 neutral hover tier when unchecked, active bg
                                 when checked with the color-mix nudge under
                                 the cursor. */
                              isShowAllMode || allFilteredSelected
                                ? 'bg-token-nav-active-bg text-token-base-text hover:bg-[color-mix(in_srgb,var(--tokens-nav-active-bg)_92%,var(--tokens-base-text)_8%)]'
                                : 'hover:bg-token-nav-hover-bg text-token-base-text'
                            )}
                            data-testid={PickerSelectors.showAllOption}
                            role="checkbox"
                            aria-checked={
                              effectiveSelectedIds.length > 0 &&
                              effectiveSelectedIds.length <
                                filteredOptions.length
                                ? 'mixed'
                                : isShowAllMode || allFilteredSelected
                                  ? 'true'
                                  : 'false'
                            }
                            aria-label={
                              typeof showAllLabel === 'string'
                                ? showAllLabel
                                : 'Show all options'
                            }
                          >
                            <span
                              className={cn(
                                'flex shrink-0 items-center justify-center rounded-sm border text-current ring-offset-background',
                                'size-4',
                                isShowAllMode || allFilteredSelected
                                  ? 'bg-primary border-primary text-primary-foreground'
                                  : effectiveSelectedIds.length > 0 &&
                                      effectiveSelectedIds.length <
                                        filteredOptions.length
                                    ? 'bg-primary border-primary text-primary-foreground'
                                    : 'border-primary bg-transparent'
                              )}
                            >
                              {effectiveSelectedIds.length > 0 &&
                              effectiveSelectedIds.length <
                                filteredOptions.length ? (
                                <Minus className="size-4" />
                              ) : isShowAllMode || allFilteredSelected ? (
                                <Check className="size-4" />
                              ) : null}
                            </span>
                            {showAllLabel}
                          </button>
                        </div>
                        <div className="border-b border-[var(--tokens-base-border)] mx-2" />
                      </>
                    )}

                    {filteredOptions.length > 0 ? (
                      <>
                        <GridList
                          data-testid={PickerSelectors.gridlist}
                          {...gridListAriaProps}
                          selectionMode={multiple ? 'multiple' : 'single'}
                          // React Aria's default (`clearSelection`) makes Escape wipe the
                          // selection instead of dismissing the picker: the first press
                          // emptied the selection while leaving the popover open, so a user
                          // dismissing the picker silently discarded what they had just
                          // chosen. Escape belongs to the popover here — it dismisses, and
                          // the selection survives.
                          escapeKeyBehavior="none"
                          selectedKeys={
                            isShowAllMode || allFilteredSelected
                              ? filteredOptions.map(option =>
                                  String(option[optionKey])
                                )
                              : effectiveSelectedIds
                          }
                          className="bg-transparent border-none shadow-none p-2"
                          onSelectionChange={keys => {
                            // Convert the keys Set to an array
                            const selectedKeys = Array.from(keys).map(String)

                            // Single-select mode: simpler logic, auto-close popover
                            if (!multiple) {
                              if (!isControlled) {
                                setInternalSelectedIds(selectedKeys)
                              }

                              queueOrEmitSelectionChange(selectedKeys)

                              // Close the popover after selection
                              closePopover()
                              return
                            }

                            // When searching, we need to handle selection differently:
                            // - We're only showing filtered results, but selection affects ALL items
                            // - If user deselects an item, remove it from the full selection
                            // - If user selects an item, add it to the full selection
                            // - This allows deselecting the last visible item during search

                            let finalSelectedKeys: string[]

                            if (searchTerm.length > 0) {
                              // During search: merge filtered selection with non-filtered items
                              const filteredIds = new Set(
                                filteredOptions.map(opt =>
                                  String(opt[optionKey])
                                )
                              )

                              // Determine what the current full selection is
                              // If we're in Show All mode (empty array and not unchecked), treat it as all options selected
                              let currentFullSelection: string[]
                              if (isShowAllMode) {
                                // All items are selected - get all IDs
                                currentFullSelection = currentOptions.map(opt =>
                                  String(opt[optionKey])
                                )
                              } else {
                                // Use the actual selection state
                                currentFullSelection = effectiveSelectedIds
                              }

                              // Keep all selected items that are NOT in filtered results
                              const nonFilteredSelected =
                                currentFullSelection.filter(
                                  id => !filteredIds.has(id)
                                )

                              // React Aria's GridList preserves all selectedKeys (including
                              // non-rendered items) in its onSelectionChange callback.
                              // We must only take the filtered-view portion from selectedKeys
                              // to avoid double-counting the non-filtered items that are already
                              // captured in nonFilteredSelected above.
                              const filteredSelectedKeys = selectedKeys.filter(
                                id => filteredIds.has(id)
                              )

                              finalSelectedKeys = [
                                ...nonFilteredSelected,
                                ...filteredSelectedKeys
                              ]
                            } else {
                              // No search: use selected keys as-is
                              finalSelectedKeys = selectedKeys
                            }

                            // Update internal state if we're in uncontrolled mode
                            if (!isControlled) {
                              setInternalSelectedIds(finalSelectedKeys)
                            }

                            // Reset the unchecked flag when user makes manual selections
                            if (finalSelectedKeys.length > 0) {
                              setHasUncheckedShowAll(false)
                            } else {
                              // If everything is deselected, mark that user has unchecked
                              setHasUncheckedShowAll(true)
                            }

                            queueOrEmitSelectionChange(finalSelectedKeys)
                          }}
                        >
                          {filteredOptions.map((option: T) => (
                            <GridListItem
                              key={String(option[optionKey])}
                              id={String(option[optionKey])}
                              data-testid={PickerSelectors.gridlistitem}
                              textValue={getOptionTextValue(option)}
                              // State colors come from the GridListItem base
                              // (hover tier, active bg, selected+hover nudge)
                              className="font-medium leading-[150%] text-[0.875rem] rounded-md"
                            >
                              {option[optionLabel] as React.ReactNode}
                            </GridListItem>
                          ))}
                        </GridList>

                        {/* Infinite scroll sentinel and loading indicator */}
                        {isDynamicOptions && hasMore && (
                          <div
                            ref={sentinelRef}
                            className="px-2 pb-2 flex justify-center"
                            data-testid={PickerSelectors.loadingMore}
                          >
                            {isLoadingMore && (
                              <div className="text-muted-foreground">
                                <LoadingSpinner />
                              </div>
                            )}
                          </div>
                        )}
                      </>
                    ) : (
                      <div
                        data-testid={PickerSelectors.noResults}
                        className={cn(
                          `${!createNewUserLabel ? 'p-4' : ''} text-center text-muted-foreground`,
                          noResultsDivProps.className
                        )}
                        {...noResultsDivProps}
                      >
                        {!createNewUserLabel && noResultsLabel}

                        {/* Render the create user action if createNewUserLabel is provided and search term is a valid email */}
                        {createNewUserLabel &&
                          /^\S+@\S+\.\S+$/.test(searchTerm) && (
                            <button
                              type="button"
                              className="flex items-center justify-start gap-2 p-2 rounded-md cursor-pointer"
                              onClick={() => {
                                // Call the onCreateNewUser handler if provided
                                if (onCreateNewUser) {
                                  onCreateNewUser(searchTerm)
                                }
                              }}
                            >
                              <span className="text-primary">
                                <Plus size={16} />
                              </span>
                              <span className="text-sm text-primary">
                                {createNewUserLabel}:{' '}
                                <strong>{searchTerm}</strong>
                              </span>
                            </button>
                          )}
                      </div>
                    )}
                  </>
                )}
              </div>
            </PopoverDialog>
          </Popover>
        </PopoverTrigger>
        {description && (
          <Text className="text-sm text-muted-foreground" slot="description">
            {description}
          </Text>
        )}
        <ErrorMessage isInvalid={isInvalid}>{errorMessage}</ErrorMessage>
        {/* Clear button that appears when selections are made and isClearable is true */}
        {showClearButton && (
          <ClearButton
            onClear={handleClearSelection}
            size={normalizeSize(size)}
            icon={finalClearButtonIcon}
            tabIndex={isClearButtonFocusable ? 0 : -1}
            aria-label={clearButtonAriaLabel}
            className={cn(
              textFontWeightClass,
              textVariantClasses,
              triggerTextClassName
            )}
            data-testid={PickerSelectors.clearButton}
            data-testid-key={testIdKey}
          />
        )}
      </div>

      {/* Render label for bottom positions and inline-after */}
      {labelPlacement.shouldRenderAfter && (
        <PositionableLabel
          label={label}
          position={labelPosition}
          labelPortalTarget={labelPortalTarget}
          size={convertButtonSizeToLabelSize(size)}
          labelId={labelId}
          testId={PickerSelectors.label}
          testIdKey={testIdKey}
          onLabelClick={handleLabelClick}
        />
      )}
    </div>
  )
}
