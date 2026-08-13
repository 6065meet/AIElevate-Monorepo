import { cn } from '@/service-design-system/lib/utils'
import './AnimatedMorphingGradients.css'
import { useEffect, useId, useRef } from 'react'
import { usePrefersReducedMotion } from '@/service-design-system/hooks/usePrefersReducedMotion'
import { useWindowIsFocused } from '@/service-design-system/hooks/useWindowIsFocused'

export interface AnimatedMorphingHighlightColor {
  red: number
  green: number
  blue: number
}
export interface AnimatedMorphingHighlight {
  color?: AnimatedMorphingHighlightColor
}
export interface AnimatedMorphingGradientsProps {
  children?: React.ReactNode
  applyTextStyles?: boolean
  width?: string
  height?: string
  fontSize?: string
  gradients?: AnimatedMorphingHighlight[]
  interactive?: AnimatedMorphingHighlight
  /**
   * Whether to pause the animation. When true, the gradients will stop morphing and moving.
   * The animation is also automatically paused when the user has prefers-reduced-motion set to "reduce" for accessibility.
   */
  isPaused?: boolean
}
export function AnimatedMorphingGradients({
  children,
  applyTextStyles = true,
  width = '100%',
  height = '100%',
  fontSize,
  gradients = [{}, {}, {}, {}, {}],
  interactive = {},
  isPaused = false,
  ...props
}: AnimatedMorphingGradientsProps) {
  const componentRef = useRef<HTMLDivElement>(null)
  const interBubbleRef = useRef<HTMLDivElement>(null)
  const gooId = useId()
  const prefersReducedMotion = usePrefersReducedMotion()
  const windowIsFocused = useWindowIsFocused()

  // Combine isPaused prop with prefers-reduced-motion preference or window focus state
  const shouldPause = isPaused || prefersReducedMotion || !windowIsFocused
  useEffect(() => {
    let curX = 0
    let curY = 0
    let tgX = 0
    let tgY = 0
    let animationFrameId: number

    function move() {
      if (!interBubbleRef.current || shouldPause) return
      curX += (tgX - curX) / 20
      curY += (tgY - curY) / 20
      interBubbleRef.current.style.transform = `translate(${Math.round(
        curX
      )}px, ${Math.round(curY)}px)`
      animationFrameId = requestAnimationFrame(move)
    }

    function handleMouseMove(event: MouseEvent) {
      if (shouldPause) return
      tgX = event.clientX
      tgY = event.clientY
      //make it relative to the container
      //get bounding box
      if (!componentRef.current) return
      const { left, top } = componentRef.current.getBoundingClientRect()
      tgX -= left
      tgY -= top
    }

    window.addEventListener('mousemove', handleMouseMove)
    if (!shouldPause) {
      move()
    }

    return () => {
      window.removeEventListener('mousemove', handleMouseMove)
      cancelAnimationFrame(animationFrameId)
    }
  }, [shouldPause])
  const childrenWrapperClassName = cn('amg-children', [
    applyTextStyles && 'amg-text'
  ])
  const gradientsWithIds = gradients.map((gradient, index) => ({
    ...gradient,
    id: index
  }))
  return (
    <div
      ref={componentRef}
      className={cn('amg', { 'amg-paused': shouldPause })}
      style={{ width, height }}
      {...props}
    >
      {children && (
        <div className={childrenWrapperClassName} style={{ fontSize }}>
          <div className="amg-children-content">{children}</div>
        </div>
      )}
      <div className="amg-bg" role="presentation" aria-hidden="true">
        <svg
          className="amg-svg"
          xmlns="http://www.w3.org/2000/svg"
          role="presentation"
          aria-hidden="true"
        >
          <defs>
            <filter id={gooId}>
              <feGaussianBlur
                in="SourceGraphic"
                stdDeviation="10"
                result="blur"
              />
              <feColorMatrix
                in="blur"
                mode="matrix"
                values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -8"
                result={gooId}
              />
              <feBlend in="SourceGraphic" in2={gooId} />
            </filter>
          </defs>
        </svg>
        <div
          className="amg-container"
          role="presentation"
          aria-hidden="true"
          style={{ filter: `url(#${gooId}) blur(40px)` }}
        >
          {gradientsWithIds.map(gradient => (
            <div
              key={gradient.id}
              className={cn('amg-g', [`amg-g${gradient.id % 5}`])}
              style={
                {
                  '--amg-color': gradient.color
                    ? `${gradient.color.red}, ${gradient.color.green}, ${gradient.color.blue}`
                    : `var(--amg-color${gradient.id % 5})`
                } as React.CSSProperties
              }
            />
          ))}
          {interactive && (
            <div
              className="amg-g amg-interactive"
              ref={interBubbleRef}
              style={
                {
                  '--amg-color': interactive.color
                    ? `${interactive.color.red}, ${interactive.color.green}, ${interactive.color.blue}`
                    : 'var(--amg-color-interactive)'
                } as React.CSSProperties
              }
            />
          )}
        </div>
      </div>
    </div>
  )
}
