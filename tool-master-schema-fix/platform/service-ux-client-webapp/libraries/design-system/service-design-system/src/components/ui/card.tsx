import * as React from 'react'
import { type VariantProps, cva } from 'class-variance-authority'
import { cn } from '@/service-design-system/lib/utils'
import { CardSelectors } from '@/service-design-system/selectors/components/Card'

const cardVariants = cva(
  'rounded-xl border bg-card text-card-foreground shadow',
  {
    variants: {
      minHeight: {
        none: '',
        sm: 'min-h-[8.75rem]',
        md: 'min-h-[18.75rem]',
        lg: 'min-h-[28.75rem]',
        xl: 'min-h-[38.75rem]'
      },
      maxHeight: {
        none: '',
        sm: 'max-h-[8.75rem]',
        md: 'max-h-[18.75rem]',
        lg: 'max-h-[28.75rem]',
        xl: 'max-h-[38.75rem]'
      },
      alignContent: {
        none: '',
        start: 'flex flex-col justify-start',
        center: 'flex flex-col justify-center',
        end: 'flex flex-col justify-end'
      },
      justifyContent: {
        none: '',
        start: 'items-start',
        center: 'items-center',
        end: 'items-end'
      }
    },
    defaultVariants: {
      minHeight: 'none',
      maxHeight: 'none',
      alignContent: 'none',
      justifyContent: 'none'
    }
  }
)

export interface CardProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof cardVariants> {}

const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, minHeight, maxHeight, alignContent, justifyContent, ...props }, ref) => (
    <div
      ref={ref}
      data-testid={CardSelectors.container}
      className={cn(
        cardVariants({ minHeight, maxHeight, alignContent, justifyContent }),
        className
      )}
      {...props}
    />
  )
)
Card.displayName = 'Card'

const CardHeader = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn('flex flex-col space-y-1.5 p-6', className)}
    {...props}
  />
))
CardHeader.displayName = 'CardHeader'

const CardTitle = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn('font-semibold leading-none tracking-tight', className)}
    {...props}
  />
))
CardTitle.displayName = 'CardTitle'

const CardDescription = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn('text-sm text-muted-foreground', className)}
    {...props}
  />
))
CardDescription.displayName = 'CardDescription'

const CardContent = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn('p-6 pt-0', className)} {...props} />
))
CardContent.displayName = 'CardContent'

const CardFooter = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn('flex items-center p-6 pt-0', className)}
    {...props}
  />
))
CardFooter.displayName = 'CardFooter'

export { Card, CardHeader, CardFooter, CardTitle, CardDescription, CardContent }
