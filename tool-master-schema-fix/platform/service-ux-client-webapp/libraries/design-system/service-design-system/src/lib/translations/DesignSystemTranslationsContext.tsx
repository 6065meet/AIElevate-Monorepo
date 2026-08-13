import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useState
} from 'react'
import {
  getComponentTranslations,
  getDesignSystemTranslations,
  setDesignSystemTranslations,
  setComponentTranslations as setGlobalComponentTranslations
} from './global'

/**
 * Dialog component translations
 */
interface DialogTranslations {
  /**
   * Default label for OK button in Alert dialogs
   * @default 'OK'
   */
  alertOkLabel?: ReactNode

  /**
   * Default label for Confirm button in Confirm dialogs
   * @default 'Confirm'
   */
  confirmLabel?: ReactNode

  /**
   * Default label for Cancel button in Confirm dialogs
   * @default 'Cancel'
   */
  cancelLabel?: ReactNode

  /**
   * Default aria-label for the close button (X) in the top-right corner of dialogs
   * @default 'Close'
   */
  closeButtonAriaLabel?: string
}

/**
 * TextField component translations
 */
interface TextFieldTranslations {
  /**
   * Default aria-label for the clear button in TextField
   * @default 'Clear input'
   */
  clearButtonAriaLabel?: string

  /**
   * Default placeholder text for search fields
   * @default 'Search...'
   */
  searchPlaceholder?: string

  /**
   * Default placeholder text for email fields
   * @default 'Email address'
   */
  emailPlaceholder?: string

  /**
   * Default placeholder text for tel (telephone) fields
   * @default 'Phone number'
   */
  telPlaceholder?: string

  /**
   * Default placeholder text for URL fields
   * @default 'Website URL'
   */
  urlPlaceholder?: string

  /**
   * Default placeholder text for password fields
   * @default 'Password'
   */
  passwordPlaceholder?: string
}

/**
 * BasicPicker component translations
 */
interface BasicPickerTranslations {
  /**
   * Default label for "Select all" button
   * Can be string or ReactNode
   * @default 'Select all'
   */
  selectAllLabel?: string | ReactNode

  /**
   * Default label for "Clear all" button
   * Can be string or ReactNode
   * @default 'Clear all'
   */
  clearAllLabel?: string | ReactNode

  /**
   * Default content for the info tooltip shown next to "Select all" whenever a
   * `selectAllThreshold` applies — explaining what it does and why it may be
   * disabled. Receives the active threshold so the copy can reference it.
   * @example
   * selectAllDisabledLabel: (threshold) => `Disabled above ${threshold} options`
   */
  selectAllDisabledLabel?: (threshold: number) => ReactNode

  /**
   * Default label for selected count
   * Can be string (e.g. 'selected') or function that returns a ReactNode for more control
   * @example
   * // String usage (traditional suffix): 5 selected
   * selectedCountLabel: "selected"
   *
   * // Function usage (custom formatting): Selected: 5 items
   * selectedCountLabel: (count) => <>Selected: <strong>{count}</strong> items</>
   *
   * @default 'selected'
   */
  selectedCountLabel?: string | ((count: number) => ReactNode)

  /**
   * Default label for total count
   * Can be string (e.g. 'total') or function that returns a ReactNode for more control
   * @example
   * // String usage (traditional suffix): 10 total
   * totalCountLabel: "total"
   *
   * // Function usage (custom formatting): Total: 10 items
   * totalCountLabel: (count) => <>Total: <strong>{count}</strong> items</>
   *
   * @default 'total'
   */
  totalCountLabel?: string | ((count: number) => ReactNode)

  /**
   * Default placeholder text for search
   * @default 'Search...'
   */
  searchPlaceholder?: string

  /**
   * Default text when no results are found
   * @default 'No results found'
   */
  noResultsLabel?: string

  /**
   * Default aria-label for the clear button
   * @default 'Clear selection'
   */
  clearButtonAriaLabel?: string
}

/**
 * FilterPopover component translations
 */
interface FilterPopoverTranslations {
  /**
   * Default title shown in the filter popover header
   * @default 'Filters'
   */
  title?: ReactNode

  /**
   * Default trigger label for filter popover button
   * @default 'Filter'
   */
  filterLabel?: ReactNode

  /**
   * Default label for clear all filters button
   * @default 'Clear All Filters'
   */
  clearAllFiltersLabel?: ReactNode
}

/**
 * ActionMenu component translations
 */
interface ActionMenuTranslations {
  /**
   * Default aria-label for the menu trigger button
   * @default 'Actions'
   */
  ariaLabel?: string
}

/**
 * AgentTile component translations
 */
interface AgentTileTranslations {
  /**
   * Default title for ClinicalAgentTile
   * @default 'Clinical Agent'
   */
  clinicalTitle?: ReactNode

  /**
   * Default title for PolicyAgentTile
   * @default 'Policy Agent'
   */
  policyTitle?: ReactNode

  /**
   * Default title for ContractAgentTile
   * @default 'Contract Agent'
   */
  contractTitle?: ReactNode
}

/**
 * AgentOutput component translations (section titles, empty states, and the
 * For/Against argument labels). All have English defaults baked into the
 * components, so consumers only override for i18n.
 */
interface AgentOutputTranslations {
  /** @default 'Summary' */
  summaryTitle?: ReactNode
  /** @default 'No summary is available for this agent.' */
  summaryEmpty?: ReactNode
  /** @default 'Details' */
  detailsTitle?: ReactNode
  /** @default 'No details are available for this agent.' */
  detailsEmpty?: ReactNode
  /** @default 'Recommendation Arguments' */
  recommendationArgumentsTitle?: ReactNode
  /** @default 'For' */
  forLabel?: ReactNode
  /** @default 'Against' */
  againstLabel?: ReactNode
  /** @default 'No supporting arguments are available.' */
  forEmpty?: ReactNode
  /** @default 'No opposing arguments are available.' */
  againstEmpty?: ReactNode
  /** @default 'No recommendation arguments are available for this agent.' */
  recommendationArgumentsEmpty?: ReactNode
  /** @default 'Evidence' */
  evidenceTitle?: ReactNode
  /** @default 'No evidence is available for this agent.' */
  evidenceEmpty?: ReactNode
}

/**
 * DescriptionList component translations
 */
