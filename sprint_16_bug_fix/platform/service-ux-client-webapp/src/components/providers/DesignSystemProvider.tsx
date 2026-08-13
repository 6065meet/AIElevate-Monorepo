import {
  type DesignSystemTranslations,
  DesignSystemTranslationsProvider,
  DialogProvider
} from '@ailevate/design-system'
import type { ReactNode } from 'react'
import { I18nProvider } from 'react-aria-components'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

interface DesignSystemTranslationsProviderProps {
  children: ReactNode
}

/**
 * Provider component for design system translations.
 * This component wraps the DesignSystemTranslationsProvider from @ailevate/design-system
 * and provides translations for design system components.
 */
const DSTranslationsProvider = ({
  children
}: DesignSystemTranslationsProviderProps) => {
  const { t } = useTypedI18n()

  const translations: DesignSystemTranslations = {
    dialog: {
      confirmLabel: t('components.dialog.confirmLabel'),
      cancelLabel: t('components.dialog.cancelLabel'),
      alertOkLabel: t('components.dialog.alertOkLabel'),
      closeButtonAriaLabel: t('components.dialog.closeButtonAriaLabel')
    },
    basicPicker: {
      selectAllLabel: t('components.basicPicker.selectAllLabel'),
      clearAllLabel: t('components.basicPicker.clearAllLabel'),
      searchPlaceholder: t('components.basicPicker.searchPlaceholder'),
      noResultsLabel: t('components.basicPicker.noResultsLabel'),
      selectedCountLabel: t('components.basicPicker.selectedCountLabel'),
      totalCountLabel: t('components.basicPicker.totalCountLabel'),
      clearButtonAriaLabel: t('components.basicPicker.clearButtonAriaLabel')
    },
    textField: {
      clearButtonAriaLabel: t('components.textField.clearButtonAriaLabel'),
      searchPlaceholder: t('components.textField.searchPlaceholder'),
      emailPlaceholder: t('components.textField.emailPlaceholder'),
      telPlaceholder: t('components.textField.telPlaceholder'),
      urlPlaceholder: t('components.textField.urlPlaceholder'),
      passwordPlaceholder: t('components.textField.passwordPlaceholder')
    }
  }

  return (
    <DesignSystemTranslationsProvider defaultTranslations={translations}>
      {children}
    </DesignSystemTranslationsProvider>
  )
}
export const DesignSystemProvider = ({
  children
}: DesignSystemTranslationsProviderProps) => {
  const { i18n } = useTypedI18n()
  // get the i18n language from the i18n instance
  const locale = i18n.language
  return (
    <I18nProvider locale={locale}>
      <DSTranslationsProvider>
        <DialogProvider>{children}</DialogProvider>
      </DSTranslationsProvider>
    </I18nProvider>
  )
}
