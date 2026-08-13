import { describe, expect, it } from 'vitest'
import { createZipArchiveStream } from './createZipArchiveStream'

function readUInt16(buffer: Buffer, offset: number): number {
  return buffer.readUInt16LE(offset)
}

function readUInt32(buffer: Buffer, offset: number): number {
  return buffer.readUInt32LE(offset)
}

async function streamToBuffer(stream: NodeJS.ReadableStream): Promise<Buffer> {
  const chunks: Buffer[] = []

  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
  }

  return Buffer.concat(chunks)
}

function extractStoredZipEntries(zipBuffer: Buffer): Map<string, Buffer> {
  const entries = new Map<string, Buffer>()
  let offset = 0

  while (offset + 30 <= zipBuffer.length) {
    const signature = readUInt32(zipBuffer, offset)

    if (signature !== 0x04034b50) {
      break
    }

    const method = readUInt16(zipBuffer, offset + 8)
    const size = readUInt32(zipBuffer, offset + 18)
    const filenameLength = readUInt16(zipBuffer, offset + 26)
    const extraLength = readUInt16(zipBuffer, offset + 28)

    if (method !== 0) {
      throw new Error('Test parser expects stored zip entries only')
    }

    const filenameStart = offset + 30
    const filenameEnd = filenameStart + filenameLength
    const filename = zipBuffer.toString('utf8', filenameStart, filenameEnd)

    const contentStart = filenameEnd + extraLength
    const contentEnd = contentStart + size
    entries.set(filename, zipBuffer.subarray(contentStart, contentEnd))

    offset = contentEnd
  }

  return entries
}

describe('createZipArchiveStream', () => {
  it('creates a zip archive stream containing all provided entries', async () => {
    const archiveStream = createZipArchiveStream([
      {
        filename: 'Claim_1.edi',
        content: 'EDI-CONTENT-1'
      },
      {
        filename: 'nested/Claim_2.edi',
        content: Buffer.from('EDI-CONTENT-2')
      }
    ])

    const zipBuffer = await streamToBuffer(archiveStream)
    const entries = extractStoredZipEntries(zipBuffer)

    expect(entries.size).toBe(2)
    expect(entries.get('Claim_1.edi')?.toString()).toBe('EDI-CONTENT-1')
    expect(entries.get('nested/Claim_2.edi')?.toString()).toBe('EDI-CONTENT-2')
  })

  it('sanitizes parent traversal segments in zip entry paths', async () => {
    const archiveStream = createZipArchiveStream([
      {
        filename: '../../Claim_unsafe.edi',
        content: 'safe-content'
      }
    ])

    const zipBuffer = await streamToBuffer(archiveStream)
    const entries = extractStoredZipEntries(zipBuffer)

    expect(entries.has('Claim_unsafe.edi')).toBe(false)
    expect(entries.get('_/_/Claim_unsafe.edi')?.toString()).toBe('safe-content')
  })

  it('throws for empty entry collections', async () => {
    const archiveStream = createZipArchiveStream([])

    await expect(streamToBuffer(archiveStream)).rejects.toThrow(
      'Archive must include at least one entry'
    )
  })
})
