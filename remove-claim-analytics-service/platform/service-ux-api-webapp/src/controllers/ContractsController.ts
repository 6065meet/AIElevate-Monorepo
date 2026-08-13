import fs from 'node:fs'
import path from 'node:path'
import busboy from 'busboy'
import type { Request } from 'express'
import { v4 as uuidv4 } from 'uuid'
import {
  getExceptionMessage,
  ValidationError
} from '@/library-common-resources/errors/exceptions'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'

// Progress tracking types only used here. No need to have them in common resources
interface UploadProgress {
  fileId: string
  receivedBytes: number
  totalBytes: number
  status: 'uploading' | 'uploaded' | 'error'
  uploadedAt?: string
  error?: string
}

interface UploadResult {
  fileId: string
  size: number
  status: 'uploaded'
  uploadedAt: string
}

export class ContractsController extends BaseEnvironment {
  private readonly FILES_FOLDER = './files'
  private readonly PROGRESS_UPDATE_INTERVAL = 500 // Update every 500ms
  private readonly PROGRESS_UPDATE_BYTES = 100 * 1024 // Or every 100KB

  constructor(environment: any) {
    super(environment)
    this._initializeFilesDirectory()
  }

  /**
   * Get the filename for a contract CSV file
   */
  getContractFilename(fileId: string): string {
    this._validateFileUUID(fileId)
    return `${fileId}.csv`
  }

  /**
   * Get the file path for a contract CSV file
   */
  getContractFilePath(fileId: string): string {
    this._validateFileUUID(fileId)
    return path.join(this.FILES_FOLDER, this.getContractFilename(fileId))
  }

  /**
   * Write progress data to file
   */
  async writeProgress(data: UploadProgress): Promise<void> {
    // Ensure files directory exists
    await fs.promises.mkdir(this.FILES_FOLDER, { recursive: true })

    const progressPath = this._getProgressFilePath(data.fileId)

    // Write directly to progress file
    await fs.promises.writeFile(progressPath, JSON.stringify(data), 'utf-8')
  }

  /**
   * Read progress data from file
   */
  async readProgress(contractId: string): Promise<UploadProgress | null> {
    const progressPath = this._getProgressFilePath(contractId)

    try {
      const content = await fs.promises.readFile(progressPath, 'utf-8')
      return JSON.parse(content) as UploadProgress
    } catch (error) {
      // File doesn't exist or is invalid
      return null
    }
  }

  /**
   * Delete progress file
   */
  async deleteProgress(fileId: string): Promise<void> {
    const progressPath = this._getProgressFilePath(fileId)

    try {
      await fs.promises.unlink(progressPath)
    } catch (error) {
      // File doesn't exist, ignore
    }
  }

