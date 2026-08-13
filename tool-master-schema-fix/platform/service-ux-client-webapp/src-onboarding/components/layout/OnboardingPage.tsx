import { BrandLogo, Heading } from '@/service-design-system'
import {
  OnboardingShell,
  OnboardingShellFrame,
  OnboardingSidebar,
  OnboardingSidebarLogo,
  OnboardingWorkspace,
  OnboardingWorkspaceContent,
  OnboardingWorkspaceHeader
} from '@/src-onboarding/components/atoms/OnboardingShell'
import { OnboardingSidebarNavItems } from '@/src-onboarding/components/layout/OnboardingSidebarNavItems'
import { OnboardingUserMenu } from '@/src-onboarding/components/layout/OnboardingUserMenu'

/**
 * Shared onboarding page frame with left content area and right informational rail.
 */
export function OnboardingPage(props: {
  title: string
  children: React.ReactNode
}): React.ReactElement {
  return (
    <OnboardingShell>
      <OnboardingShellFrame>
        <OnboardingSidebar>
          <a
            aria-label="Back to Revenue Recovery homepage"
            href="/"
            title="Back to Revenue Recovery homepage"
          >
            <OnboardingSidebarLogo>
              <BrandLogo dark={false} />
            </OnboardingSidebarLogo>
          </a>

          <OnboardingSidebarNavItems />
        </OnboardingSidebar>

        <OnboardingWorkspace>
          <OnboardingWorkspaceHeader>
            <Heading level={2} variant="h5">
              {props.title}
            </Heading>
            <OnboardingUserMenu />
          </OnboardingWorkspaceHeader>

          <OnboardingWorkspaceContent>
            {props.children}
          </OnboardingWorkspaceContent>
        </OnboardingWorkspace>
      </OnboardingShellFrame>
    </OnboardingShell>
  )
}
