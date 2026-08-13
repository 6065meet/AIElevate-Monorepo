import * as ToastPrimitives from '@radix-ui/react-toast'
import { cva, type VariantProps } from 'class-variance-authority'
import { XIcon } from 'lucide-react'
import * as React from 'react'
import { cn } from '@/service-design-system/lib/utils'
import { ToastSelectors } from '@/service-design-system/selectors/components/Toast'

const ToastProvider = ToastPrimitives.Provider

const toastViewportVariants = cva(
  'fixed z-[100] flex max-h-screen w-full gap-2 md:max-w-[420px]',
  {
    variants: {
      position: {
        'top left': 'top-4 left-4 flex-col',
        'top center': 'top-4 left-1/2 -translate-x-1/2 flex-col',
        'top right': 'top-4 right-4 flex-col-reverse',
        'middle left': 'top-1/2 left-4 -translate-y-1/2 flex-col',
        'middle right': 'top-1/2 right-4 -translate-y-1/2 flex-col',
        center: 'top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex-col',
        'bottom left': 'bottom-4 left-4 flex-col-reverse',
        'bottom center': 'bottom-4 left-1/2 -translate-x-1/2 flex-col-reverse',
        'bottom right': 'bottom-4 right-4 flex-col-reverse'
      }
    },
    defaultVariants: {
      position: 'top center'
    }
  }
)

const ToastViewport = React.forwardRef<
  React.ElementRef<typeof ToastPrimitives.Viewport>,
  React.ComponentPropsWithoutRef<typeof ToastPrimitives.Viewport> &
    VariantProps<typeof toastViewportVariants>
>(({ className, position, ...props }, ref) => (
  <ToastPrimitives.Viewport
    ref={ref}
    className={cn(toastViewportVariants({ position }), className)}
    {...props}
  />
))
ToastViewport.displayName = ToastPrimitives.Viewport.displayName

// Toast styling per the AI-14862 Figma bindings (DS file, node 6313:86674):
// each status renders on the family's bg-50 tint with a 4px left accent
// stripe in the family's icon token, a 1px border in the family's border
// token, and text-strong copy. Every token is mode-aware, so dark mode gets
// the dark tints (e.g. success = green-800 surface with green-200 text)
// instead of the old solid fills that lacked contrast.
// Like Alert, each variant is a surface for its links: it declares
// `--link-on-surface` as the family's `{family}/text` token and opts into
// `ailevate-tinted-surface`, so a link in a toast body takes a color that
// survives the fill rather than the global link blue/red. See the
// `.ailevate-tinted-surface` rules in tailwind.css.
const toastVariants = cva(
  'group pointer-events-auto relative flex w-full items-center justify-between overflow-hidden rounded-md border border-l-4 shadow-lg transition-all text-[1rem] ailevate-tinted-surface',
  {
    variants: {
      variant: {
        default:
          'border-token-neutral-border border-l-token-neutral-icon bg-token-base-tooltip-bg text-token-neutral-text-strong [--link-on-surface:var(--tokens-neutral-text)]',
        destructive:
          'border-token-error-border border-l-token-error-icon bg-token-error-bg-50 text-token-error-text-strong [--link-on-surface:var(--tokens-error-text)]',
        success:
          'border-token-success-border border-l-token-success-icon bg-token-success-bg-50 text-token-success-text-strong [--link-on-surface:var(--tokens-success-text)]',
        warning:
          'border-token-warn-border border-l-token-warn-icon bg-token-warn-bg-50 text-token-warn-text-strong [--link-on-surface:var(--tokens-warn-text)]',
        info: 'border-token-info-border border-l-token-info-icon bg-token-info-bg-50 text-token-info-text-strong [--link-on-surface:var(--tokens-info-text)]',
        // Same neutral surface as default; the Toaster composes a
        // LoadingSpinner into the content for this variant.
        loading:
          'border-token-neutral-border border-l-token-neutral-icon bg-token-base-tooltip-bg text-token-neutral-text-strong [--link-on-surface:var(--tokens-neutral-text)]'
      }
    },
    defaultVariants: {
      variant: 'default'
    }
  }
)

// Generate types from cva variant configurations
type ToastPosition = NonNullable<
  VariantProps<typeof toastViewportVariants>['position']
>
type ToastVariant = NonNullable<VariantProps<typeof toastVariants>['variant']>

const Toast = React.forwardRef<
  React.ElementRef<typeof ToastPrimitives.Root>,
  React.ComponentPropsWithoutRef<typeof ToastPrimitives.Root> &
    VariantProps<typeof toastVariants>
>(({ className, variant, duration = 3000, ...props }, ref) => {
  return (
    <ToastPrimitives.Root
      ref={ref}
      className={cn(toastVariants({ variant }), className)}
      duration={duration}
      role="alert"
      {...props}
    />
  )
})
Toast.displayName = ToastPrimitives.Root.displayName

const ToastAction = React.forwardRef<
  React.ElementRef<typeof ToastPrimitives.Action>,
  React.ComponentPropsWithoutRef<typeof ToastPrimitives.Action>
>(({ className, ...props }, ref) => (
  <ToastPrimitives.Action
    ref={ref}
    className={cn(
      'inline-flex h-8 shrink-0 items-center justify-center rounded-md border bg-transparent px-3 text-sm font-medium ring-offset-background transition-colors hover:bg-secondary focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 group-[.destructive]:border-muted/40 group-[.destructive]:hover:border-destructive/30 group-[.destructive]:hover:bg-destructive group-[.destructive]:hover:text-destructive-foreground group-[.destructive]:focus:ring-destructive',
      className
    )}
    {...props}
  />
))
ToastAction.displayName = ToastPrimitives.Action.displayName

const ToastClose = React.forwardRef<
  React.ElementRef<typeof ToastPrimitives.Close>,
  React.ComponentPropsWithoutRef<typeof ToastPrimitives.Close>
>(({ className, ...props }, ref) => (
  <ToastPrimitives.Close
    ref={ref}
    className={cn('rounded-md p-1 text-current', className)}
    toast-close=""
    {...props}
  >
    <XIcon size={20} data-testid={ToastSelectors.closeIcon} />
  </ToastPrimitives.Close>
))
ToastClose.displayName = ToastPrimitives.Close.displayName

const ToastTitle = React.forwardRef<
  React.ElementRef<typeof ToastPrimitives.Title>,
  React.ComponentPropsWithoutRef<typeof ToastPrimitives.Title>
>(({ className, ...props }, ref) => (
  <ToastPrimitives.Title
    ref={ref}
    className={cn('text-[1rem] font-bold', className)}
    {...props}
  />
))
ToastTitle.displayName = ToastPrimitives.Title.displayName

const ToastDescription = React.forwardRef<
  React.ElementRef<typeof ToastPrimitives.Description>,
  React.ComponentPropsWithoutRef<typeof ToastPrimitives.Description>
>(({ className, ...props }, ref) => (
  <ToastPrimitives.Description
    ref={ref}
    className={cn('text-sm opacity-90', className)}
    {...props}
  />
))
ToastDescription.displayName = ToastPrimitives.Description.displayName

type ToastProps = React.ComponentPropsWithoutRef<typeof Toast>

type ToastActionElement = React.ReactElement<typeof ToastAction>

export {
  Toast,
  ToastAction,
  type ToastActionElement,
  ToastClose,
  ToastDescription,
  type ToastPosition,
  type ToastProps,
  ToastProvider,
  ToastTitle,
  type ToastVariant,
  ToastViewport
}
