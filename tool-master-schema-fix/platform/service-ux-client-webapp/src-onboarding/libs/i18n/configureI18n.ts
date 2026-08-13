import type { Config } from '../../environment/config'

export interface I18nTypedInit {
  i18next: {
    language: string
  }
  i18nHelpers: {
    t: (key: string) => string
    tPlural: (key: string) => string
    tUnsafe: (key: string) => string
    exists: (key: string) => boolean
  }
  i18nFormatters: Record<string, never>
}

/**
 * Initializes onboarding i18n helpers for the current runtime.
 */
export async function configureI18n(_config: Config): Promise<I18nTypedInit> {
  return {
    i18next: {
      language: 'en'
    },
    i18nHelpers: {
      t: (key: string) => key,
      tPlural: (key: string) => key,
      tUnsafe: (key: string) => key,
      exists: () => true
    },
    i18nFormatters: {}
  }
}
