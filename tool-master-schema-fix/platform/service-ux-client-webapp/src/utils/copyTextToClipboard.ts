export interface CopyTextToClipboardOptions {
  text: string
  onSuccess?: () => void | Promise<void>
  onError?: (error: unknown) => void | Promise<void>
}

/**
 * Shared clipboard copy helper with optional success/error callbacks.
 */
export async function copyTextToClipboard({
  text,
  onSuccess,
  onError
}: CopyTextToClipboardOptions): Promise<boolean> {
  if (!text || typeof navigator === 'undefined' || !navigator.clipboard) {
    return false
  }

  try {
    await navigator.clipboard.writeText(text)
    await onSuccess?.()
    return true
  } catch (error) {
    await onError?.(error)
    return false
  }
}
