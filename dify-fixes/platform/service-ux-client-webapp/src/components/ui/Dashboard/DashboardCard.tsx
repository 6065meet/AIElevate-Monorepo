import { observer } from 'mobx-react-lite'
import type React from 'react'
import {
  BasicMenu,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  MenuItem
} from '@/service-design-system'
import { cn } from '@/src/libs/utils'
import { ErrorCard } from '../ErrorCard'
import { NoDataCard } from '../NoDataCard'

interface DashboardMenuItem {
  label: string
  onAction: () => void
}
interface DashboardCardHeaderProps {
  children?: React.ReactNode | null
  menu?: DashboardMenuItem[]
  isMenuHidden?: boolean
}
const HeaderMenu = observer(({ menu }: { menu?: DashboardMenuItem[] }) => {
  if (!menu || !menu.length) return null
  return (
    <BasicMenu variant="ghost">
      {menu.map(item => (
        <MenuItem key={item.label} onAction={item.onAction}>
          {item.label}
        </MenuItem>
      ))}
    </BasicMenu>
  )
})
export const DashboardCardHeader = observer(
  ({ children, menu, isMenuHidden, ...props }: DashboardCardHeaderProps) => {
    return children || menu ? (
      <CardHeader {...props}>
        <CardTitle>
          <div className="flex flex-wrap gap-4">
            {children && (
              <h2 className="flex-1 text-black dark:text-white text-[1.25rem] font-semibold leading-[130%] tracking-[-0.00625rem]">
                {children}
              </h2>
            )}
            {menu && !isMenuHidden && <HeaderMenu menu={menu} />}
          </div>
        </CardTitle>
      </CardHeader>
    ) : (
      <div role="presentation" aria-hidden="true" className="h-4" />
    )
  }
)
interface DashboardCardProps {
  children?: React.ReactNode | null
  mode?: 'dashboard' | 'print'
  className?: string
  testIdKey: string
}
export const DashboardCard = observer(
  ({
    children,
    mode = 'dashboard',
    testIdKey,
    className,
    ...props
  }: DashboardCardProps) => {
    return children ? (
      <Card
        className={cn(
          'border-none',
          {
            'bg-transparent shadow-none': mode === 'print'
          },
          className
        )}
        testIdKey={testIdKey}
        {...props}
      >
        {children}
      </Card>
    ) : null
  }
)
interface DashboardCardContentProps {
  children?: React.ReactNode | null
  className?: string
}
export const DashboardCardContent = observer(
  ({ children, ...props }: DashboardCardContentProps) => {
    return children ? <CardContent {...props}>{children}</CardContent> : null
  }
)
export const DashboardCardError = ErrorCard
export const DashboardCardNoData = NoDataCard
