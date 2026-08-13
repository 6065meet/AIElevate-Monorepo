import { CardContent } from '@/service-design-system'
import { ContainerFlex } from '@/src-onboarding/components/atoms/ContainerFlex'

/**
 * Slot-based props for onboarding card content layout.
 */
interface OnboardingCardContentProps {
  title: React.ReactNode
  children: React.ReactNode
  footer?: React.ReactNode
}

/**
 * Shared card-content layout with explicit title/content/footer spacing.
 */
export function OnboardingCardContent(
  props: OnboardingCardContentProps
): React.ReactElement {
  return (
    <CardContent className="!p-0">
      <ContainerFlex direction="col" width="full">
        <ContainerFlex
          direction="col"
          width="full"
          gap="lg"
          className="px-6 py-6 md:px-8 md:py-8"
        >
          {props.title}
          {props.children}
        </ContainerFlex>

        {props.footer && (
          <ContainerFlex
            width="full"
            className="border-t border-slate-200 px-6 py-4 md:px-8"
          >
            {props.footer}
          </ContainerFlex>
        )}
      </ContainerFlex>
    </CardContent>
  )
}
