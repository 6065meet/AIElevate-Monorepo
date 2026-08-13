import { describe, expect, test } from 'vitest'
import { ROUTES } from '@/src/config/routeConstants'
import { createTestEnvironment } from '@/src/environment/createTestEnvironment'
import { routeIdToI18nKey } from '@/src/libs/helpers/routing'

describe('Route Translation Coverage', () => {
  const testEnv = createTestEnvironment()
  const { i18next: i18n } = testEnv.i18n

  describe('all routes must have translation keys', () => {
    // Get all route entries
    const routeEntries = Object.entries(ROUTES)

    // Test each route individually for better error messages
    test.each(routeEntries)(
      'route %s (%s) should have a translation key',
      (routeKey, routePath) => {
        const i18nKey = routeIdToI18nKey(routePath)
        const titleKey = `${i18nKey}.title`

        // Check if the translation key exists
        const exists = i18n.exists(titleKey)

        // Provide helpful error message
        expect(
          exists,
          `Route ${routeKey} (${routePath}) is missing translation key: "${titleKey}"\n` +
            `Please add the following to public/locales/en/translation.json (inside the appropriate nested object),\n` +
            `and re-run the translations generator so src/translations/* stays in sync:\n` +
            `  "${titleKey}": "Your Page Title Here"`
        ).toBe(true)
      }
    )
  })

  describe('translation key format validation', () => {
    test('all route translation keys follow naming convention', () => {
      const routeEntries = Object.entries(ROUTES)
      const invalidKeys: string[] = []

      routeEntries.forEach(([routeKey, routePath]) => {
        const i18nKey = routeIdToI18nKey(routePath)

        // Check if key starts with 'routes.' (or is 'unknown')
        if (!i18nKey.startsWith('routes.') && i18nKey !== 'unknown') {
          invalidKeys.push(`${routeKey}: ${i18nKey}`)
        }
      })

      expect(
        invalidKeys,
        `The following routes have invalid translation key formats:\n${invalidKeys.join('\n')}`
      ).toHaveLength(0)
    })
  })

  describe('translation values are not empty', () => {
    test.each(Object.entries(ROUTES))(
      'route %s (%s) translation should not be empty',
      (routeKey, routePath) => {
        const i18nKey = routeIdToI18nKey(routePath)
        const titleKey = `${i18nKey}.title`

        if (i18n.exists(titleKey)) {
          const value = i18n.t(titleKey)

          expect(
            value,
            `Translation key "${titleKey}" exists but has an empty value`
          ).not.toBe('')

          expect(
            value,
            `Translation key "${titleKey}" should not return the key itself (missing translation)`
          ).not.toBe(titleKey)
        }
      }
    )
  })

  describe('translation keys do not have circular references', () => {
    test.each(Object.entries(ROUTES))(
      'route %s (%s) translation should not have circular $t references',
      (routeKey, routePath) => {
        const i18nKey = routeIdToI18nKey(routePath)
        const titleKey = `${i18nKey}.title`

        if (i18n.exists(titleKey)) {
          const value = i18n.t(titleKey) as string

          // Check if the translated value still contains $t() references
          // This could indicate a circular reference or unresolved interpolation
          const hasUnresolvedRefs = value.includes('$t(')

          expect(
            hasUnresolvedRefs,
            `Translation key "${titleKey}" has unresolved $t() references: "${value}"\n` +
              `This could indicate a circular reference or missing nested translation.`
          ).toBe(false)
        }
      }
    )
  })
})
