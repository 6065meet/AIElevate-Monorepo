import i18n from 'i18next'
import LanguageDetector from 'i18next-browser-languagedetector'
import i18nHttpBackend from 'i18next-http-backend'
import { initReactI18next } from 'react-i18next'
import type { Config } from '@/src/environment/config'
import type { I18nFormatters, I18nHelpers } from '@/src/libs/i18n/i18nHelpers'
import { type I18next, i18nFormatters, i18nHelpers } from './i18nHelpers'

export interface I18nTypedInit {
  i18next: I18next
  i18nHelpers: I18nHelpers
  i18nFormatters: I18nFormatters
}

/**
 * Configure and initialize the i18n instance.
 */
export function configureI18n(config: Config): I18nTypedInit {
  _configureI18n(config)

  return {
    i18next: i18n,
    i18nHelpers: i18nHelpers(i18n),
    i18nFormatters: i18nFormatters(i18n)
  }
}

/**
 * Configure the i18n instance according to the environment.
 */
function _configureI18n(config: Config) {
  i18n
    .use(i18nHttpBackend)
    // detect user language
    // learn more: https://github.com/i18next/i18next-browser-languageDetector
    .use(LanguageDetector)
    // pass the i18n instance to react-i18next.
    .use(initReactI18next)
    // init i18next
    // for all options read: https://www.i18next.com/overview/configuration-options
    .init({
      debug: config.DEBUG,
      fallbackLng: 'en',
      interpolation: {
        escapeValue: false // not needed for react as it escapes by default
      },
      supportedLngs: config.SUPPORTED_LANGUAGES,
      detection: {
        // you can set the language in the querystring via `?lng=de` or `?lng=en` -- this will make it sticky.
        // If nothing is found in querystring OR localStorage, it will check `navigator.language` to auto-detect the language based on the user's current location
        order: ['querystring', 'localStorage', 'navigator']
      },
      backend: {
        // Add cache-busting parameter to prevent translation files from being cached
        // This ensures users always get the latest translations when the app is updated
        // Use APP_VERSION from build process if available, otherwise use timestamp for development
        // The APP_VERSION is currently coming from the package.json version, so to ensure
        // cache gets busted, just bump that version when there's a new release (as we should)
        queryStringParams: {
          v: config.APP_VERSION || new Date().toISOString().slice(0, 10)
        }
      }
    })
}
