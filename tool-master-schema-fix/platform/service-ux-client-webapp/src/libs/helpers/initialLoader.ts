const INITIAL_LOADER_ID = 'initial-loader'
const INITIAL_LOADER_DOTS_CLASS = 'initial-triple-dot'

function getDocumentOrNull(): Document | null {
  if (typeof document === 'undefined') {
    return null
  }

  return document
}

function createInitialLoader(loaderDocument: Document): HTMLElement {
  const loader = loaderDocument.createElement('div')
  loader.id = INITIAL_LOADER_ID

  const tripleDot = loaderDocument.createElement('div')
  tripleDot.className = INITIAL_LOADER_DOTS_CLASS
  tripleDot.setAttribute('role', 'status')
  tripleDot.setAttribute('aria-label', 'Loading…')
  tripleDot.setAttribute('aria-live', 'assertive')

  loader.appendChild(tripleDot)

  return loader
}

function getOrCreateInitialLoader(loaderDocument: Document): HTMLElement {
  const existingLoader = loaderDocument.getElementById(INITIAL_LOADER_ID)
  if (existingLoader) {
    return existingLoader
  }

  const loader = createInitialLoader(loaderDocument)
  const rootContainer = loaderDocument.getElementById('root')

  if (rootContainer) {
    rootContainer.appendChild(loader)
  } else {
    loaderDocument.body.appendChild(loader)
  }

  return loader
}

export function showInitialLoader(): void {
  const loaderDocument = getDocumentOrNull()
  if (!loaderDocument) {
    return
  }

  const loader = getOrCreateInitialLoader(loaderDocument)
  loader.removeAttribute('hidden')
  loader.removeAttribute('aria-hidden')
  loader.removeAttribute('inert')
}

export function hideInitialLoader(): void {
  const loaderDocument = getDocumentOrNull()
  if (!loaderDocument) {
    return
  }

  const loader = loaderDocument.getElementById(INITIAL_LOADER_ID)
  if (!loader) {
    return
  }

  loader.setAttribute('hidden', 'true')
  loader.setAttribute('aria-hidden', 'true')
  loader.setAttribute('inert', '')
}
