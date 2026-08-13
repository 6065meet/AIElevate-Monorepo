import { ArrowRightIcon, InfoIcon } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import type React from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import {
  Button,
  CardFooter,
  Popover,
  PopoverDialog,
  PopoverTrigger
} from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { cn } from '@/src/libs/utils'
import { DashboardCardError } from './DashboardCard'

interface DashboardWidgetProps {
  title: React.ReactNode
  tip?: string
  subtitle?: React.ReactNode
  children: React.ReactNode
  footer?: React.ReactNode
  onDefaultAction?: () => void //shows the arrow right icon button if set
  error?: Error | null
  isLoading?: boolean
  className?: string
  mode?: 'dashboard' | 'print' //determines only some style differences, not wether to show/hide certain elements. User controls like buttons will be hidden via tailwind print:hidden, but for print preview mode (for example for the dashboard) the parent component will need to not set the relevant props
  testIdKey: string
}
export const DashboardWidgetCard = observer(
  ({
    title,
    tip,
    subtitle,
    children,
    footer,
    onDefaultAction,
    error,
    isLoading,
    className,
    mode = 'dashboard',
    testIdKey
  }: DashboardWidgetProps) => {
    const { t } = useTypedI18n()
    return (
      <div
        className={cn(
          'relative hover:z-50 overflow-hidden hover:overflow-visible border shadow rounded-lg text-[#252525] dark:text-white border-[#D3D3D3] dark:border-[#444] dark:bg-black/30 bg-transparent flex flex-col',
          {
            'opacity-50': isLoading
          },
          {
            'border-0 bg-transparent shadow-none gap-[1.25rem]':
              mode === 'print'
          },
          className
        )}
        data-testid={
          TestSelectors.webapp.DashboardWidgetCardSelectors.container
        }
        data-testid-key={testIdKey}
      >
        <div
          className={cn('flex flex-col space-y-1.5 p-4', {
            'p-0 gap-2': mode === 'print'
          })}
        >
          <div className="flex flex-wrap gap-2 justify-between">
            <div className="flex gap-2 items-center">
              <h3
                className={cn('font-bold', {
                  'text-[3rem] leading-[150%] text-[#000]': mode === 'print'
                })}
                data-testid={
                  TestSelectors.webapp.DashboardWidgetCardSelectors.title
                }
              >
                {title}
              </h3>
              {tip && (
                <PopoverTrigger>
                  <Button
                    testIdKey={
                      TestSelectors.webapp.DashboardWidgetCardSelectors
                        .infoButton
                    }
                    iconBefore={<InfoIcon size={16} />}
                    variant="ghost"
                    className="p-0 h-full print:hidden"
                    aria-label={tip}
                  />
                  <Popover
                    testIdKey={
                      TestSelectors.webapp.DashboardWidgetCardSelectors
                        .infoPopover
                    }
                  >
                    <PopoverDialog className="max-w-sm">{tip}</PopoverDialog>
                  </Popover>
                </PopoverTrigger>
              )}
            </div>
            {onDefaultAction && (
              <Button
                onClick={onDefaultAction}
                className="size-auto print:hidden"
                size="icon"
                variant="ghost"
                iconAfter={<ArrowRightIcon />}
                aria-label={t('common.viewMore')}
                testIdKey={
                  TestSelectors.webapp.DashboardWidgetCardSelectors
                    .defaultActionButton
                }
              />
            )}
          </div>
          {subtitle && (
            <div
              className={cn('text-sm text-muted-foreground', {
                'text-lg leading-[150%] font-normal': mode === 'print'
              })}
              style={
                mode === 'print' ? { color: 'var(--text-muted)' } : undefined
              }
              data-testid={
                TestSelectors.webapp.DashboardWidgetCardSelectors.subtitle
              }
            >
              {subtitle}
            </div>
          )}
        </div>
        <div
          className={cn('p-4 pt-0 flex-1', {
            'p-0 pt-[24px]': mode === 'print'
          })}
          data-testid={
            TestSelectors.webapp.DashboardWidgetCardSelectors.content
          }
        >
          {error && <DashboardCardError error={error} />}
          {!error && children}
        </div>
        {footer && (
          <CardFooter
            data-testid={
              TestSelectors.webapp.DashboardWidgetCardSelectors.footer
            }
          >
            {footer}
          </CardFooter>
        )}
      </div>
    )
  }
)
