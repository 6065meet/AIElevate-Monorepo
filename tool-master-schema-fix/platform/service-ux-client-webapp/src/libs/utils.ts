import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Downloads a blob as a file by creating a temporary download link
 * @param blob - The blob data to download
 * @param fileName - The name for the downloaded file
 */
export const downloadBlob = (blob: Blob, fileName: string): void => {
  // Create object URL and trigger download
  const url = window.URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.setAttribute('download', fileName)
  document.body.appendChild(link)
  link.click()

  // Clean up after the click has been processed. Guard against the surrounding
  // environment being torn down before this fires (e.g. a test's jsdom is
  // disposed within the 100ms window) — otherwise the callback throws an
  // unhandled `ReferenceError: document is not defined`.
  setTimeout(() => {
    if (typeof document === 'undefined') return
    link.remove()
    window.URL.revokeObjectURL(url)
  }, 100)
}
