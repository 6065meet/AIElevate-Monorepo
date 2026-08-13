import { ROUTES } from '@/src/routes/config/routeConstants'
import type { ValidRoutePath } from '@/src/types/router'

const ANON_PATHS: ValidRoutePath[] = [ROUTES.LOGIN, ROUTES.LOGIN_RETURN]
export function requiresAuth(pathname: string) {
  return !ANON_PATHS.map(path => String(path)).includes(pathname)
}
