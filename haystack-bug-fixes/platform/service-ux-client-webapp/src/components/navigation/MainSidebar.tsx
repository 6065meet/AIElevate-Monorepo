import { observer } from 'mobx-react-lite'
import {
  Link,
  PlatformLogo,
  Sidebar,
  SidebarBody,
  SidebarFooter,
  SidebarHeader,
  SidebarSubPanel
} from '@/service-design-system'
import SideMenu from '@/src/components/navigation/SideMenu'
import { ROUTES } from '@/src/config/routeConstants'
import { useIsMobile } from '@/src/hooks/useMobile'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import SidebarBottom from '@/theme/SidebarBottom'

const SidebarContent = observer(() => {
  const stores = useStores()
  return stores.sidebarStore.content ? <stores.sidebarStore.content /> : null
})

const SidebarSubpanelContent = observer(() => {
  const stores = useStores()
  return stores.sidebarStore.subpanelContent ? (
    <stores.sidebarStore.subpanelContent />
  ) : null
})

export default observer(function MainSidebar() {
  const { t } = useTypedI18n()
  const stores = useStores()
  const isMobile = useIsMobile()
  const onRailViewChange = (newValue: boolean) => {
    stores.sidebarStore.setIsRailView(newValue)
    localStorage.setItem('sidebarRailView', JSON.stringify(newValue))
  }

  const isRailView = isMobile || stores.sidebarStore.isRailView
  const hasSubpanelContent = !!stores.sidebarStore.subpanelContent

  return (
    <Sidebar
      expandLabel={null}
      expandAriaLabel={t('sidebar.expand')}
      collapseAriaLabel={t('sidebar.collapse')}
      collapseLabel={t('sidebar.collapse')}
      onRailViewChange={onRailViewChange}
      defaultRailView={isRailView}
      className="print:hidden h-full"
      expandedClasses="w-[14.2rem]"
    >
      <SidebarHeader>
        <Link
          testIdKey="sidebar-home-link"
          href={ROUTES.ROOT}
          variant="ghost"
          className="w-full data-[hovered]:bg-transparent"
          size={'icon'}
          aria-label={t('sidebar.title')}
          iconBefore={
            <PlatformLogo iconOnly={isRailView} width={isRailView ? 36 : 190} />
          }
        />
      </SidebarHeader>

      <SidebarBody>
        <div className="md:p-1">
          <SideMenu isRailView={isRailView} />
          <SidebarContent />
        </div>
      </SidebarBody>

      <SidebarFooter>
        <SidebarBottom isRailView={isRailView} />
      </SidebarFooter>

      {hasSubpanelContent && (
        <SidebarSubPanel className="w-[12.625rem]">
          <SidebarSubpanelContent />
        </SidebarSubPanel>
      )}
    </Sidebar>
  )
})
