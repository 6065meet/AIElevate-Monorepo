import { observer } from 'mobx-react-lite'
import { PageSectionSelectors } from '@/library-common-resources/testing/selectors/webapp'
import { ErrorMessage } from '@/service-design-system'
import { cn } from '@/src/libs/utils'

interface PageSectionProps extends React.HTMLAttributes<HTMLDivElement> {
  isInvalid?: boolean
  errorMessage?: React.ReactNode
  testIdKey?: string
}

export default observer(
  ({
    children,
    className,
    errorMessage,
    testIdKey,
    ...props
  }: PageSectionProps) => {
    return (
      <section
        data-testid={PageSectionSelectors.container}
        data-testid-key={testIdKey}
        className={cn(
          'max-w-[40rem] flex flex-col gap-4 p-4 mb-4 justify-center rounded-lg bg-[#FFF] dark:bg-[#202124] border border-[#cacaca] dark:border-[#00000000]',
          className
        )}
        {...props}
      >
        {children}
        <ErrorMessage
          isInvalid={!!errorMessage}
          data-testid={PageSectionSelectors.error}
          data-testid-key={testIdKey}
        >
          {errorMessage}
        </ErrorMessage>
      </section>
    )
  }
)
