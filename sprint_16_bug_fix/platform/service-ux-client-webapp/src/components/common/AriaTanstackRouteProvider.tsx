import { type NavigateOptions, useRouter } from '@tanstack/react-router'
import { RouterProvider } from 'react-aria-components'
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
const isEmail = (url: string) => {
  const pattern = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/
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
export function AriaTanstackRouteProvider({ children }: any) {
  const router = useRouter()

  return (
    <RouterProvider
      navigate={(to, options) => {
        router.navigate({
          ...options,
          to: to as ValidRoutePath
        })
      }}
      useHref={to => {
        if (hasProtocol(to) || isMailto(to) || isTel(to)) return to
        if (isEmail(to)) return `mailto:${to}`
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