  /**
   * Handle contract file upload with progress tracking
   * Sends contract file to chargemaster processing workflow after upload
   */
  async uploadContractFileAndSendToProcessing(
    req: Request,
    totalBytes: number,
    requestId?: string,
    userId?: string
  ): Promise<UploadResult> {
    const fileId = uuidv4().toString()
    const filePath = this.getContractFilePath(fileId)

    let receivedBytes = 0
    let lastProgressUpdate = Date.now()

    // Initialize progress tracking
    await this.writeProgress({
      fileId,
      receivedBytes: 0,
      totalBytes,
      status: 'uploading'
    })

    try {
      // Parse multipart/form-data using busboy
      await new Promise<void>((resolve, reject) => {
        const bb = busboy({ headers: req.headers })
        let fileProcessed = false

        bb.on('file', (name, file, info) => {
          fileProcessed = true

          // Create write stream to save file
          const writeStream = fs.createWriteStream(filePath)

          file.on('data', async (chunk: Buffer) => {
            receivedBytes += chunk.length
            writeStream.write(chunk)

            // Throttle progress updates
            const now = Date.now()
            const timeSinceLastUpdate = now - lastProgressUpdate
            const bytesSinceLastUpdate =
              receivedBytes % this.PROGRESS_UPDATE_BYTES

            if (
              timeSinceLastUpdate >= this.PROGRESS_UPDATE_INTERVAL ||
              bytesSinceLastUpdate < chunk.length
            ) {
              lastProgressUpdate = now
              await this.writeProgress({
                fileId,
                receivedBytes,
                totalBytes,
                status: 'uploading'
              }).catch(() => {
                // Ignore write errors during streaming
              })
            }
          })

          file.on('end', () => {
            writeStream.end()
          })

          writeStream.on('finish', () => {
            resolve()
          })

          writeStream.on('error', reject)
          file.on('error', reject)
        })

        bb.on('error', reject)

        bb.on('close', () => {
          if (!fileProcessed) {
            reject(new Error('No file found in multipart upload'))
          }
        })

        req.pipe(bb)
      })

      // Write final progress before cleanup
      const uploadedAt = new Date().toISOString()
      await this.writeProgress({
        fileId,
        receivedBytes,
        totalBytes,
        status: 'uploaded',
        uploadedAt
      })

      // Trigger chargemaster processing workflow
      const filename = this.getContractFilename(fileId)
      await this.environment.dataService
        .chargemasterProcessing(filename, fileId, requestId, userId)
        .catch(error => {
          this.logger.error({
            message: 'Failed to trigger chargemaster workflow after upload',
            requestId: requestId || 'unknown',
            userId: userId || 'unknown',
            metadata: {
              fileId,
              filename,
              error: getExceptionMessage(error)
            }
          })

          throw error
        })

      // Give SSE clients a moment to read final status before cleanup
      setTimeout(() => {
        this.deleteProgress(fileId).catch(() => {
          // Ignore cleanup errors
        })
      }, 2000)

      return {
        fileId: fileId,
        size: receivedBytes,
        status: 'uploaded',
        uploadedAt
      } satisfies UploadResult
    } catch (error) {
      // Write error status
      await this.writeProgress({
        fileId,
        receivedBytes,
        totalBytes,
        status: 'error',
        error: getExceptionMessage(error)
      })

      // Clean up partially written file
      try {
        await fs.promises.unlink(filePath)
        this.logger.info({
          message: 'Cleaned up partially uploaded file after error',
          requestId: requestId || 'unknown',
          userId: userId || 'unknown',
          metadata: {
            fileId,
            filePath
          }
        })
      } catch (unlinkError) {
        // File may not exist or already deleted, ignore
        this.logger.warn({
          message: 'Failed to clean up partially uploaded file',
          requestId: requestId || 'unknown',
          userId: userId || 'unknown',
          metadata: {
            fileId,
            filePath,
            error: getExceptionMessage(unlinkError)
          }
        })
      }

      // Give SSE clients a moment to read final status before cleanup
      setTimeout(() => {
        this.deleteProgress(fileId).catch(() => {
          // Ignore cleanup errors
        })
      }, 2000)

      throw error
    }
  }

  /**
   * PRIVATE
   */

  /**
   * Initialize files directory if it doesn't exist
   * Only in local env as files folder is a persistent volume in other environments
   */
  private _initializeFilesDirectory(): void {
    if (this.appConfig?.nodeEnv === 'local') {
      fs.mkdirSync(this.FILES_FOLDER, { recursive: true })
    }
  }

  /**
   * Validate file UUID format to prevent path traversal attacks
   */
  private _validateFileUUID(fileId: string): void {
    // Verify the fileId is a valid UUID format
    const uuidPattern =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

    if (!uuidPattern.test(fileId)) {
      throw new ValidationError('Invalid file ID format. Must be a valid UUID.')
    }
  }

  /**
   * Get the file path for a progress tracking file
   */
  private _getProgressFilePath(fileId: string): string {
    this._validateFileUUID(fileId)
    return path.join(this.FILES_FOLDER, `${fileId}.progress`)
  }
}