interface DescriptionListTranslations {
  /**
   * Default label for term in DescriptionList vertical/horizontal variants
   * @default 'Term'
   */
  termLabel?: ReactNode

  /**
   * Default label for details in DescriptionList vertical/horizontal variants
   * @default 'Details'
   */
  detailsLabel?: ReactNode
}

/**
 * SkipNavLink component translations
 */
interface SkipNavLinkTranslations {
  /**
   * Visible label of the skip-navigation link (rendered when focused)
   * @default 'Skip to content'
   */
  label?: ReactNode
}

/**
 * Alert component translations
 */
interface AlertTranslations {
  /**
   * Default aria-label for dismissing an alert
   * @default 'Dismiss alert'
   */
  dismissAriaLabel?: string
}

/**
 * FeedbackPrompt component translations
 */
interface FeedbackPromptTranslations {
  /**
   * Default question text displayed to the user
   * @default 'Was this helpful?'
   */
  question?: ReactNode

  /**
   * Default placeholder text for feedback TextField
   * @default 'Your feedback'
   */
  feedbackPlaceholder?: string

  /**
   * Default validation message when feedback text is empty
   * @default 'Please enter feedback before sending.'
   */
  feedbackRequiredMessage?: string

  /**
   * Default label for Send button
   * @default 'Send'
   */
  sendLabel?: ReactNode

  /**
   * Default label for Send button while submitting
   * @default 'Sending'
   */
  sendingLabel?: ReactNode

  /**
   * Default label for Cancel button
   * @default 'Cancel'
   */
  cancelLabel?: ReactNode
}

/**
 * FeedbackMechanism component translations
 */
interface FeedbackMechanismTranslations {
  /**
   * Default question text displayed to the user
   * @default 'Was this helpful?'
   */
  question?: ReactNode

  /**
   * Default placeholder text for feedback TextField
   * @default 'Your feedback'
   */
  feedbackPlaceholder?: string

  /**
   * Default validation message when feedback text is empty
   * @default 'Please enter feedback before sending.'
   */
  feedbackRequiredMessage?: string

  /**
   * Default label for Send button
   * @default 'Send'
   */
  sendLabel?: ReactNode

  /**
   * Default label for Send button while submitting
   * @default 'Sending'
   */
  sendingLabel?: ReactNode

  /**
   * Default label for Cancel button
   * @default 'Cancel'
   */
  cancelLabel?: ReactNode

  /**
   * Default success message shown after submit
   * @default 'Thank you for your feedback.'
   */
  successMessage?: ReactNode

  /**
   * Default error message shown when submit fails
   * @default 'We could not send your feedback. Please try again.'
   */
  errorMessage?: ReactNode

  /**
   * Default aria-label for dismissing the feedback result message
   * @default 'Dismiss feedback status message'
   */
  dismissAriaLabel?: string
}

/**
 * DenialCodes component translations
 */
interface DenialCodesTranslations {
  /**
   * Visible label for the "+M" overflow trigger. A string, or a function of the
   * hidden count returning a ReactNode.
   * @default (count) => `+${count}`
   */
  overflowLabel?: string | ((count: number) => ReactNode)

  /**
   * Accessible label for the "+M" overflow trigger. A string, or a function of
   * the hidden count.
   * @default (count) => `Show ${count} more denial codes`
   */
  overflowAriaLabel?: string | ((count: number) => string)
}

/**
 * ErrorCard component translations
 */
interface ErrorCardTranslations {
  /**
   * Default title shown next to the error icon
   * @default 'Loading Error'
   */
  title?: ReactNode

  /**
   * Default message shown below the title
   * @default 'Something went wrong. Please reload the page or reach out to support.'
   */
  message?: ReactNode
}

/**
 * NoDataCard component translations
 */
interface NoDataCardTranslations {
  /**
   * Default title shown next to the icon
   * @default 'No data to display'
   */
  title?: ReactNode

  /**
   * Default message shown below the title
   * @default 'There is currently no data to display for the selected organizations and date range.'
   */
  message?: ReactNode
}

/**
 * GridEmptyState / FilterAwareNoRowsOverlay component translations
 */
interface GridEmptyStateTranslations {
  /**
   * Default message when a grid has no rows and no custom message is supplied
   * @default 'No data'
   */
  noDataLabel?: ReactNode

  /**
   * Hint shown below the message when filters are active
   * @default 'Try adjusting your search or filters'
   */
  adjustFiltersHint?: ReactNode
}

/**
 * DefaultLoading component translations
 */
interface DefaultLoadingTranslations {
  /**
   * Default label shown below the loading animation
   * @default 'Loading…'
   */
  loadingLabel?: ReactNode
}

/**
 * DefaultError component translations
 */
interface DefaultErrorTranslations {
  /**
   * Default title for the error alert
   * @default 'Error loading data'
   */
  title?: ReactNode

  /**
   * Friendly message shown when the error is a data validation failure
   * @default "The data received from the server doesn't match the expected format. Please try again or contact support if the issue persists."
   */
  dataValidationFailedMessage?: ReactNode

  /**
   * Header label for the collapsible technical details block
   * @default 'View error details'
   */
  viewDetailsLabel?: ReactNode
}

/**
 * All component translations organized by component
 * Add new component translation interfaces here as needed
 */
export interface DesignSystemTranslations {
  /**
   * Translations for Dialog components
   */
  dialog?: DialogTranslations

  /**
   * Translations for TextField components
   */
  textField?: TextFieldTranslations

  /**
   * Translations for BasicPicker components
   */
  basicPicker?: BasicPickerTranslations

  /**
   * Translations for FilterPopover components
   */
  filterPopover?: FilterPopoverTranslations

  /**
   * Translations for ActionMenu components
   */
  actionMenu?: ActionMenuTranslations

  /**
   * Translations for AgentTile components
   */
  agentTile?: AgentTileTranslations

  /**
   * Translations for AgentOutput components
   */
  agentOutput?: AgentOutputTranslations

  /**
   * Translations for DescriptionList components
   */
  descriptionList?: DescriptionListTranslations

  /**
   * Translations for Alert components
   */
  alert?: AlertTranslations

  /**
   * Translations for the SkipNavLink component
   */
  skipNavLink?: SkipNavLinkTranslations

  /**
   * Translations for FeedbackPrompt components
   */
  feedbackPrompt?: FeedbackPromptTranslations

