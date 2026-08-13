import { TriangleAlertIcon } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import { Button, Tooltip, TooltipTrigger } from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { cn } from '@/src/libs/utils'

interface DashboardFactoidErrorProps
  extends React.HTMLAttributes<HTMLDivElement> {
  error: Error
  children?: React.ReactNode
}
export default observer(function DashboardFactoidError({
  error,
  className,
  ...props
}: DashboardFactoidErrorProps) {
  const { t } = useTypedI18n()
  return (
    <div
      {...props}
      className={cn('flex flex-col gap-2 p-4', className)}
      role="alert"
      data-testid={
        TestSelectors.webapp.DashboardFactoidErrorSelectors.container
      }
    >
      <div
        className="flex items-center"
        data-testid={
          TestSelectors.webapp.DashboardFactoidErrorSelectors.buttonContainer
        }
      >
        <TooltipTrigger>
          <Button
            iconAfter={<TriangleAlertIcon />}
            size="icon"
            variant="ghost"
            onClick={() => {
              // Handle error button click
              console.error(error)
            }}
            testIdKey={
              TestSelectors.webapp.DashboardFactoidErrorSelectors.button
            }
          >
            {t('common.errorButtonLabel')}
          </Button>
          <Tooltip>{t('common.errorButtonTooltip')}</Tooltip>
        </TooltipTrigger>
      </div>
      {props.children && (
        <div
          data-testid={
            TestSelectors.webapp.DashboardFactoidErrorSelectors.content
          }
        >
          {props.children}
        </div>
      )}
    </div>
  )
})
