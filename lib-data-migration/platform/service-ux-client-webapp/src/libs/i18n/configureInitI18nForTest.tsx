import type { Config } from '@/src/environment/config'
import {
  configureI18n,
  type I18nTypedInit
} from '@/src/libs/i18n/configureI18n'
import { enTranslations } from '@/src/translations/en'

/**
 * Configure and initialize the i18n instance for tests.
 */
export function configureI18nForTest(config: Config): I18nTypedInit {
  const { i18next: i18n, i18nHelpers, i18nFormatters } = configureI18n(config)

  // Add translations from generated translations, as we don't load them via XHR in tests
  i18n.addResourceBundle('en', 'translation', enTranslations, true, true)

  return { i18next: i18n, i18nHelpers, i18nFormatters }
}
