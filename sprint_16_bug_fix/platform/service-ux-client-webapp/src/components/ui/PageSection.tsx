import { ErrorMessage } from '@ailevate/design-system'
import { observer } from 'mobx-react-lite'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { cn } from '@/src/libs/utils'

interface PageSectionProps extends React.HTMLAttributes<HTMLDivElement> {
  isInvalid?: boolean
  errorMessage?: React.ReactNode
}

export default observer(
  ({
    children,
    className,
    isInvalid,
    errorMessage,
    ...props
  }: PageSectionProps) => {
    const { t } = useTypedI18n()
    return (
      <section
        data-testid="page-section"
        className={cn(
          'max-w-[40rem] flex flex-col gap-4 p-4 mb-4 justify-center rounded-lg bg-[#FFF] dark:bg-[#202124]',
          isInvalid
            ? 'border border-alert-error-border dark:border-alert-error-border-dark'
            : 'border border-[#cacaca] dark:border-[#00000000]',
          className
        )}
        {...props}
      >
        {children}
        <ErrorMessage
          isInvalid={!!errorMessage}
          data-testid="page-section-error"
        >
          {errorMessage}
        </ErrorMessage>
      </section>
    )
  }
)
