import { type NavigateOptions, useRouter } from '@tanstack/react-router'
import { RouterProvider } from 'react-aria-components'
import { isValidEmail } from '@/src/libs/helpers/validateEmail'
import type { ValidRoutePath } from '@/src/types/router'

declare module 'react-aria-components' {
  interface RouterConfig {
    href: ValidRoutePath | ({} & string)
    routerOptions: Omit<NavigateOptions, 'to' | 'from'>
  }
}
const hasProtocol = (url: string) => {
  const pattern = /^(https?:\/\/|mailto:|tel:|sms:|ftp:\/\/)/i
  return pattern.test(url)
}
const isMailto = (url: string) => {
  const pattern = /^mailto:/i
  return pattern.test(url)
}
const isTel = (url: string) => {
  const pattern = /^tel:/i
  return pattern.test(url)
}
const isPhoneNumber = (url: string) => {
  const pattern = /^\+?[1-9]\d{1,14}$/
  return pattern.test(url)
}
export function AriaTanstackRouteProvider({
  children
}: {
  children: React.ReactNode
}) {
  const router = useRouter()

  return (
    <RouterProvider
      navigate={(to, options) => {
        router.navigate({
          ...options,
          // Safe: react-aria hands back the href we declared in RouterConfig
          // (ValidRoutePath | arbitrary string for external links), but
          // TanStack's navigate() only accepts registered route paths.
          // External hrefs never reach navigate() (react-aria performs a full
          // page load for them), so the assertion cannot be avoided without
          // losing the typed RouterConfig integration.
          to: to as ValidRoutePath
        })
      }}
      useHref={to => {
        if (hasProtocol(to) || isMailto(to) || isTel(to)) return to
        if (isValidEmail(to)) return `mailto:${to}`
        if (isPhoneNumber(to)) return `tel:${to}`

        const href = router.buildLocation({ to }).href
        if (href) return href
        return to
      }}
    >
      {children}
    </RouterProvider>
  )
}