  /**
   * Translations for FeedbackMechanism components
   */
  feedbackMechanism?: FeedbackMechanismTranslations

  /**
   * Translations for DenialCodes components
   */
  denialCodes?: DenialCodesTranslations

  /**
   * Translations for ErrorCard components
   */
  errorCard?: ErrorCardTranslations

  /**
   * Translations for NoDataCard components
   */
  noDataCard?: NoDataCardTranslations

  /**
   * Translations for GridEmptyState components
   */
  gridEmptyState?: GridEmptyStateTranslations

  /**
   * Translations for DefaultLoading components
   */
  defaultLoading?: DefaultLoadingTranslations

  /**
   * Translations for DefaultError components
   */
  defaultError?: DefaultErrorTranslations

  // Additional component translations can be added here
  // For example:
  // datePicker?: DatePickerTranslations
  // pagination?: PaginationTranslations
  // etc.
}

interface DesignSystemTranslationsContextType {
  /**
   * Current translation values
   */
  translations: DesignSystemTranslations

  /**
   * Update translation values
   * @param newTranslations New translations to merge with existing ones
   */
  setTranslations: (
    newTranslations: DesignSystemTranslations,
    merge?: boolean
  ) => void

  /**
   * Update translations for a specific component
   * @param component Component name (key in DesignSystemTranslations)
   * @param componentTranslations New translations for the component
   * @param merge Whether to merge with existing translations (default: true)
   */
  setComponentTranslations: <K extends keyof DesignSystemTranslations>(
    component: K,
    componentTranslations: NonNullable<DesignSystemTranslations[K]>,
    merge?: boolean
  ) => void
}

// Add a unique symbol to mark the provider context
const PROVIDER_MARKER = Symbol('DesignSystemTranslationsProvider')

// Create context with default values
const DesignSystemTranslationsContext = createContext<
  DesignSystemTranslationsContextType & { __providerMarker?: symbol }
>({
  translations: {
    dialog: {},
    textField: {},
    basicPicker: {},
    filterPopover: {},
    actionMenu: {},
    agentTile: {},
    agentOutput: {},
    descriptionList: {},
    alert: {},
    skipNavLink: {},
    feedbackPrompt: {},
    feedbackMechanism: {},
    denialCodes: {}
  },
  setTranslations: () => {},
  setComponentTranslations: () => {},
  __providerMarker: undefined
})

/**
 * Hook to access all design system translations
 */
export function useDesignSystemTranslations() {
  const context = useContext(DesignSystemTranslationsContext)

  // For consumers outside the provider context, force re-render on global translation changes
  const [_, setTick] = useState(0)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const forceUpdate = () => setTick(tick => tick + 1)
      if (!window.__dsTranslationObservers) {
        window.__dsTranslationObservers = new Set()
      }
      window.__dsTranslationObservers.add(forceUpdate)
      return () => {
        if (window.__dsTranslationObservers) {
          window.__dsTranslationObservers.delete(forceUpdate)
        }
      }
    }
  }, [])

  // Always get the latest global translations
  const globalTranslations = getDesignSystemTranslations()

  // Robustly detect if we're inside a provider by checking for the marker symbol
  const isInsideProvider = context.__providerMarker === PROVIDER_MARKER
  return isInsideProvider
    ? context
    : {
        translations: globalTranslations,
        setTranslations: (
          newTranslations:
            | NonNullable<DesignSystemTranslations>
            | null
            | undefined,
          merge = true
        ) => {
          if (newTranslations == null) {
            setDesignSystemTranslations(
              {
                dialog: {},
                textField: {},
                basicPicker: {},
                filterPopover: {},
                actionMenu: {},
                agentTile: {},
                agentOutput: {},
                descriptionList: {},
                alert: {},
                skipNavLink: {},
                feedbackPrompt: {},
                feedbackMechanism: {},
                denialCodes: {}
              },
              false
            )
            return
          }
          if (!merge) {
            setDesignSystemTranslations(newTranslations, false)
            return
          }
          setDesignSystemTranslations({
            ...getDesignSystemTranslations(),
            ...newTranslations
          })
        }
      }
}

/**
 * Hook to access translations for a specific component
 * @param component Component name (key in DesignSystemTranslations)
 */
export function useComponentTranslations<
  K extends keyof DesignSystemTranslations
>(component: K) {
  const context = useContext(DesignSystemTranslationsContext)
  const { translations, setComponentTranslations } = context
  const isInsideProvider = context.__providerMarker === PROVIDER_MARKER

  // Always return an object even if the component translations are undefined
  return {
    isInsideProvider,
    translations: (translations[component] || {}) as NonNullable<
      DesignSystemTranslations[K]
    >,
    setTranslations: (
      newTranslations:
        | NonNullable<DesignSystemTranslations[K]>
        | null
        | undefined,
      merge = true
    ) => {
      console.log(
        'Setting translations for component:',
        component,
        newTranslations
      )
      if (
        newTranslations == null ||
        Object.keys(newTranslations).length === 0
      ) {
        console.log('Setting empty translations for component:', component)
        setComponentTranslations(
          component,
          {} as NonNullable<DesignSystemTranslations[K]>,
          false
        )
        return
      }
      if (!merge) {
        setComponentTranslations(component, newTranslations, false)
        return
      }
      setComponentTranslations(component, {
        ...((translations[component] || {}) as NonNullable<
          DesignSystemTranslations[K]
        >),
        ...newTranslations
      })
    }
  }
}

/**
 * Convenience hook for dialog translations (equivalent to the original useDialogTranslations)
 */
