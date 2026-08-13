import { useMatches } from '@tanstack/react-router'
import { useDarkMode } from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { routeIdToI18nKey } from '@/src/libs/helpers/routing'
import type { TranslationTokens } from '@/src/libs/i18n/types'
import ThemeHeadTemplate from './ThemeHeadTemplate'

export default function ThemeHead({
  forceRouteId,
  forceTokens
}: {
  forceRouteId?: string
  forceTokens?: TranslationTokens
}) {
  const { t, tUnsafe, i18n } = useTypedI18n()
  const routeMatches = useMatches()
  const dark = useDarkMode()
  let routeId = forceRouteId
  let tokens = forceTokens
  if (routeId === undefined) {
    const match =
      routeMatches.length > 0 ? routeMatches[routeMatches.length - 1] : null
    routeId = match?.routeId
    if (tokens === undefined) tokens = match?.params
  }
  if (!tokens) tokens = {}
  const i18keyPrefix = routeIdToI18nKey(routeId)

  const titleOverride = `${i18keyPrefix}.documentTitle`
  const title = `${i18keyPrefix}.title`
  const pageTitle = i18n.exists(titleOverride)
    ? tUnsafe(titleOverride, tokens)
    : tUnsafe(title, tokens)

  const buildVersion = import.meta.env.VITE_BUILD_VERSION || '0'
  const lightOrDark = dark ? 'dark' : 'light'
  const documentTitle = t('document.title', { pageTitle })
  return (
    <ThemeHeadTemplate
      documentTitle={documentTitle}
      lightOrDark={lightOrDark}
      buildVersion={buildVersion}
    />
  )
}
