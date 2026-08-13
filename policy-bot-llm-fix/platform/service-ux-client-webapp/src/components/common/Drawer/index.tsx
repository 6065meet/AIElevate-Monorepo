import { Outlet } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useEffect, useRef } from 'react'
import { Dialog } from '@/service-design-system'
import type { DrawerStore } from '@/src/stores/DrawerStore'
import { handleOpenChange } from './index.handlers'

interface DrawerProps {
  drawerStore: DrawerStore
  children?: React.ReactNode
  title?: string
  showHeader?: boolean
  header?: React.ReactNode
  footer?: React.ReactNode
  emptyStateMessage?: string
}

function Drawer(props: DrawerProps) {
  // Note: Navigation is handled externally by the parent component
  // The drawer just renders content based on the current route using <Outlet />

  // Prevent body scroll when drawer is open
  useEffect(() => {
    if (props.drawerStore.isOpen) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }

    return () => {
      document.body.style.overflow = ''
    }
  }, [props.drawerStore.isOpen])

  const isDrawerType = props.drawerStore.type === 'drawer'

  // Track if we've already warned about children prop misuse
  const hasWarnedAboutChildren = useRef(false)

  // Warn if children are provided for drawer type (they will be ignored)
  useEffect(() => {
    if (isDrawerType && props.children && !hasWarnedAboutChildren.current) {
      console.warn(
        '[Drawer] `children` prop is ignored when drawerStore.type is "drawer". Only <Outlet /> will be rendered.'
      )
      hasWarnedAboutChildren.current = true
    }
  }, [isDrawerType, props.children])

  const content = isDrawerType ? <Outlet /> : props.children

  // Width configuration constants
  const DRAWER_WIDTHS: Record<string, string> = {
    xs: '40%',
    sm: '50%',
    md: '60%',
    lg: '70%',
    xl: '80%'
  }

  const PANE_WIDTHS: Record<string, string> = {
    xs: '20%',
    sm: '30%',
    md: '40%',
    lg: '50%'
  }

  // Calculate width based on drawer type and size
  // Drawers use larger percentages, Panes use smaller percentages
  const getWidth = () => {
    if (isDrawerType) {
      return DRAWER_WIDTHS[props.drawerStore.width] || DRAWER_WIDTHS.xl
    }
    return PANE_WIDTHS[props.drawerStore.width] || PANE_WIDTHS.lg
  }
  return (
    <Dialog
      isOpen={props.drawerStore.isOpen}
      onOpenChange={handleOpenChange(props.drawerStore)}
      side={props.drawerStore.position}
      title={props.showHeader ? props.title : undefined}
      aria-label={props.showHeader ? undefined : props.title || 'Drawer'}
      modal={true}
      isDismissable={true}
      closeButton={props.showHeader}
      style={{
        width: getWidth()
      }}
      contentWrapper={{
        className: 'flex flex-col flex-1 min-h-0'
      }}
      contentClassName={`flex flex-col h-full !pb-0`}
      overlay={{
        className: 'bg-transparent'
      }}
      className="!max-w-none flex flex-col h-full overflow-hidden !pb-0"
      header={props.header ? { children: props.header } : undefined}
      footerContent={props.footer}
    >
      {content || (
        <div className="flex items-center justify-center h-full text-muted-foreground">
          {props.emptyStateMessage || 'No content'}
        </div>
      )}
    </Dialog>
  )
}

export default observer(Drawer)
