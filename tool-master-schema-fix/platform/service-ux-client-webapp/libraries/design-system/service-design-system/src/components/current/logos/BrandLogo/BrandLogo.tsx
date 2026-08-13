import { useDarkMode } from '@/service-design-system/hooks/useDarkMode'
import LogoSVG from '@/service-design-system/img/logo.svg?react'
import LogoDarkSVG from '@/service-design-system/img/logo-dark.svg?react'
import { cn } from '@/service-design-system/lib/utils'
import { BrandLogoSelectors } from '@/service-design-system/selectors/components'

export interface BrandLogoProps {
  dark?: boolean
  className?: string
  width?: any
  height?: any
  ariaLabel?: string
}
const logoClassName = 'brand-logo'

export function BrandLogo({
  dark,
  className,
  width,
  height,
  ariaLabel = 'Ailevate Revenue Recovery'
}: BrandLogoProps) {
  const isDarkModeEnabled = useDarkMode()
  const mustBeDark = dark === undefined ? isDarkModeEnabled : dark
  const logoProps = {
    ...(width !== undefined && { width }),
    ...(height !== undefined && { height }),
    ...(ariaLabel !== undefined && { 'aria-label': ariaLabel })
  }
  //if either width or height is set, but not both, set the undefined one to 100%, which for svg is the same as auto
  if (width !== undefined && height === undefined) {
    logoProps.height = '100%'
  } else if (height !== undefined && width === undefined) {
    logoProps.width = '100%'
  }
  return (
    <span
      data-testid={BrandLogoSelectors.container}
      className={cn(
        logoClassName,
        className,
        `${logoClassName}--${mustBeDark ? 'dark' : 'light'}`
      )}
    >
      {mustBeDark ? (
        <LogoDarkSVG data-testid={BrandLogoSelectors.svg} {...logoProps} />
      ) : (
        <LogoSVG data-testid={BrandLogoSelectors.svg} {...logoProps} />
      )}
    </span>
  )
}
