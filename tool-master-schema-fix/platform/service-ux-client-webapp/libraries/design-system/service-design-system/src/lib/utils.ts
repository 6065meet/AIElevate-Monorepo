import { type ClassValue, clsx } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      // Add our custom border radius classes to the existing rounded class group
      rounded: [
        'rounded-radius-base',
        'rounded-radius-xs',
        'rounded-radius-sm',
        'rounded-radius-md',
        'rounded-radius-lg',
        'rounded-radius-xl',
        'rounded-radius-2xl',
        'rounded-radius-full'
      ]
    }
  }
})

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
