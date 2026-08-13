import { cn } from '@/service-design-system/lib/utils'
import { PlatformMarkSelectors } from '@/service-design-system/selectors/components'

export interface PlatformMarkProps {
  className?: string
  ariaLabel: string
  dark?: boolean
  width?: any
  height?: any
  iconOnly?: boolean
}

const DEFAULTS = {
  ariaLabel: 'Ailevate'
}
export const PLATFORM_MARK_ICON_COLOR = '#D95326'
const markClassName = 'platform-mark'
export const PlatformMarkPath = () => (
  <path
    d="M49.7267 39.7111L32.2233 9.12162C30.3507 5.85122 25.6377 5.85122 23.7695 9.12162L6.2662 39.7111C4.407 42.9591 6.75452 47 10.4953 47H21.3996C23.8054 46.9239 25.7318 44.9482 25.7318 42.5245C25.7318 40.1008 23.7247 38.04 21.2518 38.04H17.5782L27.9718 19.8288L38.3654 38.04H34.6918C32.2188 38.04 30.2118 40.0471 30.2118 42.5245C30.2118 45.0019 32.1382 46.9239 34.5439 47H45.5065C49.2473 47 51.5903 42.9591 49.7356 39.7111H49.7267Z"
    fill={PLATFORM_MARK_ICON_COLOR}
  />
)

export const PlatformMark = ({
  className,
  ariaLabel = DEFAULTS.ariaLabel,
  width,
  height
}: PlatformMarkProps) => {
  const logoProps = {
    ...(width !== undefined && { width }),
    ...(height !== undefined && { height })
  }
  // if either width or height is set, but not both, set the undefined one to 100%, which for svg is the same as auto
  if (width !== undefined && height === undefined) {
    logoProps.height = '100%'
  } else if (height !== undefined && width === undefined) {
    logoProps.width = '100%'
  }

  const logo = (
    <svg
      data-testid={PlatformMarkSelectors.svg}
      aria-label={ariaLabel}
      width="56"
      height="56"
      viewBox="0 0 56 56"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      {...logoProps}
    >
      <PlatformMarkPath />
    </svg>
  )

  return (
    <span
      data-testid={PlatformMarkSelectors.container}
      className={cn(markClassName, className)}
    >
      {logo}
    </span>
  )
}
PlatformMark.defaultProps = DEFAULTS
