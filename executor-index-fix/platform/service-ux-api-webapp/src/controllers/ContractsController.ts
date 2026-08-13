import fs from 'node:fs'
import path from 'node:path'
import busboy from 'busboy'
import type { Request } from 'express'
import {
  getExceptionMessage,
  ValidationError
} from '@/library-common-resources/errors/exceptions'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'

// Progress tracking types only used here. No need to have them in common resources
interface UploadProgress {
  contractId: string
  receivedBytes: number
  totalBytes: number
  status: 'uploading' | 'uploaded' | 'error'
  uploadedAt?: string
  error?: string
}

interface UploadResult {
  contractId: string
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
    this.initializeFilesDirectory()
  }

  /**
   * Initialize files directory if it doesn't exist
   * Only in local env as files folder is a persistent volume in other environments
   */
  private initializeFilesDirectory(): void {
    if (this.appConfig?.nodeEnv === 'local') {
      fs.mkdirSync(this.FILES_FOLDER, { recursive: true })
    }
  }

  /**
   * Validate contract ID format to prevent path traversal attacks
   * Allows only alphanumeric characters, hyphens, and underscores
   */
  private validateContractId(contractId: string): void {
    // Allow only alphanumeric, hyphens, and underscores
    const validPattern = /^[a-zA-Z0-9_-]+$/

    if (!validPattern.test(contractId)) {
      throw new ValidationError(
        'Invalid contract ID format. Only alphanumeric characters, hyphens, and underscores are allowed.'
      )
    }

    // Also check length to prevent extremely long IDs
    if (contractId.length > 100) {
      throw new ValidationError(
        'Contract ID exceeds maximum length of 100 characters'
      )
    }
  }

  /**
   * Get the file path for a contract CSV file
   */
  getContractFilePath(contractId: string): string {
    this.validateContractId(contractId)
    return path.join(this.FILES_FOLDER, `${contractId}.csv`)
  }

  /**
   * Get the file path for a progress tracking file
   */
  private getProgressFilePath(contractId: string): string {
    this.validateContractId(contractId)
    return path.join(this.FILES_FOLDER, `${contractId}.progress`)
  }

  /**
   * Write progress data to file
   */
  async writeProgress(data: UploadProgress): Promise<void> {
    // Ensure files directory exists
    await fs.promises.mkdir(this.FILES_FOLDER, { recursive: true })

    const progressPath = this.getProgressFilePath(data.contractId)

    // Write directly to progress file
    await fs.promises.writeFile(progressPath, JSON.stringify(data), 'utf-8')
  }

  /**
   * Read progress data from file
   */
  async readProgress(contractId: string): Promise<UploadProgress | null> {
    const progressPath = this.getProgressFilePath(contractId)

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
  async deleteProgress(contractId: string): Promise<void> {
    const progressPath = this.getProgressFilePath(contractId)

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
    contractId: string,
    totalBytes: number,
    requestId?: string,
    userId?: string
  ): Promise<UploadResult> {
    const filePath = this.getContractFilePath(contractId)

    let receivedBytes = 0
    let lastProgressUpdate = Date.now()

    // Initialize progress tracking
    await this.writeProgress({
      contractId,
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
                contractId,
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
        contractId,
        receivedBytes,
        totalBytes,
        status: 'uploaded',
        uploadedAt
      })

      //   // COMMENTING OUT UNTIL CHARGEMASTER PROCESSING IS READY
      //   // Trigger chargemaster processing workflow (fire-and-forget)
      //   const absolutePath = path.resolve(filePath)
      //   this.environment.dataService
      //     .chargemasterProcessing(absolutePath, contractId, requestId, userId)
      //     .catch(error => {
      //       this.logger.error({
      //         message: 'Failed to trigger chargemaster workflow after upload',
      //         requestId: requestId || 'unknown',
      //         userId: userId || 'unknown',
      //         metadata: {
      //           contractId,
      //           absolutePath,
      //           error: getExceptionMessage(error)
      //         }
      //       })
      //     })

      // Give SSE clients a moment to read final status before cleanup
      setTimeout(() => {
        this.deleteProgress(contractId).catch(() => {
          // Ignore cleanup errors
        })
      }, 2000)

      return {
        contractId,
        size: receivedBytes,
        status: 'uploaded',
        uploadedAt
      }
    } catch (error) {
      // Write error status
      await this.writeProgress({
        contractId,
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
            contractId,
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
            contractId,
            filePath,
            error: getExceptionMessage(unlinkError)
          }
        })
      }

      throw error
    }
  }
}
