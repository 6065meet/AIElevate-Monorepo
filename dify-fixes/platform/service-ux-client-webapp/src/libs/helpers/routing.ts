import { hyphenatedToCamelCase } from './strings'

export const routeIdToI18nKey = (
  routeId?: string,
  routesPrefix = 'routes.'
) => {
  // given a routeId like '/dashboard/tools/overview', returns a key for the translation file like 'routes.dashboard.tools.overview'
  // this allows calling code to readily construct other keys like 'routes.dashboard.tools.overview.title' or 'routes.dashboard.tools.overview.breadcrumb'
  if (!routeId) return 'unknown'
  if (routeId === '/') return `${routesPrefix}root`
  const routeIdNoSlashPrefix = routeId.startsWith('/')
    ? routeId.slice(1)
    : routeId
  const routeIdNoSlashSuffix = routeIdNoSlashPrefix.endsWith('/')
    ? routeIdNoSlashPrefix.slice(0, -1)
    : routeIdNoSlashPrefix
  const routeIdNoDollarSigns = routeIdNoSlashSuffix.replace(/\$/g, '')
  const result = hyphenatedToCamelCase(routeIdNoDollarSigns.replace(/\//g, '.'))
  return `${routesPrefix}${result}`
}
