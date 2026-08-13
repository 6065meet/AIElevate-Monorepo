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
 * Returns a promise that resolves when translations are loaded and ready.
 *
 * IMPORTANT: This function must be awaited before rendering any components
 * to prevent race conditions where components try to use translations before
 * they are loaded from the server.
 */
export async function configureI18n(config: Config): Promise<I18nTypedInit> {
  const i18nInstance = await _configureI18n(config)

  return {
    i18next: i18nInstance,
    i18nHelpers: i18nHelpers(i18nInstance),
    i18nFormatters: i18nFormatters(i18nInstance)
  }
}

/**
 * Configure the i18n instance according to the environment.
 * Returns a promise that resolves with the initialized i18n instance.
 */
async function _configureI18n(config: Config): Promise<I18next> {
  /**
   * Return a cache-busting parameter to prevent translation files from being cached across deployments.
   * Use AILEVATE_GIT_COMMIT_SHA from build process if available, otherwise use timestamp for development.
   */
  const getTranslationsVersion = () => {
    const isGitShaDefined =
      // not defined in local environments
      config.AILEVATE_GIT_COMMIT_SHA &&
      // for some reasons, git SHA can be set to '1', so we fallback to timestamp in this case
      config.AILEVATE_GIT_COMMIT_SHA !== '1' &&
      // also ignore 'unknown' value which is the fallback value
      config.AILEVATE_GIT_COMMIT_SHA !== 'unknown'

    const value = isGitShaDefined
      ? config.AILEVATE_GIT_COMMIT_SHA
      : Date.now().toString()

    return value.slice(0, 15)
  }

  await i18n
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
        queryStringParams: {
          v: getTranslationsVersion()
        }
      }
    })

  return i18n
}
