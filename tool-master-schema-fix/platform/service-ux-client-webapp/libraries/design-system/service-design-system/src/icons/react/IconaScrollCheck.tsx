import type { RefObject, SVGProps } from 'react'

const SvgComponent = (
  props: SVGProps<SVGSVGElement> & { ref?: RefObject<SVGSVGElement> }
) => (
  <svg
    viewBox="0 0 20 20"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    {...props}
  >
    <path
      d="M5.75 15.75C6.19203 15.75 6.61595 15.5744 6.92851 15.2618C7.24107 14.9493 7.41667 14.5254 7.41667 14.0833V12.4167L17.4167 12.4167V14.0833C17.4167 14.5254 17.2411 14.9493 16.9285 15.2618C16.616 15.5744 16.192 15.75 15.75 15.75H5.75ZM5.75 15.75C5.30797 15.75 4.88405 15.5744 4.57149 15.2618C4.25893 14.9493 4.08333 14.5254 4.08333 14.0833V2.41667C4.08333 1.97464 3.90774 1.55072 3.59518 1.23816C3.28262 0.925595 2.85869 0.75 2.41667 0.75M2.41667 0.75C1.97464 0.75 1.55072 0.925595 1.23816 1.23816C0.925595 1.55072 0.75 1.97464 0.75 2.41667V4.91667H3.25M2.41667 0.75H9.47611H11.7194M14.9167 12.4167V7.96341"
      stroke="currentColor"
      strokeWidth={1.25}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M10.1504 4.7794L12.2837 6.37939L14.9504 2.37939"
      stroke="currentColor"
      strokeWidth={1.25}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)
export default SvgComponent