export function useDialogTranslations() {
  const result = useComponentTranslations('dialog')

  // Force re-renders for hooks outside of provider context
  const [_forceUpdateCounter, setForceUpdateCounter] = useState(0)
  const forceUpdate = () => setForceUpdateCounter(c => c + 1)

  // Only used for components outside the provider context
  // Re-fetch global translations on each render to always have latest
  const globalTranslations = getComponentTranslations('dialog')

  // Setup a global window callback for translation changes
  useEffect(() => {
    // Create a global callback if it doesn't exist
    if (typeof window !== 'undefined') {
      if (!window.__dsTranslationObservers) {
        window.__dsTranslationObservers = new Set()
      }

      // Add this component's force update function to observers
      window.__dsTranslationObservers.add(forceUpdate)

      return () => {
        // Clean up on unmount
        window.__dsTranslationObservers?.delete(forceUpdate)
      }
    }
  }, [])

  // If we're inside a provider, use the context value, otherwise use global
  return result.isInsideProvider
    ? result
    : {
        translations: globalTranslations,
        setTranslations: (
          newTranslations:
            | NonNullable<DesignSystemTranslations['dialog']>
            | null
            | undefined,
          merge = true
        ) => {
          if (newTranslations == null) {
            setGlobalComponentTranslations('dialog', {})
            return
          }
          if (!merge) {
            setGlobalComponentTranslations('dialog', newTranslations)
            return
          }
          setGlobalComponentTranslations('dialog', {
            ...getComponentTranslations('dialog'),
            ...newTranslations
          })
        }
      }
}

/**
 * Convenience hook for text field translations
 */
export function useTextFieldTranslations() {
  const result = useComponentTranslations('textField')

  // Force re-renders for hooks outside of provider context
  const [_forceUpdateCounter, setForceUpdateCounter] = useState(0)
  const forceUpdate = () => setForceUpdateCounter(c => c + 1)

  // Only used for components outside the provider context
  // Re-fetch global translations on each render to always have latest
  const globalTranslations = getComponentTranslations('textField')

  // Setup a global window callback for translation changes
  useEffect(() => {
    // Create a global callback if it doesn't exist
    if (typeof window !== 'undefined') {
      if (!window.__dsTranslationObservers) {
        window.__dsTranslationObservers = new Set()
      }

      // Add this component's force update function to observers
      window.__dsTranslationObservers.add(forceUpdate)

      return () => {
        // Clean up on unmount
        window.__dsTranslationObservers?.delete(forceUpdate)
      }
    }
  }, [])

  // If we're inside a provider, use the context value, otherwise use global
  return result.isInsideProvider
    ? result
    : {
        translations: globalTranslations,
        setTranslations: (
          newTranslations:
            | NonNullable<DesignSystemTranslations['textField']>
            | null
            | undefined,
          merge = true
        ) => {
          if (newTranslations == null) {
            setGlobalComponentTranslations('textField', {})
            return
          }
          if (!merge) {
            setGlobalComponentTranslations('textField', newTranslations)
            return
          }
          setGlobalComponentTranslations('textField', {
            ...getComponentTranslations('textField'),
            ...newTranslations
          })
        }
      }
}

/**
 * Convenience hook for BasicPicker translations
 */
export function useBasicPickerTranslations() {
  const result = useComponentTranslations('basicPicker')

  // Force re-renders for hooks outside of provider context
  const [_forceUpdateCounter, setForceUpdateCounter] = useState(0)
  const forceUpdate = () => setForceUpdateCounter(c => c + 1)

  // Only used for components outside the provider context
  // Re-fetch global translations on each render to always have latest
  const globalTranslations = getComponentTranslations('basicPicker')

  // Setup a global window callback for translation changes
  useEffect(() => {
    // Create a global callback if it doesn't exist
    if (typeof window !== 'undefined') {
      if (!window.__dsTranslationObservers) {
        window.__dsTranslationObservers = new Set()
      }

      // Add this component's force update function to observers
      window.__dsTranslationObservers.add(forceUpdate)

      return () => {
        // Clean up on unmount
        window.__dsTranslationObservers?.delete(forceUpdate)
      }
    }
  }, [])

  // If we're inside a provider, use the context value, otherwise use global
  return result.isInsideProvider
    ? result
    : {
        translations: globalTranslations,
        setTranslations: (
          newTranslations:
            | NonNullable<DesignSystemTranslations['basicPicker']>
            | null
            | undefined,
          merge = true
        ) => {
          if (newTranslations == null) {
            setGlobalComponentTranslations('basicPicker', {})
            return
          }
          if (!merge) {
            setGlobalComponentTranslations('basicPicker', newTranslations)
            return
          }
          setGlobalComponentTranslations('basicPicker', {
            ...getComponentTranslations('basicPicker'),
            ...newTranslations
          })
        }
      }
}

/**
 * Convenience hook for FilterPopover translations
 */
export function useFilterPopoverTranslations() {
  const result = useComponentTranslations('filterPopover')

  // Force re-renders for hooks outside of provider context
  const [_forceUpdateCounter, setForceUpdateCounter] = useState(0)
  const forceUpdate = () => setForceUpdateCounter(c => c + 1)

  // Only used for components outside the provider context
  // Re-fetch global translations on each render to always have latest
  const globalTranslations = getComponentTranslations('filterPopover')

  // Setup a global window callback for translation changes
  useEffect(() => {
    // Create a global callback if it doesn't exist
    if (typeof window !== 'undefined') {
      if (!window.__dsTranslationObservers) {
        window.__dsTranslationObservers = new Set()
      }

      // Add this component's force update function to observers
      window.__dsTranslationObservers.add(forceUpdate)

      return () => {
        // Clean up on unmount
        window.__dsTranslationObservers?.delete(forceUpdate)
      }
    }
  }, [])

  // If we're inside a provider, use the context value, otherwise use global
  return result.isInsideProvider
    ? result
    : {
        translations: globalTranslations,
        setTranslations: (
          newTranslations:
            | NonNullable<DesignSystemTranslations['filterPopover']>
            | null
            | undefined,
          merge = true
        ) => {
          if (newTranslations == null) {
            setGlobalComponentTranslations('filterPopover', {})
            return
          }

          if (!merge) {
            setGlobalComponentTranslations('filterPopover', newTranslations)
            return
          }

          setGlobalComponentTranslations('filterPopover', {
            ...getComponentTranslations('filterPopover'),
            ...newTranslations
          })
        }
      }
}

/**
 * Convenience hook for ActionMenu translations
 */
