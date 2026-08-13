/**
 * Ensure to return a buffer.
 */
export function ensureBuffer(maybeBuffer: any): Buffer {
  return Buffer.isBuffer(maybeBuffer) ? maybeBuffer : Buffer.from(maybeBuffer)
}
