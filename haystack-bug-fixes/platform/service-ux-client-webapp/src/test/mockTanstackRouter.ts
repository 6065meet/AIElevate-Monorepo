import { ROUTES } from '../config/routeConstants'

export const navigate = vi.fn((route: object) => {
  console.log('mock navigate', route)
})
export const mockTanstackRouter = {
  Outlet: vi.fn(() => {
    return '__OUTLET__'
  }),
  Link: vi.fn(),
  useRouter: vi.fn(() => {
    return {
      navigate: navigate,
      buildLocation: vi.fn(() => {
        return {
          href: global.location.href,
          pathname: global.location.pathname,
          search: global.location.search,
          hash: global.location.hash
        }
      })
    }
  }),

  useRouterState: vi.fn(() => {
    return {
      location: global.location
    }
  }),
  useNavigate: vi.fn(() => {
    return navigate
  }),
  useLocation: vi.fn(() => {
    return global.location
  }),
  useBlocker: vi.fn(({ shouldBlockFn, withResolver }) => ({
    proceed: vi.fn(),
    reset: vi.fn(),
    status: shouldBlockFn() ? 'blocked' : 'unblocked',
    next: undefined
  })),
  useMatches: vi.fn(() => {
    const pathname = global.location.pathname || ROUTES.DASHBOARD
    const segments = pathname.split('/').filter(Boolean)
    const matches = segments.map((segment, index) => {
      const id = `/${segments.slice(0, index + 1).join('/')}`
      return {
        id: id,
        index,
        routeId: id,
        params: {},
        _strictParams: {},
        pathname: id,
        updatedAt: Date.now(),
        search: {},
        _strictSearch: {},
        status: 'success',
        isFetching: false,
        __routeContext: {},
        __beforeLoadContext: {},
        context: {},
        abortController: {},
        fetchCount: 1,
        cause: 'enter',
        loaderDeps: '',
        invalid: false,
        preload: false,
        staticData: {},
        loadPromise: {
          status: 'resolved'
        },
        fullPath: id,
        globalNotFound: false
      }
    })
    return matches
  })
}
vi.mock('@tanstack/react-router', async importOriginal => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>()
  return {
    ...actual,
    ...mockTanstackRouter
  }
})