export function useActionMenuTranslations() {
  const result = useComponentTranslations('actionMenu')

  // Force re-renders for hooks outside of provider context
  const [_forceUpdateCounter, setForceUpdateCounter] = useState(0)
  const forceUpdate = () => setForceUpdateCounter(c => c + 1)

  // Only used for components outside the provider context
  // Re-fetch global translations on each render to always have latest
  const globalTranslations = getComponentTranslations('actionMenu')

  // Setup a global window callback for translation changes
  useEffect(() => {
    // Create a global callback if it doesn't exist
    if (typeof window !== 'undefined') {
      if (!window.__dsTranslationObservers) {
        window.__dsTranslationObservers = new Set()
      }

      // Add this component's force update function to observers
      window.__dsTranslationObservers.add(forceUpdate)

      return () => {
        // Clean up on unmount
        window.__dsTranslationObservers?.delete(forceUpdate)
      }
    }
  }, [])

  // If we're inside a provider, use the context value, otherwise use global
  return result.isInsideProvider
    ? result
    : {
        translations: globalTranslations,
        setTranslations: (
          newTranslations:
            | NonNullable<DesignSystemTranslations['actionMenu']>
            | null
            | undefined,
          merge = true
        ) => {
          if (newTranslations == null) {
            setGlobalComponentTranslations('actionMenu', {})
            return
          }

          if (!merge) {
            setGlobalComponentTranslations('actionMenu', newTranslations)
            return
          }

          setGlobalComponentTranslations('actionMenu', {
            ...getComponentTranslations('actionMenu'),
            ...newTranslations
          })
        }
      }
}

/**
 * Convenience hook for AgentTile translations
 */
export function useAgentTileTranslations() {
  const result = useComponentTranslations('agentTile')

  // Force re-renders for hooks outside of provider context
  const [_forceUpdateCounter, setForceUpdateCounter] = useState(0)
  const forceUpdate = () => setForceUpdateCounter(c => c + 1)

  // Only used for components outside the provider context
  // Re-fetch global translations on each render to always have latest
  const globalTranslations = getComponentTranslations('agentTile')

  // Setup a global window callback for translation changes
  useEffect(() => {
    // Create a global callback if it doesn't exist
    if (typeof window !== 'undefined') {
      if (!window.__dsTranslationObservers) {
        window.__dsTranslationObservers = new Set()
      }

      // Add this component's force update function to observers
      window.__dsTranslationObservers.add(forceUpdate)

      return () => {
        // Clean up on unmount
        window.__dsTranslationObservers?.delete(forceUpdate)
      }
    }
  }, [])

  // If we're inside a provider, use the context value, otherwise use global
  return result.isInsideProvider
    ? result
    : {
        translations: globalTranslations,
        setTranslations: (
          newTranslations:
            | NonNullable<DesignSystemTranslations['agentTile']>
            | null
            | undefined,
          merge = true
        ) => {
          if (newTranslations == null) {
            setGlobalComponentTranslations('agentTile', {})
            return
          }
          if (!merge) {
            setGlobalComponentTranslations('agentTile', newTranslations)
            return
          }
          setGlobalComponentTranslations('agentTile', {
            ...getComponentTranslations('agentTile'),
            ...newTranslations
          })
        }
      }
}

/**
 * Convenience hook for AgentOutput translations
 */
export function useAgentOutputTranslations() {
  const result = useComponentTranslations('agentOutput')

  // Force re-renders for hooks outside of provider context
  const [_forceUpdateCounter, setForceUpdateCounter] = useState(0)
  const forceUpdate = () => setForceUpdateCounter(c => c + 1)

  // Only used for components outside the provider context
  // Re-fetch global translations on each render to always have latest
  const globalTranslations = getComponentTranslations('agentOutput')

  // Setup a global window callback for translation changes
  useEffect(() => {
    // Create a global callback if it doesn't exist
    if (typeof window !== 'undefined') {
      if (!window.__dsTranslationObservers) {
        window.__dsTranslationObservers = new Set()
      }

      // Add this component's force update function to observers
      window.__dsTranslationObservers.add(forceUpdate)

      return () => {
        // Clean up on unmount
        window.__dsTranslationObservers?.delete(forceUpdate)
      }
    }
  }, [])

  // If we're inside a provider, use the context value, otherwise use global
  return result.isInsideProvider
    ? result
    : {
        translations: globalTranslations,
        setTranslations: (
          newTranslations:
            | NonNullable<DesignSystemTranslations['agentOutput']>
            | null
            | undefined,
          merge = true
        ) => {
          if (newTranslations == null) {
            setGlobalComponentTranslations('agentOutput', {})
            return
          }
          if (!merge) {
            setGlobalComponentTranslations('agentOutput', newTranslations)
            return
          }
          setGlobalComponentTranslations('agentOutput', {
            ...getComponentTranslations('agentOutput'),
            ...newTranslations
          })
        }
      }
}

/**
 * Convenience hook for DescriptionList translations
 */
export function useDescriptionListTranslations() {
  const result = useComponentTranslations('descriptionList')

  // Force re-renders for hooks outside of provider context
  const [_forceUpdateCounter, setForceUpdateCounter] = useState(0)
  const forceUpdate = () => setForceUpdateCounter(c => c + 1)

  // Only used for components outside the provider context
  // Re-fetch global translations on each render to always have latest
  const globalTranslations = getComponentTranslations('descriptionList')

  // Setup a global window callback for translation changes
  useEffect(() => {
    // Create a global callback if it doesn't exist
    if (typeof window !== 'undefined') {
      if (!window.__dsTranslationObservers) {
        window.__dsTranslationObservers = new Set()
      }

      // Add this component's force update function to observers
      window.__dsTranslationObservers.add(forceUpdate)

      return () => {
        // Clean up on unmount
        window.__dsTranslationObservers?.delete(forceUpdate)
      }
    }
  }, [])

  // If we're inside a provider, use the context value, otherwise use global
  return result.isInsideProvider
    ? result
    : {
        translations: globalTranslations,
        setTranslations: (
          newTranslations:
            | NonNullable<DesignSystemTranslations['descriptionList']>
            | null
            | undefined,
          merge = true
        ) => {
          if (newTranslations == null) {
            setGlobalComponentTranslations('descriptionList', {})
            return
          }
          if (!merge) {
            setGlobalComponentTranslations('descriptionList', newTranslations)
            return
          }
          setGlobalComponentTranslations('descriptionList', {
            ...getComponentTranslations('descriptionList'),
            ...newTranslations
          })
        }
      }
}

/**
 * Convenience hook for SkipNavLink translations
 */
