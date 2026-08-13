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
      <mask
        style={{
          maskType: 'alpha'
        }}
        maskUnits="userSpaceOnUse"
        x={0}
        y={0}
        width={20}
        height={20}
      >
        <rect width={20} height={20} fill="#D9D9D9" />
      </mask>
      <g mask="url(#mask0_3275_17369)">
        <path
          d="M3.33341 18.3333C2.87508 18.3333 2.48272 18.1701 2.15633 17.8437C1.82994 17.5173 1.66675 17.125 1.66675 16.6666V6.66663C1.66675 6.20829 1.82994 5.81593 2.15633 5.48954C2.48272 5.16315 2.87508 4.99996 3.33341 4.99996H6.66675V3.33329C6.66675 2.87496 6.82994 2.4826 7.15633 2.15621C7.48272 1.82982 7.87508 1.66663 8.33341 1.66663H11.6667C12.1251 1.66663 12.5174 1.82982 12.8438 2.15621C13.1702 2.4826 13.3334 2.87496 13.3334 3.33329V4.99996H16.6667C17.1251 4.99996 17.5174 5.16315 17.8438 5.48954C18.1702 5.81593 18.3334 6.20829 18.3334 6.66663V16.6666C18.3334 17.125 18.1702 17.5173 17.8438 17.8437C17.5174 18.1701 17.1251 18.3333 16.6667 18.3333H3.33341ZM3.33341 16.6666H16.6667V6.66663H3.33341V16.6666ZM8.33341 4.99996H11.6667V3.33329H8.33341V4.99996ZM9.16675 12.5V15H10.8334V12.5H13.3334V10.8333H10.8334V8.33329H9.16675V10.8333H6.66675V12.5H9.16675Z"
          fill="currentColor"
        />
      </g>
    </g>
  </svg>
)
export default SvgComponent
