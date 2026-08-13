import { cva } from 'class-variance-authority'

export const pageRootClass = cva('min-h-screen bg-slate-100 text-black')

export const pageFrameClass = cva('mx-auto flex min-h-screen w-full flex-col')

export const topHeaderClass = cva(
  'flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4 md:px-8 lg:px-10'
)

export const pageGridClass = cva('flex w-full flex-1 min-h-0')

export const contentColumnClass = cva(
  'min-w-0 flex flex-1 flex-col overflow-y-auto px-6 py-6 md:px-8 md:py-8 lg:px-10 xl:px-14'
)

export const contentInnerClass = cva(
  'mx-auto flex w-full max-w-5xl flex-1 flex-col'
)

export const contentHeaderClass = cva(
  'flex flex-col gap-2 border-b border-slate-200 pb-5'
)

export const contentBodyClass = cva('flex-1 py-6')

export const railColumnClass = cva(
  'w-80 shrink-0 overflow-y-auto border-r border-slate-200 bg-white px-6 py-8 lg:px-8'
)

export const railTopClass = cva('hidden')

export const railBodyClass = cva('flex flex-col gap-6')

export const brandRowClass = cva('flex items-center gap-3')

export const brandBadgeClass = cva(
  'flex h-10 w-10 items-center justify-center rounded-xl border border-orange-200 bg-orange-50 text-base font-bold uppercase text-orange-600'
)

export const wizardListClass = cva('flex flex-col gap-3')

export const wizardItemClass = cva(
  'flex items-center gap-3 rounded-xl border px-3 py-2 transition-colors',
  {
    variants: {
      status: {
        pending: 'border-slate-200 bg-white text-slate-500',
        current: 'border-orange-200 bg-orange-50 text-slate-900',
        complete: 'border-emerald-200 bg-emerald-50 text-slate-700'
      }
    },
    defaultVariants: {
      status: 'pending'
    }
  }
)

export const wizardDotClass = cva(
  'h-2.5 w-2.5 rounded-full border border-slate-300 bg-white',
  {
    variants: {
      status: {
        pending: 'border-slate-300 bg-white',
        current: 'border-orange-500 bg-orange-500',
        complete: 'border-emerald-600 bg-emerald-500'
      }
    },
    defaultVariants: {
      status: 'pending'
    }
  }
)

export const authPanelClass = cva('w-full max-w-xxl')

export const statusPanelClass = cva('w-full max-w-xxl')

export const statusCardContentRowClass = cva(
  'flex items-center gap-4 p-6 md:p-8'
)

export const statusCardContentStackClass = cva('flex flex-col gap-3 p-6 md:p-8')

export const statusIconWrapperClass = cva(
  'relative flex h-12 w-12 items-center justify-center rounded-full bg-slate-100'
)

export const statusIconPulseClass = cva(
  'absolute inset-0 animate-ping rounded-full bg-slate-200 opacity-60'
)

export const statusMessageBlockClass = cva('flex flex-col gap-1')
