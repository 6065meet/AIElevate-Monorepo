interface CustomBarShapeProps {
  fill?: string
  x?: number
  y?: number
  width?: number
  height?: number
  stroke?: string
  strokeWidth?: number
}

// Custom bar shape component that removes the bottom border
export const CustomBarShape = (props: CustomBarShapeProps) => {
  const { fill, x, y, width, height, stroke, strokeWidth } = props

  if (!width || !height || height <= 0 || x === undefined || y === undefined) {
    return null
  }

  // Create a path that draws the bar without the bottom border
  // Stop left and right lines half a pixel early to prevent overlapping
  const path = `
    M${x},${y + height - 0.5}
    L${x},${y}
    L${x + width},${y}
    L${x + width},${y + height - 0.5}
  `

  return (
    <path
      d={path}
      fill={fill}
      stroke={stroke}
      strokeWidth={strokeWidth}
      strokeLinejoin="miter"
    />
  )
}