export function useSkipNavLinkTranslations() {
  const result = useComponentTranslations('skipNavLink')

  // Force re-renders for hooks outside of provider context
  const [_forceUpdateCounter, setForceUpdateCounter] = useState(0)
  const forceUpdate = () => setForceUpdateCounter(c => c + 1)

  // Only used for components outside the provider context
  // Re-fetch global translations on each render to always have latest
  const globalTranslations = getComponentTranslations('skipNavLink')

  // Setup a global window callback for translation changes
  useEffect(() => {
    // Create a global callback if it doesn't exist
    if (typeof window !== 'undefined') {
      if (!window.__dsTranslationObservers) {
        window.__dsTranslationObservers = new Set()
      }

      // Add this component's force update function to observers
      window.__dsTranslationObservers.add(forceUpdate)

      return () => {
        // Clean up on unmount
        window.__dsTranslationObservers?.delete(forceUpdate)
      }
    }
  }, [])

  // If we're inside a provider, use the context value, otherwise use global
  return result.isInsideProvider
    ? result
    : {
        translations: globalTranslations,
        setTranslations: (
          newTranslations:
            | NonNullable<DesignSystemTranslations['skipNavLink']>
            | null
            | undefined,
          merge = true
        ) => {
          if (newTranslations == null) {
            setGlobalComponentTranslations('skipNavLink', {})
            return
          }
          if (!merge) {
            setGlobalComponentTranslations('skipNavLink', newTranslations)
            return
          }
          setGlobalComponentTranslations('skipNavLink', {
            ...getComponentTranslations('skipNavLink'),
            ...newTranslations
          })
        }
      }
}

/**
 * Convenience hook for Alert translations
 */
export function useAlertTranslations() {
  const result = useComponentTranslations('alert')

  // Force re-renders for hooks outside of provider context
  const [_forceUpdateCounter, setForceUpdateCounter] = useState(0)
  const forceUpdate = () => setForceUpdateCounter(c => c + 1)

  // Only used for components outside the provider context
  // Re-fetch global translations on each render to always have latest
  const globalTranslations = getComponentTranslations('alert')

  // Setup a global window callback for translation changes
  useEffect(() => {
    // Create a global callback if it doesn't exist
    if (typeof window !== 'undefined') {
      if (!window.__dsTranslationObservers) {
        window.__dsTranslationObservers = new Set()
      }

      // Add this component's force update function to observers
      window.__dsTranslationObservers.add(forceUpdate)

      return () => {
        // Clean up on unmount
        window.__dsTranslationObservers?.delete(forceUpdate)
      }
    }
  }, [])

  // If we're inside a provider, use the context value, otherwise use global
  return result.isInsideProvider
    ? result
    : {
        translations: globalTranslations,
        setTranslations: (
          newTranslations:
            | NonNullable<DesignSystemTranslations['alert']>
            | null
            | undefined,
          merge = true
        ) => {
          if (newTranslations == null) {
            setGlobalComponentTranslations('alert', {})
            return
          }
          if (!merge) {
            setGlobalComponentTranslations('alert', newTranslations)
            return
          }
          setGlobalComponentTranslations('alert', {
            ...getComponentTranslations('alert'),
            ...newTranslations
          })
        }
      }
}

/**
 * Convenience hook for FeedbackPrompt translations
 */
export function useFeedbackPromptTranslations() {
  const result = useComponentTranslations('feedbackPrompt')

  // Force re-renders for hooks outside of provider context
  const [_forceUpdateCounter, setForceUpdateCounter] = useState(0)
  const forceUpdate = () => setForceUpdateCounter(c => c + 1)

  // Only used for components outside the provider context
  // Re-fetch global translations on each render to always have latest
  const globalTranslations = getComponentTranslations('feedbackPrompt')

  // Setup a global window callback for translation changes
  useEffect(() => {
    // Create a global callback if it doesn't exist
    if (typeof window !== 'undefined') {
      if (!window.__dsTranslationObservers) {
        window.__dsTranslationObservers = new Set()
      }

      // Add this component's force update function to observers
      window.__dsTranslationObservers.add(forceUpdate)

      return () => {
        // Clean up on unmount
        window.__dsTranslationObservers?.delete(forceUpdate)
      }
    }
  }, [])

  // If we're inside a provider, use the context value, otherwise use global
  return result.isInsideProvider
    ? result
    : {
        translations: globalTranslations,
        setTranslations: (
          newTranslations:
            | NonNullable<DesignSystemTranslations['feedbackPrompt']>
            | null
            | undefined,
          merge = true
        ) => {
          if (newTranslations == null) {
            setGlobalComponentTranslations('feedbackPrompt', {})
            return
          }
          if (!merge) {
            setGlobalComponentTranslations('feedbackPrompt', newTranslations)
            return
          }
          setGlobalComponentTranslations('feedbackPrompt', {
            ...getComponentTranslations('feedbackPrompt'),
            ...newTranslations
          })
        }
      }
}

/**
 * Convenience hook for FeedbackMechanism translations
 */
export function useFeedbackMechanismTranslations() {
  const result = useComponentTranslations('feedbackMechanism')

  // Force re-renders for hooks outside of provider context
  const [_forceUpdateCounter, setForceUpdateCounter] = useState(0)
  const forceUpdate = () => setForceUpdateCounter(c => c + 1)

  // Only used for components outside the provider context
  // Re-fetch global translations on each render to always have latest
  const globalTranslations = getComponentTranslations('feedbackMechanism')

  // Setup a global window callback for translation changes
  useEffect(() => {
    // Create a global callback if it doesn't exist
    if (typeof window !== 'undefined') {
      if (!window.__dsTranslationObservers) {
        window.__dsTranslationObservers = new Set()
      }

      // Add this component's force update function to observers
      window.__dsTranslationObservers.add(forceUpdate)

      return () => {
        // Clean up on unmount
        window.__dsTranslationObservers?.delete(forceUpdate)
      }
    }
  }, [])

  // If we're inside a provider, use the context value, otherwise use global
  return result.isInsideProvider
    ? result
    : {
        translations: globalTranslations,
        setTranslations: (
          newTranslations:
            | NonNullable<DesignSystemTranslations['feedbackMechanism']>
            | null
            | undefined,
          merge = true
        ) => {
          if (newTranslations == null) {
            setGlobalComponentTranslations('feedbackMechanism', {})
            return
          }
          if (!merge) {
            setGlobalComponentTranslations('feedbackMechanism', newTranslations)
            return
          }
          setGlobalComponentTranslations('feedbackMechanism', {
            ...getComponentTranslations('feedbackMechanism'),
            ...newTranslations
          })
        }
      }
}

