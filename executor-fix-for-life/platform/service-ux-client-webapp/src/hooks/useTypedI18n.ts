import { useEnvironment } from '@/src/hooks/useStores'

/** Expose the hook returned type */
export type UseTypedI18n = ReturnType<typeof useTypedI18n>

/**
 * Return i18n instance of toolings from the environment.
 */
export function useTypedI18n() {
  const environment = useEnvironment()

  const { i18next, i18nHelpers, i18nFormatters } = environment.i18n

  return {
    /**
     * i18n object
     */

    // expose the full object
    i18n: i18next,
    // expose all the i18n properties (for destructuring)
    ...environment.i18n.i18next,

    /**
     * Translations functions
     */

    // override t with the typed t function
    t: i18nHelpers.t,
    // handle pluralization based on a `count` interpolation variable
    tPlural: i18nHelpers.tPlural,
    // provide a unsafe version for very specific case
    tUnsafe: i18nHelpers.tUnsafe,

    /**
     * Helpers
     */

    // others
    i18nHelpers,
    i18nFormatters
  }
}
