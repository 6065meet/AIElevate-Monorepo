const ANON_PATHS = ['/login', '/login/return']
export function requiresAuth(pathname: string) {
  return !ANON_PATHS.includes(pathname)
}