/**
 * Convenience hook for DenialCodes translations
 */
export function useDenialCodesTranslations() {
  const result = useComponentTranslations('denialCodes')

  // Force re-renders for hooks outside of provider context
  const [_forceUpdateCounter, setForceUpdateCounter] = useState(0)
  const forceUpdate = () => setForceUpdateCounter(c => c + 1)

  const globalTranslations = getComponentTranslations('denialCodes')

  useEffect(() => {
    if (typeof window !== 'undefined') {
      if (!window.__dsTranslationObservers) {
        window.__dsTranslationObservers = new Set()
      }
      window.__dsTranslationObservers.add(forceUpdate)
      return () => {
        window.__dsTranslationObservers?.delete(forceUpdate)
      }
    }
  }, [])

  return result.isInsideProvider
    ? result
    : {
        translations: globalTranslations,
        setTranslations: (
          newTranslations:
            | NonNullable<DesignSystemTranslations['denialCodes']>
            | null
            | undefined,
          merge = true
        ) => {
          if (newTranslations == null) {
            setGlobalComponentTranslations('denialCodes', {})
            return
          }
          if (!merge) {
            setGlobalComponentTranslations('denialCodes', newTranslations)
            return
          }
          setGlobalComponentTranslations('denialCodes', {
            ...getComponentTranslations('denialCodes'),
            ...newTranslations
          })
        }
      }
}

/**
 * Convenience hook for ErrorCard translations
 */
export function useErrorCardTranslations() {
  const result = useComponentTranslations('errorCard')

  // Force re-renders for hooks outside of provider context
  const [_forceUpdateCounter, setForceUpdateCounter] = useState(0)
  const forceUpdate = () => setForceUpdateCounter(c => c + 1)

  const globalTranslations = getComponentTranslations('errorCard')

  useEffect(() => {
    if (typeof window !== 'undefined') {
      if (!window.__dsTranslationObservers) {
        window.__dsTranslationObservers = new Set()
      }
      window.__dsTranslationObservers.add(forceUpdate)
      return () => {
        window.__dsTranslationObservers?.delete(forceUpdate)
      }
    }
  }, [])

  return result.isInsideProvider
    ? result
    : {
        translations: globalTranslations,
        setTranslations: (
          newTranslations:
            | NonNullable<DesignSystemTranslations['errorCard']>
            | null
            | undefined,
          merge = true
        ) => {
          if (newTranslations == null) {
            setGlobalComponentTranslations('errorCard', {})
            return
          }
          if (!merge) {
            setGlobalComponentTranslations('errorCard', newTranslations)
            return
          }
          setGlobalComponentTranslations('errorCard', {
            ...getComponentTranslations('errorCard'),
            ...newTranslations
          })
        }
      }
}

/**
 * Convenience hook for NoDataCard translations
 */
export function useNoDataCardTranslations() {
  const result = useComponentTranslations('noDataCard')

  // Force re-renders for hooks outside of provider context
  const [_forceUpdateCounter, setForceUpdateCounter] = useState(0)
  const forceUpdate = () => setForceUpdateCounter(c => c + 1)

  const globalTranslations = getComponentTranslations('noDataCard')

  useEffect(() => {
    if (typeof window !== 'undefined') {
      if (!window.__dsTranslationObservers) {
        window.__dsTranslationObservers = new Set()
      }
      window.__dsTranslationObservers.add(forceUpdate)
      return () => {
        window.__dsTranslationObservers?.delete(forceUpdate)
      }
    }
  }, [])

  return result.isInsideProvider
    ? result
    : {
        translations: globalTranslations,
        setTranslations: (
          newTranslations:
            | NonNullable<DesignSystemTranslations['noDataCard']>
            | null
            | undefined,
          merge = true
        ) => {
          if (newTranslations == null) {
            setGlobalComponentTranslations('noDataCard', {})
            return
          }
          if (!merge) {
            setGlobalComponentTranslations('noDataCard', newTranslations)
            return
          }
          setGlobalComponentTranslations('noDataCard', {
            ...getComponentTranslations('noDataCard'),
            ...newTranslations
          })
        }
      }
}

/**
 * Convenience hook for GridEmptyState translations
 */
export function useGridEmptyStateTranslations() {
  const result = useComponentTranslations('gridEmptyState')

  // Force re-renders for hooks outside of provider context
  const [_forceUpdateCounter, setForceUpdateCounter] = useState(0)
  const forceUpdate = () => setForceUpdateCounter(c => c + 1)

  const globalTranslations = getComponentTranslations('gridEmptyState')

  useEffect(() => {
    if (typeof window !== 'undefined') {
      if (!window.__dsTranslationObservers) {
        window.__dsTranslationObservers = new Set()
      }
      window.__dsTranslationObservers.add(forceUpdate)
      return () => {
        window.__dsTranslationObservers?.delete(forceUpdate)
      }
    }
  }, [])

  return result.isInsideProvider
    ? result
    : {
        translations: globalTranslations,
        setTranslations: (
          newTranslations:
            | NonNullable<DesignSystemTranslations['gridEmptyState']>
            | null
            | undefined,
          merge = true
        ) => {
          if (newTranslations == null) {
            setGlobalComponentTranslations('gridEmptyState', {})
            return
          }
          if (!merge) {
            setGlobalComponentTranslations('gridEmptyState', newTranslations)
            return
          }
          setGlobalComponentTranslations('gridEmptyState', {
            ...getComponentTranslations('gridEmptyState'),
            ...newTranslations
          })
        }
      }
}

/**
 * Convenience hook for DefaultLoading translations
 */
