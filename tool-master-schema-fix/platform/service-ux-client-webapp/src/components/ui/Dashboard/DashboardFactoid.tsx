import { AlertCircleIcon } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { Children, type HTMLAttributes, type ReactNode } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { Skeleton } from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { cn } from '@/src/libs/utils'
import { ContextHelp } from '../ContextHelp'
import DashboardFactoidError from './DashboardFactoidError'

export interface DashboardFactoidProps extends HTMLAttributes<HTMLDivElement> {
  label?: ReactNode
  labelClassName?: string
  labelSize?: 'xs' | 'sm' | 'md'
  fact?: ReactNode
  factSize?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'xxl'
  factClassName?: string
  factTooltip?: string
  factSuffix?: ReactNode
  factSuffixSize?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'xxl'
  factSuffixClassName?: string
  details?: ReactNode
  detailSize?: 'xs' | 'sm' | 'md'
  detailsClassName?: string
  variant?: 'stacked' | 'inline'
  isLoading?: boolean
  className?: string
  isDetailHighlighted?: boolean
  isFactHighlighted?: boolean
  error?: Error | null
  mode?: 'dashboard' | 'print' // mode print only is used to apply some print-specific styles related to font sizes and line heights -- layout changes should be handled via other props
  textAlign?: 'left' | 'center' | 'right'
  /** Override the default data-testid for the container */
  testId?: string
  /** Key to append to data-testid-key attribute */
  testIdKey?: string
}
const DEFAULTS: DashboardFactoidProps = {
  label: null,
  labelSize: 'md',
  fact: null,
  factSize: 'lg',
  factSuffixSize: 'md',
  details: null,
  detailSize: 'md',
  variant: 'stacked',
  isLoading: false,
  className: '',
  isDetailHighlighted: false,
  isFactHighlighted: false,
  mode: 'dashboard',
  textAlign: 'left'
}
export const DashboardFactoid = observer(
  ({
    label = DEFAULTS.label,
    labelClassName = DEFAULTS.labelClassName,
    labelSize = DEFAULTS.labelSize,
    fact = DEFAULTS.fact,
    factSize = DEFAULTS.factSize,
    factClassName = DEFAULTS.factClassName,
    factTooltip = DEFAULTS.factTooltip,
    factSuffix = DEFAULTS.factSuffix,
    factSuffixSize = DEFAULTS.factSuffixSize,
    factSuffixClassName = DEFAULTS.factSuffixClassName,
    details = DEFAULTS.details,
    detailSize = DEFAULTS.detailSize,
    detailsClassName,
    isLoading = DEFAULTS.isLoading,
    className = DEFAULTS.className,
    variant = DEFAULTS.variant,
    isDetailHighlighted = DEFAULTS.isDetailHighlighted,
    isFactHighlighted = DEFAULTS.isFactHighlighted,
    mode = DEFAULTS.mode,
    textAlign = DEFAULTS.textAlign,
    testId = TestSelectors.webapp.DashboardFactoidSelectors.container,
    testIdKey,
    error,
    ...props
  }: DashboardFactoidProps) => {
    const isStacked = variant === 'stacked'
    const isInline = variant === 'inline'
    if (error) return <DashboardFactoidError error={error} />
    return (
      <div
        data-testid={testId}
        data-testid-key={testIdKey}
        className={cn(
          {
            'h-full flex flex-col': isStacked,
            'h-full flex gap-4 items-center': isInline,
            'text-left': textAlign === 'left',
            'text-center': textAlign === 'center',
            'text-right': textAlign === 'right',
            'gap-2': isStacked && mode === 'print'
          },
          className
        )}
        aria-busy={isLoading ? 'true' : undefined}
        {...props}
      >
        {label && (
          <p
            data-testid={TestSelectors.webapp.DashboardFactoidSelectors.label}
            className={cn(
              'text-token-base-text-50 font-medium leading-[150%]',
              mode === 'print' && 'font-semibold leading-[130%]',
              mode === 'print'
                ? {
                    'text-base': labelSize === 'xs',
                    'text-[1.25rem] -tracking-[0.00625rem]': labelSize === 'sm',
                    'text-[1.5rem] -tracking-[0.009rem]': labelSize === 'md'
                  }
                : {
                    'text-[0.75rem]': labelSize === 'xs',
                    'text-[0.875rem]': labelSize === 'sm',
                    'text-[1rem]': labelSize === 'md'
                  },
              labelClassName
            )}
          >
            {label}
          </p>
        )}
        <div
          className={cn({
            'flex items-center flex-1': isStacked,
            'flex items-center': isInline,
            'justify-start': textAlign === 'left',
            'justify-center': textAlign === 'center',
            'justify-end': textAlign === 'right'
          })}
        >
          {isLoading ? (
            <Skeleton
              testIdKey={
                TestSelectors.webapp.DashboardFactoidSelectors.factSkeleton
              }
              className={cn({
                'w-[130px] h-[4.25rem]': factSize === 'xxl',
                'w-[110px] h-[3.25rem]': factSize === 'xl',
                'w-[82px] h-[2.5rem]': factSize === 'lg',
                'w-[66px] h-[2rem]': factSize === 'md',
                'w-[55px] h-[1.75rem]': factSize === 'sm',
                'w-[40px] h-[1.25rem]': factSize === 'xs',
                'mb-[16px]': isStacked
              })}
            />
          ) : (
            <div className="flex flex-col items-center">
              <ContextHelp
                content={factTooltip}
                testIdKey={
                  TestSelectors.webapp.DashboardFactoidSelectors.factTooltip
                }
              >
                <span
                  data-testid={
                    TestSelectors.webapp.DashboardFactoidSelectors.fact
                  }
                  className={cn(
                    'font-semibold text-token-base-text-50 tracking-[-0.01406rem] whitespace-nowrap',
                    mode === 'print'
                      ? {
                          'text-[8rem]': factSize === 'xxl',
                          'text-[7.25rem]': factSize === 'xl',
                          'text-[6rem]': factSize === 'lg',
                          'text-[5.5rem]': factSize === 'md',
                          'text-[3.5rem]': factSize === 'sm',
                          'text-[2rem]': factSize === 'xs'
                        }
                      : {
                          'text-[4rem]': factSize === 'xxl',
                          'text-[3rem]': factSize === 'xl',
                          'text-[2.25rem]': factSize === 'lg',
                          'text-[1.875rem]': factSize === 'md',
                          'text-[1.5rem]': factSize === 'sm',
                          'text-[1.125rem]': factSize === 'xs'
                        },
                    {
                      'text-token-success-text': isFactHighlighted
                    },
                    'leading-[130%]',
                    factClassName
                  )}
                >
                  {fact}
                </span>
              </ContextHelp>
              {factSuffix && (
                <div
                  data-testid={
                    TestSelectors.webapp.DashboardFactoidSelectors.factSuffix
                  }
                  className={cn(
                    'font-semibold text-token-base-text-50 tracking-[-0.01406rem] whitespace-nowrap',
                    {
                      'text-[3rem]': factSize === 'xxl',
                      'text-[2rem]': factSuffixSize === 'xl',
                      'text-[1.75rem]': factSuffixSize === 'lg',
                      'text-[1.5rem]': factSuffixSize === 'md',
                      'text-[1.25rem]': factSuffixSize === 'sm',
                      'text-[1rem]': factSuffixSize === 'xs'
                    },
                    {
                      'text-token-success-text': isFactHighlighted
                    },
                    'leading-[130%]',
                    factSuffixClassName
                  )}
                >
                  {factSuffix}
                </div>
              )}
            </div>
          )}
        </div>
        {isLoading ? (
          <Skeleton className="w-[110px] h-[24px]" />
        ) : (
          <p
            data-testid={TestSelectors.webapp.DashboardFactoidSelectors.details}
            data-size={detailSize}
            className={cn(
              'text-token-base-text-50 font-medium leading-[150%]',
              {
                'text-token-success-text': isDetailHighlighted
              },
              mode === 'print' && 'font-bold',
              mode === 'print'
                ? {
                    'text-xs': detailSize === 'xs',
                    'text-sm': detailSize === 'sm',
                    'text-base': detailSize === 'md'
                  }
                : {
                    'text-[0.75rem]': detailSize === 'xs',
                    'text-[0.875rem]': detailSize === 'sm',
                    'text-[1rem]': detailSize === 'md'
                  },
              detailsClassName
            )}
          >
            {details}
          </p>
        )}
      </div>
    )
  }
)
export const DashboardFactoidRowError = observer(
  ({ error }: { error: Error | null }) => {
    const { t } = useTypedI18n()
    const copyErrorToClipboard = () => {
      if (!error) return
      // Get full error details including stack trace
      let errorText = `${error.toString()}\r\n stack:\r\n${error.stack}`
      // add inner error if it exists
      if (error.cause) errorText += `\r\n cause: ${error.cause}`

      navigator.clipboard
        .writeText(errorText)
        .then(() => {
          console.log('Error details copied to clipboard \r\n', error)
        })
        .catch(err => {
          console.error('Failed to copy error details:', err, error)
        })
    }
    return (
      <div
        className="flex flex-col items-center justify-center h-full min-h-[14.375rem] text-token-base-text-50"
        role="alert"
      >
        <div className="flex flex-col gap-4 justify-center items-center max-w-[19.5rem]">
          <button
            type="button"
            className="flex items-center gap-2 cursor-default"
            onClick={copyErrorToClipboard}
          >
            <AlertCircleIcon />
            <span className="text-[1.125rem] text-token-base-text-50 leading-[150%] font-medium">
              {t('common.cardError.title')}
            </span>
          </button>
          <div className="text-[0.875rem] leading-[150%] font-medium text-center">
            {t('common.cardError.message')}
          </div>
        </div>
      </div>
    )
  }
)
export const DashboardFactoidRow = observer(
  ({
    children,
    className,
    error,
    ...props
  }: {
    children: ReactNode
    className?: string
    error?: Error | null
  }) => {
    if (error) {
      return <DashboardFactoidRowError error={error} />
    }
    return (
      <div
        className={cn(
          'grid grid-cols-1 sm:grid-cols-2 justify-between w-full',
          className
        )}
        {...props}
      >
        {Children.map(children, (child, index) => {
          return (
            <div
              className={cn({
                'sm:border-l sm:border-l-token-base-border sm:pl-6': index > 0,
                'sm:pr-6': index <= 0
              })}
            >
              {child}
            </div>
          )
        })}
      </div>
    )
  }
)
