import { PassThrough, type Readable } from 'node:stream'
import archiver from 'archiver'

export type ZipArchiveEntry = {
  filename: string
  content: Buffer | Uint8Array | string
  modifiedAt?: Date
}

function toBufferContent(content: ZipArchiveEntry['content']): Buffer {
  if (Buffer.isBuffer(content)) {
    return content
  }

  if (content instanceof Uint8Array) {
    return Buffer.from(content)
  }

  return Buffer.from(content)
}

/**
 * Normalizes a zip entry path and replaces any path traversal segments (. or ..)
 * with underscores to prevent zip slip vulnerabilities.
 */
function sanitizeZipPath(path: string): string {
  const normalized = path
    .replace(/\\/g, '/')
    .split('/')
    .filter(Boolean)
    .map(segment => {
      if (segment === '.' || segment === '..') {
        return '_'
      }

      return segment
    })
    .join('/')

  if (!normalized) {
    throw new Error('Archive entry filename must not be empty')
  }

  return normalized
}

async function* toAsyncIterable(
  entries: Iterable<ZipArchiveEntry> | AsyncIterable<ZipArchiveEntry>
): AsyncIterable<ZipArchiveEntry> {
  if (Symbol.asyncIterator in entries) {
    for await (const entry of entries) {
      yield entry
    }

    return
  }

  for (const entry of entries) {
    yield entry
  }
}

/**
 * Creates a readable stream of a zip archive from an iterable or async iterable
 * of entries. Uses store mode (no compression) and processes entries one at a time
 * to keep memory usage bounded for large batches.
 */
export function createZipArchiveStream(
  entries: Iterable<ZipArchiveEntry> | AsyncIterable<ZipArchiveEntry>
): Readable {
  const output = new PassThrough()
  const archive = archiver('zip', {
    store: true,
    forceLocalTime: true
  })

  archive.once('error', (error: Error) => {
    output.destroy(error)
  })

  archive.once('warning', (warning: Error) => {
    output.destroy(warning)
  })

  archive.pipe(output)

  void (async () => {
    let processedEntries = 0

    try {
      for await (const entry of toAsyncIterable(entries)) {
        const sanitizedPath = sanitizeZipPath(entry.filename)
        const content = toBufferContent(entry.content)
        archive.append(content, {
          name: sanitizedPath,
          date: entry.modifiedAt ?? new Date()
        })

        processedEntries += 1

        if (processedEntries > 0xffff) {
          throw new Error('ZIP supports up to 65535 entries without ZIP64')
        }
      }

      if (processedEntries === 0) {
        throw new Error('Archive must include at least one entry')
      }

      await archive.finalize()
    } catch (error) {
      archive.destroy()
      output.destroy(error as Error)
    }
  })()

  return output
}
