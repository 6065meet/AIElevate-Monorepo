import { Button, ErrorMessage } from '@ailevate/design-system'
import { UploadIcon } from 'lucide-react'
import {
  type ReactNode,
  useCallback,
  useImperativeHandle,
  useState
} from 'react'
import {
  type FileDropItem,
  FileTrigger,
  type FileTriggerProps,
  Text
} from 'react-aria-components'
import { isDefined } from '@/library-common-resources/utils/predicates'
import { DropZone } from '../dropzone'
import { FileUploaderErrorType, FileUploaderLang } from './FileUploaderLang'
import type { FileUploaderRef } from './types'

interface FileUploaderProps
  extends Omit<FileTriggerProps, 'children' | 'lang'> {
  uploadIcon?: ReactNode
  onValidationError?: (error: string) => void
  errorHandlingMode?: 'text' | 'none'
  isInvalid?: boolean
  minFiles?: number
  maxFiles?: number
  lang?: FileUploaderLang
  ref?: React.Ref<FileUploaderRef>
}

export function FileUploader({
  uploadIcon = <UploadIcon size={20} />,
  onSelect,
  allowsMultiple: inputAllowsMultiple,
  acceptedFileTypes,
  defaultCamera,
  acceptDirectory,
  onValidationError,
  errorHandlingMode = 'text',
  isInvalid = false,
  minFiles: inputMinFiles,
  maxFiles: inputMaxFiles,
  lang = new FileUploaderLang(),
  ref,
  ...fileTriggerProps
}: FileUploaderProps) {
  let minFiles = inputMinFiles ?? 0
  if (minFiles < 0) {
    console.error(
      `FileUploader: minFiles (${minFiles}) cannot be negative. Using minFiles = 0 instead.`
    )
    minFiles = 0
  }

  // Validate and sanitize maxFiles if it's less than minFiles
  let maxFiles = inputAllowsMultiple ? inputMaxFiles : 1
  if (isDefined(maxFiles) && maxFiles < 0) {
    console.error(
      `FileUploader: maxFiles (${maxFiles}) cannot be negative. Using maxFiles = undefined (no limit) instead.`
    )
    maxFiles = undefined
  }
  if (
    isDefined(inputMaxFiles) &&
    isDefined(minFiles) &&
    inputMaxFiles < minFiles
  ) {
    console.error(
      `FileUploader: maxFiles (${inputMaxFiles}) is less than minFiles (${minFiles}). Using maxFiles = minFiles (${minFiles}) to prevent invalid state.`
    )
    maxFiles = minFiles
  }
  let allowsMultiple = inputAllowsMultiple ?? false
  if (allowsMultiple && isDefined(inputMaxFiles) && inputMaxFiles <= 1) {
    console.warn(
      `FileUploader: allowsMultiple is true but maxFiles is ${inputMaxFiles}. allowMultiple will be treated as false.`
    )
    allowsMultiple = false
  }

  const [files, setFiles] = useState<string>()
  const [fileCount, setFileCount] = useState<number>(0)
  const [error, setError] = useState<ReactNode>()

  const buttonText =
    typeof lang.selectFilesText === 'function'
      ? lang.selectFilesText({ allowsMultiple, maxFiles: maxFiles })
      : lang.selectFilesText

  const instructionsText =
    typeof lang.instructionsText === 'function'
      ? lang.instructionsText({
          allowsMultiple,
          maxFiles: maxFiles,
          minFiles,
          acceptedFileTypes
        })
      : lang.instructionsText

  /**
   * Helper function to get error message with consistent parameters.
   * Uses current fileCount by default, but can be overridden with fileCountOverride
   * when validating a different count (e.g., during file processing).
   */
  const getErrorMessage = useCallback(
    (overrides: {
      errorType: FileUploaderErrorType
      fileCountOverride?: number
      invalidFileNames?: string[]
    }): ReactNode => {
      const { fileCountOverride, ...restOverrides } = overrides
      const params = {
        minFiles,
        maxFiles,
        acceptedFileTypes,
        allowsMultiple,
        selectedFileCount: fileCountOverride ?? fileCount,
        invalidFileNames: undefined,
        ...restOverrides
      }

      if (typeof lang.errorMessage === 'function') {
        const customMessage = lang.errorMessage(params)
        // If custom error message returns undefined, fall back to default
        if (customMessage !== undefined) {
          return customMessage
        }
        // Fall back to default error message
        const defaultLang = new FileUploaderLang()
        return typeof defaultLang.errorMessage === 'function'
          ? defaultLang.errorMessage(params)
          : defaultLang.errorMessage
      }

      return lang.errorMessage
    },
    [minFiles, maxFiles, acceptedFileTypes, allowsMultiple, fileCount, lang]
  )

  const validateFileCount = useCallback(
    (count: number): boolean => {
      // Check minimum files
      if (isDefined(minFiles) && count < minFiles) {
        const resolvedErrorMsg = getErrorMessage({
          errorType: FileUploaderErrorType.MinFiles,
          fileCountOverride: count
        })

        const errorStr =
          typeof resolvedErrorMsg === 'string'
            ? resolvedErrorMsg
            : `At least ${minFiles} file${minFiles !== 1 ? 's' : ''} ${minFiles !== 1 ? 'are' : 'is'} required`

        setError(resolvedErrorMsg)
        onValidationError?.(errorStr)
        return false
      }

      // Check maximum files
      if (isDefined(maxFiles) && count > maxFiles) {
        const resolvedErrorMsg = getErrorMessage({
          errorType: FileUploaderErrorType.MaxFiles,
          fileCountOverride: count
        })

        const errorStr =
          typeof resolvedErrorMsg === 'string'
            ? resolvedErrorMsg
            : `Maximum ${maxFiles} file${maxFiles !== 1 ? 's' : ''} allowed`

        setError(resolvedErrorMsg)
        onValidationError?.(errorStr)
        return false
      }

      // Clear any previous min/max errors
      setError(undefined)
      return true
    },
    [minFiles, maxFiles, getErrorMessage, onValidationError]
  )

  useImperativeHandle(
    ref,
    () => ({
      validate: (): boolean => {
        return validateFileCount(fileCount)
      },
      getFileCount: (): number => {
        return fileCount
      }
    }),
    [fileCount, validateFileCount]
  )

  const validateFileType = (file: File): boolean => {
    if (!acceptedFileTypes || acceptedFileTypes.length === 0) {
      return true
    }

    // Check if the file type matches any of the accepted types
    return acceptedFileTypes.some(acceptedType => {
      // Handle exact MIME type matches
      if (file.type === acceptedType) {
        return true
      }
      // Handle wildcard MIME types (e.g., "image/*")
      if (acceptedType.endsWith('/*')) {
        const category = acceptedType.split('/')[0]
        return file.type.startsWith(`${category}/`)
      }
      // Handle file extension matches (e.g., ".pdf")
      if (acceptedType.startsWith('.')) {
        return file.name.toLowerCase().endsWith(acceptedType.toLowerCase())
      }
      return false
    })
  }

  const processFiles = (fileList: FileList | File[]): FileList | null => {
    const filesArray = Array.from(fileList)

    // Validate file count
    if (!allowsMultiple && filesArray.length > 1) {
      const errorMsg = getErrorMessage({
        errorType: FileUploaderErrorType.MultipleFiles,
        fileCountOverride: filesArray.length
      })
      const errorStr =
        typeof errorMsg === 'string' ? errorMsg : 'Only one file is allowed'
      setError(errorMsg)
      onValidationError?.(errorStr)
      return null
    }

    // Take only the first file if not allowing multiple
    const filesToProcess = allowsMultiple ? filesArray : filesArray.slice(0, 1)

    // Validate file types
    const invalidFiles = filesToProcess.filter(file => !validateFileType(file))
    if (invalidFiles.length > 0) {
      const invalidFileNames = invalidFiles.map(f => f.name)

      const errorMsg = getErrorMessage({
        errorType: FileUploaderErrorType.InvalidFileType,
        fileCountOverride: filesToProcess.length,
        invalidFileNames
      })

      const errorStr =
        typeof errorMsg === 'string'
          ? errorMsg
          : `Invalid file type(s): ${invalidFileNames.join(', ')}`

      setError(errorMsg)
      onValidationError?.(errorStr)
      return null
    }

    // Clear any previous errors
    setError(undefined)

    // Create a new FileList-like object with the processed files
    const dataTransfer = new DataTransfer()
    filesToProcess.forEach(file => dataTransfer.items.add(file))
    return dataTransfer.files
  }

  const handleSelect = (fileList: FileList | null) => {
    if (!fileList) {
      setFileCount(0)
      setFiles(undefined)
      onSelect?.(fileList)
      return
    }

    const validatedFiles = processFiles(fileList)
    if (validatedFiles) {
      const filenames = Array.from(validatedFiles).map(file => file.name)
      setFiles(filenames.join(', '))
      setFileCount(validatedFiles.length)
      onSelect?.(validatedFiles)
    } else {
      setFiles(undefined)
      setFileCount(0)
    }
  }

  const handleDrop = async (e: {
    items: Array<FileDropItem | { kind: string }>
  }) => {
    const fileItems = e.items.filter(
      (item): item is FileDropItem => item.kind === 'file'
    )

    if (fileItems.length === 0) {
      return
    }

    // Convert dropped items to File objects
    const filePromises = fileItems.map(item => item.getFile())
    const droppedFiles = await Promise.all(filePromises)

    const validatedFiles = processFiles(droppedFiles)
    if (validatedFiles) {
      const filenames = Array.from(validatedFiles).map(file => file.name)
      setFiles(filenames.join(', '))
      setFileCount(validatedFiles.length)
      onSelect?.(validatedFiles)
    } else {
      setFiles(undefined)
      setFileCount(0)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <DropZone
        onDrop={handleDrop}
        getDropOperation={() => (allowsMultiple ? 'copy' : 'move')}
      >
        <Text slot="instructions" style={{ display: 'block' }}>
          {instructionsText}
        </Text>
        <FileTrigger
          allowsMultiple={allowsMultiple}
          acceptedFileTypes={acceptedFileTypes}
          defaultCamera={defaultCamera}
          acceptDirectory={acceptDirectory}
          onSelect={handleSelect}
          {...fileTriggerProps}
        >
          <Button variant="outline" iconBefore={uploadIcon}>
            {buttonText}
          </Button>
        </FileTrigger>
        <Text slot="files" style={{ display: 'block' }}>
          {files}
        </Text>
      </DropZone>
      {errorHandlingMode === 'text' && (
        <ErrorMessage isInvalid={isInvalid || !!error}>
          {isInvalid
            ? getErrorMessage({
                errorType: FileUploaderErrorType.Generic
              })
            : error}
        </ErrorMessage>
      )}
    </div>
  )
}
