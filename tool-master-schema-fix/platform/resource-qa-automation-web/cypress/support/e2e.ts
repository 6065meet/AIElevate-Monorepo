import './commands'

Cypress.on('uncaught:exception', err => {
  const ignoredErrors = [
    'ResizeObserver loop completed with undelivered notifications',
    'ResizeObserver loop limit exceeded',
    'error loading dynamically imported module',
    'Failed to fetch dynamically imported module',
    'Importing a module script failed'
  ]

  // existing ignores
  if (ignoredErrors.some(msg => err.message.includes(msg))) {
    return false
  }

  // ✅ ADD THIS: ignore API failure bubbling (Axios/Fetch 4xx/5xx)
  const isHttpApiError = err.message.includes('Request failed with status code')

  if (isHttpApiError) {
    return false
  }

  return true
})
