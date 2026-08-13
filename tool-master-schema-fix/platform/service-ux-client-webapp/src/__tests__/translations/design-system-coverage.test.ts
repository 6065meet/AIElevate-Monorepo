import { describe, expect, test } from 'vitest'
import { designSystemTranslationKeys } from '@/src/components/providers/designSystemTranslations'
import { createTestEnvironment } from '@/src/environment/createTestEnvironment'

describe('Design System Translation Coverage', () => {
  const testEnv = createTestEnvironment()
  const { i18next: i18n } = testEnv.i18n

  test.each(designSystemTranslationKeys)('%s should exist', key => {
    const exists = i18n.exists(key)

    expect(
      exists,
      `Missing design-system translation key: "${key}" in public/locales/en/translation.json`
    ).toBe(true)
  })

  test.each(
    designSystemTranslationKeys
  )('%s should resolve to non-empty value', key => {
    if (!i18n.exists(key)) {
      return
    }

    const value = i18n.t(key)

    expect(value, `Translation key "${key}" exists but is empty`).not.toBe('')

    expect(
      value,
      `Translation key "${key}" should not resolve to the key itself`
    ).not.toBe(key)
  })
})
