/* eslint-disable */
// @ts-nocheck

import type { SVGProps } from 'react'
import * as React from 'react'

const SvgComponent = (props: SVGProps<SVGSVGElement>) => (
  <svg
    viewBox="0 0 20 20"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    {...props}
  >
    <g>
      <g>
        <path
          d="M6.66675 17.5C7.10878 17.5 7.5327 17.3244 7.84526 17.0118C8.15782 16.6993 8.33341 16.2754 8.33341 15.8333V14.1667L18.3334 14.1667V15.8333C18.3334 16.2754 18.1578 16.6993 17.8453 17.0118C17.5327 17.3244 17.1088 17.5 16.6667 17.5H6.66675ZM6.66675 17.5C6.22472 17.5 5.8008 17.3244 5.48824 17.0118C5.17568 16.6993 5.00008 16.2754 5.00008 15.8333V4.16667C5.00008 3.72464 4.82449 3.30072 4.51193 2.98816C4.19937 2.67559 3.77544 2.5 3.33341 2.5M3.33341 2.5C2.89139 2.5 2.46746 2.67559 2.1549 2.98816C1.84234 3.30072 1.66675 3.72464 1.66675 4.16667V6.66667H4.16675M3.33341 2.5H10.3929H12.6362M15.8334 14.1667V9.71341"
          stroke="#252525"
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M11.0669 6.5294L13.2002 8.12939L15.8669 4.12939"
          stroke="#252525"
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    </g>
  </svg>
)
export default SvgComponent
