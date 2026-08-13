import type { DesignSystemTranslations } from '@/service-design-system/lib/translations/DesignSystemTranslationsContext'

// Variable to store globally set translations when not using context
let globalTranslations: DesignSystemTranslations = {}

/**
 * Notify all translation observers about changes
 * @internal Used by translation functions
 */
function notifyTranslationObservers(): void {
  if (typeof window !== 'undefined' && window.__dsTranslationObservers) {
    window.__dsTranslationObservers.forEach(observer => observer())
  }
}

/**
 * Set global translations for all design system components
 *
 * @example
 * ```tsx
 * // Set global translations at the app entry point
 * import { setDesignSystemTranslations } from '@/service-design-system/lib/translations/global'
 *
 * setDesignSystemTranslations({
 *   dialog: {
 *     alertOkLabel: 'Understood',
 *     confirmLabel: 'Yes',
 *     cancelLabel: 'No'
 *   },
 *   // translations for other components
 * })
 * ```
 *
 * This is an alternative to using the DesignSystemTranslationsProvider for simpler apps.
 */
export function setDesignSystemTranslations(
  translations: DesignSystemTranslations | null | undefined,
  merge = true
): void {
  if (!translations) {
    globalTranslations = {}
  }
  if (!merge) {
    globalTranslations = { ...translations }
    notifyTranslationObservers()
    return
  }
  // loop through the keys and call setComponentTranslations
  for (const component in translations) {
    if (Object.hasOwn(translations, component)) {
      const key = component as keyof DesignSystemTranslations
      setComponentTranslations(key, translations[key], merge)
    }
  }
  notifyTranslationObservers()
}

/**
 * Set global translations for a specific component
 *
 * @example
 * ```tsx
 * // Set global translations for dialog components
 * import { setComponentTranslations } from '@/service-design-system/lib/translations/global'
 *
 * setComponentTranslations('dialog', {
 *   alertOkLabel: 'Understood',
 *   confirmLabel: 'Yes',
 *   cancelLabel: 'No'
 * })
 * ```
 */
export function setComponentTranslations<
  K extends keyof DesignSystemTranslations
>(
  component: K,
  translations: NonNullable<DesignSystemTranslations[K]> | null | undefined,
  merge = true
): void {
  if (!translations) {
    globalTranslations[component] = {}
    notifyTranslationObservers()
    return
  }
  if (!merge) {
    globalTranslations[component] = { ...translations }
    notifyTranslationObservers()
    return
  }
  if (!globalTranslations[component]) {
    globalTranslations[component] = {}
  }
  globalTranslations[component] = {
    ...globalTranslations[component],
    ...translations
  }
  notifyTranslationObservers()
}

/**
 * Get all global translations
 * @internal Used by components
 */
export function getDesignSystemTranslations(): DesignSystemTranslations {
  // Ensure component translation namespaces exist in the returned object
  return {
    dialog: {},
    textField: {},
    basicPicker: {},
    filterPopover: {},
    actionMenu: {},
    agentTile: {},
    agentOutput: {},
    descriptionList: {},
    alert: {},
    feedbackPrompt: {},
    feedbackMechanism: {},
    denialCodes: {},
    ...globalTranslations
  }
}

/**
 * Get global translations for a specific component
 * @internal Used by components
 */
export function getComponentTranslations<
  K extends keyof DesignSystemTranslations
>(component: K): NonNullable<DesignSystemTranslations[K]> {
  return (globalTranslations[component] || {}) as NonNullable<
    DesignSystemTranslations[K]
  >
}
