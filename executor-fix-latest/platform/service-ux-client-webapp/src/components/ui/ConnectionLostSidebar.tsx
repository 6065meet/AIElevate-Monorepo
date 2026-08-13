import { observer } from 'mobx-react-lite'
import { PlatformLogo, Sidebar, SidebarHeader } from '@/service-design-system'

/**
 * Sidebar component for the connection lost state.
 * Shows only the logo in collapsed mode, similar to onboarding.
 */
const ConnectionLostSidebar = observer(() => {
  return (
    <Sidebar
      allowRailViewToggle={false}
      defaultRailView={true}
      className="print:hidden h-full"
      expandedClasses="w-[14.2rem]"
    >
      <SidebarHeader>
        <div className="flex flex-col items-center">
          <PlatformLogo iconOnly={true} width={36} />
        </div>
      </SidebarHeader>
    </Sidebar>
  )
})

export default ConnectionLostSidebar
