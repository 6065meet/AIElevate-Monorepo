import { useDarkMode } from '@/service-design-system/hooks/useDarkMode'
import { PLATFORM_MARK_ICON_COLOR } from '@/service-design-system/index'
import { cn } from '@/service-design-system/lib/utils'
import { PlatformLogoSelectors } from '@/service-design-system/selectors/components'

export interface PlatformLogoProps {
  className?: string
  ariaLabel: string
  dark?: boolean
  width?: any
  height?: any
}

const TEXT_COLOR_LIGHT = '#142D52'
const TEXT_COLOR_DARK = '#FFFFFF'

const logoClassName = 'platform-logo'
const DEFAULTS = {
  ariaLabel: 'Ailevate'
}

export const PlatformLogo = ({
  className,
  ariaLabel = DEFAULTS.ariaLabel,
  dark,
  width,
  height
}: PlatformLogoProps) => {
  const isDarkModeEnabled = useDarkMode()
  const mustBeDark = dark === undefined ? isDarkModeEnabled : dark
  const logoProps = {
    ...(width !== undefined && { width }),
    ...(height !== undefined && { height }),
    ...(ariaLabel !== undefined && { 'aria-label': ariaLabel })
  }
  // if either width or height is set, but not both, set the undefined one to 100%, which for svg is the same as auto
  if (width !== undefined && height === undefined) {
    logoProps.height = '100%'
  } else if (height !== undefined && width === undefined) {
    logoProps.width = '100%'
  }
  const textColor = mustBeDark ? TEXT_COLOR_DARK : TEXT_COLOR_LIGHT

  return (
    <span
      data-testid={PlatformLogoSelectors.container}
      className={cn(
        logoClassName,
        className,
        `${logoClassName}--${mustBeDark ? 'dark' : 'light'}`
      )}
    >
      <svg
        data-testid={PlatformLogoSelectors.svg}
        width="306"
        height="80"
        viewBox="0 0 306 80"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        {...logoProps}
      >
        <g clipPath="url(#platform-logo-clip)">
          <path
            // Stable hook for consumers that show/hide the wordmark while
            // keeping the mark in place (e.g. a collapsing sidebar)
            className="platform-logo-text"
            d="M86.7052 62.5175H76.5133L92.4338 17.8911H101.963L117.823 62.5175H107.451L104.315 53.1097H89.9016L86.7052 62.5175ZM95.9322 35.3798L92.7358 44.9081H101.54L98.3443 35.3798C97.8619 33.8722 97.3191 32.1233 97.1379 31.0378C96.9568 32.063 96.4744 33.7516 95.9322 35.3798ZM126.454 27.6607C123.499 27.6607 121.147 25.3087 121.147 22.3538C121.147 19.3988 123.499 17.1072 126.454 17.1072C129.349 17.1072 131.701 19.3988 131.701 22.3538C131.701 25.3087 129.349 27.6607 126.454 27.6607ZM121.871 62.5175V32.3645H131.158V62.5175H121.871ZM147.412 62.5175H138.126V17.0469H147.412V62.5175ZM168.371 63.3014C159.264 63.3014 152.751 56.6678 152.751 47.3807C152.751 37.973 159.083 31.3996 168.189 31.3996C177.657 31.3996 183.568 37.6112 183.568 47.441V49.7929L161.676 49.9136C162.219 53.8938 164.451 55.7632 168.551 55.7632C172.05 55.7632 174.522 54.4968 175.185 52.3258H183.688C182.603 59.0198 176.632 63.3014 168.371 63.3014ZM168.25 38.9379C164.571 38.9379 162.521 40.5662 161.797 44.1845H174.341C174.341 40.9883 171.989 38.9379 168.25 38.9379ZM196.099 62.5175L184.34 32.3645H194.351L198.029 42.9181C199.537 47.3204 200.743 51.1197 200.984 52.5067C201.346 50.7578 202.673 46.838 204.18 42.9181L208.221 32.3645H217.87L205.266 62.5175H196.099ZM229.269 63.3014C222.876 63.3014 218.896 59.5625 218.896 53.6525C218.896 48.1044 222.816 44.6669 230.052 44.1242L238.496 43.4608V42.9784C238.496 40.0234 236.686 38.4554 233.37 38.4554C229.45 38.4554 227.339 39.9631 227.339 42.6769H219.62C219.62 35.8623 225.228 31.3996 233.852 31.3996C242.596 31.3996 247.542 36.2844 247.542 44.9081V62.5175H239.34L238.737 58.5373C237.772 61.3114 233.792 63.3014 229.269 63.3014ZM232.525 56.4266C236.083 56.4266 238.555 54.6777 238.555 51.2403V49.612L233.852 50.0341C229.811 50.396 228.364 51.3006 228.364 53.2304C228.364 55.4014 229.691 56.4266 232.525 56.4266ZM266.09 62.5175H256.802V40.0837H251.074V32.3645H256.802V23.0171H266.09V32.3645H271.818V40.0837H266.09V62.5175ZM289.689 63.3014C280.583 63.3014 274.07 56.6678 274.07 47.3807C274.07 37.973 280.402 31.3996 289.508 31.3996C298.976 31.3996 304.886 37.6112 304.886 47.441V49.7929L282.995 49.9136C283.537 53.8938 285.769 55.7632 289.87 55.7632C293.368 55.7632 295.84 54.4968 296.504 52.3258H305.007C303.921 59.0198 297.951 63.3014 289.689 63.3014ZM289.568 38.9379C285.89 38.9379 283.839 40.5662 283.115 44.1845H295.659C295.659 40.9883 293.307 38.9379 289.568 38.9379Z"
            fill={textColor}
          />
          <path
            d="M64.4562 58.3156L38.8798 13.6176C36.1435 8.83881 29.2568 8.83881 26.527 13.6176L0.950668 58.3156C-1.76604 63.0617 1.66421 68.9664 7.13035 68.9664H23.064C26.5794 68.8552 29.3943 65.9682 29.3943 62.4267C29.3943 58.8852 26.4615 55.8739 22.848 55.8739H17.48L32.6674 29.2632L47.8548 55.8739H42.4868C38.8733 55.8739 35.9405 58.8066 35.9405 62.4267C35.9405 66.0468 38.7555 68.8552 42.2708 68.9664H58.2896C63.7557 68.9664 67.1793 63.0617 64.4693 58.3156H64.4562Z"
            fill={PLATFORM_MARK_ICON_COLOR}
          />
        </g>
        <defs>
          <clipPath id="platform-logo-clip">
            <rect width="305.28" height="80" fill="white" />
          </clipPath>
        </defs>
      </svg>
    </span>
  )
}

PlatformLogo.defaultProps = DEFAULTS