export function useDefaultLoadingTranslations() {
  const result = useComponentTranslations('defaultLoading')

  // Force re-renders for hooks outside of provider context
  const [_forceUpdateCounter, setForceUpdateCounter] = useState(0)
  const forceUpdate = () => setForceUpdateCounter(c => c + 1)

  const globalTranslations = getComponentTranslations('defaultLoading')

  useEffect(() => {
    if (typeof window !== 'undefined') {
      if (!window.__dsTranslationObservers) {
        window.__dsTranslationObservers = new Set()
      }
      window.__dsTranslationObservers.add(forceUpdate)
      return () => {
        window.__dsTranslationObservers?.delete(forceUpdate)
      }
    }
  }, [])

  return result.isInsideProvider
    ? result
    : {
        translations: globalTranslations,
        setTranslations: (
          newTranslations:
            | NonNullable<DesignSystemTranslations['defaultLoading']>
            | null
            | undefined,
          merge = true
        ) => {
          if (newTranslations == null) {
            setGlobalComponentTranslations('defaultLoading', {})
            return
          }
          if (!merge) {
            setGlobalComponentTranslations('defaultLoading', newTranslations)
            return
          }
          setGlobalComponentTranslations('defaultLoading', {
            ...getComponentTranslations('defaultLoading'),
            ...newTranslations
          })
        }
      }
}

/**
 * Convenience hook for DefaultError translations
 */
export function useDefaultErrorTranslations() {
  const result = useComponentTranslations('defaultError')

  // Force re-renders for hooks outside of provider context
  const [_forceUpdateCounter, setForceUpdateCounter] = useState(0)
  const forceUpdate = () => setForceUpdateCounter(c => c + 1)

  const globalTranslations = getComponentTranslations('defaultError')

  useEffect(() => {
    if (typeof window !== 'undefined') {
      if (!window.__dsTranslationObservers) {
        window.__dsTranslationObservers = new Set()
      }
      window.__dsTranslationObservers.add(forceUpdate)
      return () => {
        window.__dsTranslationObservers?.delete(forceUpdate)
      }
    }
  }, [])

  return result.isInsideProvider
    ? result
    : {
        translations: globalTranslations,
        setTranslations: (
          newTranslations:
            | NonNullable<DesignSystemTranslations['defaultError']>
            | null
            | undefined,
          merge = true
        ) => {
          if (newTranslations == null) {
            setGlobalComponentTranslations('defaultError', {})
            return
          }
          if (!merge) {
            setGlobalComponentTranslations('defaultError', newTranslations)
            return
          }
          setGlobalComponentTranslations('defaultError', {
            ...getComponentTranslations('defaultError'),
            ...newTranslations
          })
        }
      }
}

interface DesignSystemTranslationsProviderProps {
  /**
   * Default translations to use
   */
  defaultTranslations?: DesignSystemTranslations

  /**
   * Children components
   */
  children: ReactNode

  /**
   * Whether to sync with global translations
   * When true, changes made through the context will also update global translations
   * @default true
   */
  syncWithGlobalTranslations?: boolean
}

/**
 * Provider component to set global design system translations
 */
export function DesignSystemTranslationsProvider({
  defaultTranslations = {},
  children,
  syncWithGlobalTranslations = true
}: DesignSystemTranslationsProviderProps) {
  // Initialize with a merge of global translations and default translations
  const initialTranslations = {
    ...getDesignSystemTranslations(),
    ...defaultTranslations
  }

  // Use React's useState to properly manage the translations state
  const [translations, setTranslationsState] =
    useState<DesignSystemTranslations>(initialTranslations)

  // If we're syncing with global translations, set them on mount with the defaults
  useEffect(() => {
    if (
      syncWithGlobalTranslations &&
      defaultTranslations &&
      Object.keys(defaultTranslations).length > 0
    ) {
      setDesignSystemTranslations(defaultTranslations)
    }
  }, [defaultTranslations, syncWithGlobalTranslations])

  // Listen for global translation changes if we're syncing
  const [_forceUpdateCounter, setForceUpdateCounter] = useState(0)

  useEffect(() => {
    if (syncWithGlobalTranslations) {
      const forceUpdate = () => {
        setForceUpdateCounter(c => c + 1)
        // Update internal state with latest global translations
        const globalTranslations = getDesignSystemTranslations()
        setTranslationsState(prev => ({
          ...prev,
          ...globalTranslations
        }))
      }

      if (typeof window !== 'undefined') {
        if (!window.__dsTranslationObservers) {
          window.__dsTranslationObservers = new Set()
        }

        window.__dsTranslationObservers.add(forceUpdate)

        return () => {
          if (window.__dsTranslationObservers) {
            window.__dsTranslationObservers.delete(forceUpdate)
          }
        }
      }
    }
  }, [syncWithGlobalTranslations])

  const setTranslations = (
    newTranslations: DesignSystemTranslations | null | undefined,
    merge = true
  ) => {
    if (!newTranslations) {
      setTranslationsState({})
      if (syncWithGlobalTranslations) {
        setDesignSystemTranslations({})
      }
      return {}
    }
    if (!merge) {
      setTranslationsState(newTranslations)
      if (syncWithGlobalTranslations) {
        setDesignSystemTranslations(newTranslations)
      }
      return newTranslations
    }
    // Deep merge the translations
    const merged = { ...translations }
    Object.keys(newTranslations).forEach(component => {
      const componentKey = component as keyof DesignSystemTranslations
      if (newTranslations[componentKey]) {
        merged[componentKey] = {
          ...merged[componentKey],
          ...newTranslations[componentKey]
        }
      }
    })
    if (syncWithGlobalTranslations) {
      setDesignSystemTranslations(newTranslations)
    }
    setTranslationsState(merged)
    return merged
  }

  const setComponentTranslations = <K extends keyof DesignSystemTranslations>(
    component: K,
    componentTranslations: NonNullable<DesignSystemTranslations[K]>,
    merge = true
  ) => {
    if (!merge) {
      setTranslationsState(prevTranslations => ({
        ...prevTranslations,
        [component]: componentTranslations
      }))
      if (syncWithGlobalTranslations) {
        setGlobalComponentTranslations(component, componentTranslations, false)
      }
      return
    }
    setTranslationsState(prevTranslations => {
      const updated = {
        ...prevTranslations,
        [component]: {
          ...prevTranslations[component],
          ...componentTranslations
        }
      }

      // Sync with global translations if needed
      if (syncWithGlobalTranslations) {
        setGlobalComponentTranslations(component, componentTranslations, true)
      }

      return updated
    })
  }

  return (
    <DesignSystemTranslationsContext.Provider
      value={{
        translations,
        setTranslations,
        setComponentTranslations,
        __providerMarker: PROVIDER_MARKER
      }}
    >
      {children}
    </DesignSystemTranslationsContext.Provider>
  )
}
