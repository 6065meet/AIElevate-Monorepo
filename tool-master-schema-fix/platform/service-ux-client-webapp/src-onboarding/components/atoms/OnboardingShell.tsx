import { cva } from 'class-variance-authority'
import type { PropsWithChildren } from 'react'
import { Paragraph } from '@/service-design-system'
import { ContainerFlex } from '@/src-onboarding/components/atoms/ContainerFlex'

const onboardingSidebarItemVariants = cva(
  'w-full rounded-xl px-3 py-3 text-[#252525]',
  {
    variants: {
      active: {
        true: 'bg-[#FDE7D3]',
        false: ''
      },
      disabled: {
        true: 'opacity-50 cursor-not-allowed',
        false: ''
      }
    },
    defaultVariants: {
      active: false,
      disabled: false
    }
  }
)

/**
 * Full-page shell used by onboarding layout pages.
 */
export function OnboardingShell(props: PropsWithChildren): React.ReactElement {
  return (
    <main className="h-screen bg-slate-100 text-black">{props.children}</main>
  )
}

/**
 * Main two-column onboarding shell frame.
 */
export function OnboardingShellFrame(
  props: PropsWithChildren
): React.ReactElement {
  return (
    <ContainerFlex width="full" height="full" className="min-h-0">
      {props.children}
    </ContainerFlex>
  )
}

/**
 * Left onboarding navigation rail.
 */
export function OnboardingSidebar(
  props: PropsWithChildren
): React.ReactElement {
  return (
    <ContainerFlex
      direction="col"
      shrink={0}
      className="w-80 border-r border-slate-200 bg-white px-3 py-4"
      gap="md"
    >
      {props.children}
    </ContainerFlex>
  )
}

/**
 * Logo slot for the onboarding sidebar.
 */
export function OnboardingSidebarLogo(
  props: PropsWithChildren
): React.ReactElement {
  return (
    <ContainerFlex className="px-2 pt-1" align="center">
      {props.children}
    </ContainerFlex>
  )
}

/**
 * Vertical stack for onboarding navigation items.
 */
export function OnboardingSidebarNav(
  props: PropsWithChildren
): React.ReactElement {
  return (
    <ContainerFlex direction="col" className="py-2">
      {props.children}
    </ContainerFlex>
  )
}

interface OnboardingSidebarItemProps {
  icon: React.ReactNode
  label: React.ReactNode
  isActive?: boolean
  isDisabled?: boolean
  onClick?: () => void
}

/**
 * Sidebar navigation item. Renders as a button when clickable, otherwise a
 * static div — avoids invalid <button> wrapping <div> nesting.
 */
export function OnboardingSidebarItem(
  props: OnboardingSidebarItemProps
): React.ReactElement {
  const className = onboardingSidebarItemVariants({
    active: props.isActive,
    disabled: props.isDisabled
  })

  const children = (
    <>
      <span aria-hidden>{props.icon}</span>
      <Paragraph variant="body" weight="medium">
        {props.label}
      </Paragraph>
    </>
  )

  if (props.onClick && !props.isDisabled) {
    return (
      <button type="button" onClick={props.onClick} className={className}>
        <ContainerFlex align="center" gap="md">
          {children}
        </ContainerFlex>
      </button>
    )
  }

  return (
    <ContainerFlex align="center" gap="md" className={className}>
      {children}
    </ContainerFlex>
  )
}

/**
 * Right-side onboarding work area.
 */
export function OnboardingWorkspace(
  props: PropsWithChildren
): React.ReactElement {
  return (
    <ContainerFlex
      direction="col"
      grow={1}
      width="full"
      className="min-w-0 bg-[#F5F5F5]"
    >
      {props.children}
    </ContainerFlex>
  )
}

/**
 * Header row for onboarding pages.
 */
export function OnboardingWorkspaceHeader(
  props: PropsWithChildren
): React.ReactElement {
  return (
    <ContainerFlex
      justify="between"
      align="center"
      className="border-b border-slate-200 bg-white px-6 py-4 md:px-8"
    >
      {props.children}
    </ContainerFlex>
  )
}

/**
 * Scrollable content area below the onboarding header.
 */
export function OnboardingWorkspaceContent(
  props: PropsWithChildren
): React.ReactElement {
  return (
    <ContainerFlex
      direction="col"
      grow={1}
      className="min-h-0 overflow-y-auto px-6 py-6 md:px-8"
    >
      {props.children}
    </ContainerFlex>
  )
}
