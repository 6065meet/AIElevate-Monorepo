import { cva } from 'class-variance-authority'
import type {
  ButtonHTMLAttributes,
  FormHTMLAttributes,
  PropsWithChildren
} from 'react'
import { CardContent } from '@/service-design-system'
import { ContainerFlex } from '@/src-onboarding/components/atoms/ContainerFlex'

const onboardingCardBodyVariants = cva('p-6 md:p-8 flex flex-col', {
  variants: {
    gap: {
      md: 'gap-4',
      lg: 'gap-6'
    },
    centered: {
      true: 'text-center',
      false: ''
    }
  },
  defaultVariants: {
    gap: 'md',
    centered: false
  }
})

const onboardingFactCardVariants = cva(
  'rounded-lg border border-slate-200 bg-white px-4 py-3',
  {
    variants: {
      span: {
        single: '',
        full: 'md:col-span-2'
      }
    },
    defaultVariants: {
      span: 'single'
    }
  }
)

/**
 * Standard padded card body used across onboarding pages.
 */
export function OnboardingCardBody(props: {
  children: React.ReactNode
  gap?: 'md' | 'lg'
  centered?: boolean
}): React.ReactElement {
  return (
    <CardContent
      className={onboardingCardBodyVariants({
        gap: props.gap,
        centered: props.centered
      })}
    >
      {props.children}
    </CardContent>
  )
}

/**
 * Vertical text stack with the standard onboarding spacing.
 */
export function OnboardingTextStack(
  props: PropsWithChildren
): React.ReactElement {
  return (
    <ContainerFlex direction="col" gap="sm">
      {props.children}
    </ContainerFlex>
  )
}

/**
 * Responsive two-column field grid for onboarding forms.
 */
export function OnboardingFieldsGrid(
  props: PropsWithChildren
): React.ReactElement {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      {props.children}
    </div>
  )
}

/**
 * Small icon-only button for inline field actions.
 */
export function OnboardingIconButton(
  props: ButtonHTMLAttributes<HTMLButtonElement>
): React.ReactElement {
  return (
    <button
      type="button"
      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-control-bg hover:text-control-text"
      {...props}
    />
  )
}

/**
 * Wrapping actions row used by onboarding forms and status screens.
 */
export function OnboardingActionRow(props: {
  children: React.ReactNode
  paddingTop?: 'none' | 'sm' | 'md'
}): React.ReactElement {
  const paddingTopClassName =
    props.paddingTop === 'md'
      ? 'pt-2'
      : props.paddingTop === 'sm'
        ? 'pt-1'
        : undefined

  return (
    <ContainerFlex wrap="wrap" gap="sm" className={paddingTopClassName}>
      {props.children}
    </ContainerFlex>
  )
}

/**
 * Standard form stack used by onboarding form sections.
 */
export function OnboardingFormStack(
  props: FormHTMLAttributes<HTMLFormElement>
): React.ReactElement {
  const { className, ...restProps } = props
  const mergedClassName = ['flex flex-col gap-4', className]
    .filter(Boolean)
    .join(' ')

  return <form className={mergedClassName} {...restProps} />
}

/**
 * Highlighted status panel used on initialization screens.
 */
export function OnboardingStatusPanel(
  props: PropsWithChildren
): React.ReactElement {
  return (
    <ContainerFlex
      direction="col"
      align="center"
      gap="md"
      className="rounded-xl border border-slate-200 bg-slate-50 px-6 py-8 text-center"
    >
      {props.children}
    </ContainerFlex>
  )
}

/**
 * Grid layout for onboarding status facts.
 */
export function OnboardingFactsGrid(
  props: PropsWithChildren
): React.ReactElement {
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
      {props.children}
    </div>
  )
}

/**
 * Boxed fact item used inside onboarding status grids.
 */
export function OnboardingFactCard(props: {
  children: React.ReactNode
  span?: 'single' | 'full'
}): React.ReactElement {
  return (
    <div className={onboardingFactCardVariants({ span: props.span })}>
      {props.children}
    </div>
  )
}
