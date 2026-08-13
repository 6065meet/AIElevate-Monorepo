import type { RefObject, SVGProps } from 'react'

interface IconaProps extends Omit<SVGProps<SVGSVGElement>, 'width' | 'height'> {
  size?: number | string
  ref?: RefObject<SVGSVGElement>
}

const SvgComponent = ({ size = 24, ...props }: IconaProps) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 20 20"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    {...props}
  >
    <g>
      <path
        d="M7.49992 9.99997H12.4999M9.99992 7.49997V12.5M16.6666 10.8333C16.6666 15 13.7499 17.0833 10.2833 18.2916C10.1017 18.3532 9.90453 18.3502 9.72492 18.2833C6.24992 17.0833 3.33325 15 3.33325 10.8333V4.99997C3.33325 4.77895 3.42105 4.56699 3.57733 4.41071C3.73361 4.25443 3.94557 4.16663 4.16659 4.16663C5.83325 4.16663 7.91658 3.16663 9.36658 1.89997C9.54313 1.74913 9.76771 1.66626 9.99992 1.66626C10.2321 1.66626 10.4567 1.74913 10.6333 1.89997C12.0916 3.17497 14.1666 4.16663 15.8333 4.16663C16.0543 4.16663 16.2662 4.25443 16.4225 4.41071C16.5788 4.56699 16.6666 4.77895 16.6666 4.99997V10.8333Z"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
  </svg>
)
export default SvgComponent
