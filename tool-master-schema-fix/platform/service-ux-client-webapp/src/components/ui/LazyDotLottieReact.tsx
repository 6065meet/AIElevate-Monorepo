import type { DotLottieReact } from '@lottiefiles/dotlottie-react'
import { type ComponentProps, lazy, Suspense } from 'react'

const LazyLottie = lazy(() =>
  import('@lottiefiles/dotlottie-react').then(module => ({
    default: module.DotLottieReact
  }))
)

/**
 * Drop-in replacement for DotLottieReact that loads the lottie player on
 * demand. The player (~500KB) is only used by error/connection-lost pages, but
 * a static import there would pull it into the boot-critical bundle because
 * those pages are imported eagerly from createApp/__root.
 */
export function LazyDotLottieReact(
  props: ComponentProps<typeof DotLottieReact>
) {
  return (
    <Suspense fallback={null}>
      <LazyLottie {...props} />
    </Suspense>
  )
}
