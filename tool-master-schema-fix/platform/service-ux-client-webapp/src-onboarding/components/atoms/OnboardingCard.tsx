import { Card, type CardProps } from '@/service-design-system'

/**
 * Props for shared onboarding card wrapper.
 */
interface OnboardingCardProps extends CardProps {
  maxWidth?: number | string
}

/**
 * Shared onboarding card with flat surface style.
 */
export function OnboardingCard(props: OnboardingCardProps): React.ReactElement {
  const { className, style, maxWidth, children, ...restProps } = props
  const resolvedMaxWidth = style?.maxWidth ?? maxWidth ?? '800px'
  const mergedStyle = {
    ...style,
    maxWidth: resolvedMaxWidth
  }
  const mergedClassName = [
    'w-full rounded-xl border border-[#D8D8D8] bg-white shadow-none',
    className
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <Card className={mergedClassName} style={mergedStyle} {...restProps}>
      {children}
    </Card>
  )
}
