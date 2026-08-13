import i18n from 'i18next'
import LanguageDetector from 'i18next-browser-languagedetector'
import { initReactI18next } from 'react-i18next'
import type { Config } from '@/src/environment/config'
import type { I18nTypedInit } from '@/src/libs/i18n/configureI18n'
import { i18nFormatters, i18nHelpers } from '@/src/libs/i18n/i18nHelpers'
import { enTranslations } from '@/src/translations/en'

/**
 * Configure and initialize the i18n instance for tests.
 * This version is synchronous as it doesn't load translations via HTTP.
 */
export function configureI18nForTest(config: Config): I18nTypedInit {
  // Create a separate i18n instance for tests to avoid conflicts
  const testI18n = i18n.createInstance()

  testI18n
    .use(LanguageDetector)
    .use(initReactI18next)
    .init({
      debug: config.DEBUG,
      fallbackLng: 'en',
      lng: 'en',
      interpolation: {
        escapeValue: false
      },
      supportedLngs: config.SUPPORTED_LANGUAGES,
      // Don't use HTTP backend in tests - we'll add resources directly
      resources: {
        en: {
          translation: enTranslations
        }
      }
    })

  return {
    i18next: testI18n,
    i18nHelpers: i18nHelpers(testI18n),
    i18nFormatters: i18nFormatters(testI18n)
  }
}
