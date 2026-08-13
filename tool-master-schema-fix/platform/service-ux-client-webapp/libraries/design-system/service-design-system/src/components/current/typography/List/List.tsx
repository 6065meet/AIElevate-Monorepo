import { cva, type VariantProps } from 'class-variance-authority'
import type React from 'react'
import { cn } from '@/service-design-system/lib/utils'
import { TypographySelectors } from '@/service-design-system/selectors/components'
import { getTestIdKey } from '@/service-design-system/selectors/helpers/getTestIdKey'

const listVariants = cva('pl-5', {
  variants: {
    kind: {
      unordered: 'list-disc',
      ordered: 'list-decimal'
    }
  },
  defaultVariants: {
    kind: 'unordered'
  }
})

type ListOwnProps = VariantProps<typeof listVariants> & {
  children?: React.ReactNode
  /** Override the default data-testid selector. */
  testId?: string
  /** Set the data-testid-key attribute. */
  testIdKey?: string
}

type OrderedListProps = ListOwnProps &
  Omit<React.ComponentPropsWithoutRef<'ol'>, keyof ListOwnProps> & {
    kind: 'ordered'
  }

type UnorderedListProps = ListOwnProps &
  Omit<React.ComponentPropsWithoutRef<'ul'>, keyof ListOwnProps | 'kind'> & {
    kind?: 'unordered'
  }

export type ListProps = OrderedListProps | UnorderedListProps

/**
 * Semantic text list primitive for unordered and ordered content.
 */
export const List = (props: ListProps) => {
  if (props.kind === 'ordered') {
    const { kind, children, className, testId, testIdKey, ...orderedProps } =
      props

    return (
      <ol
        data-testid={testId ?? TypographySelectors.list.root}
        data-testid-key={getTestIdKey(testIdKey, orderedProps)}
        className={cn(listVariants({ kind }), className)}
        {...orderedProps}
      >
        {children}
      </ol>
    )
  }

  const {
    kind = 'unordered',
    children,
    className,
    testId,
    testIdKey,
    ...unorderedProps
  } = props

  return (
    <ul
      data-testid={testId ?? TypographySelectors.list.root}
      data-testid-key={getTestIdKey(testIdKey, unorderedProps)}
      className={cn(listVariants({ kind }), className)}
      {...unorderedProps}
    >
      {children}
    </ul>
  )
}

export { listVariants }

List.displayName = 'List'
