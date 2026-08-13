import { UploadIcon } from 'lucide-react'
import {
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  useState
} from 'react'
import {
  type FileDropItem,
  FileTrigger,
  type FileTriggerProps,
  Text
} from 'react-aria-components'
import { isDefined } from '@/library-common-resources/utils/predicates'
import { Button, ErrorMessage } from '@/service-design-system'
import { DropZone } from '../dropzone'
import { FileInfo } from './FileInfo'
import { FileUploaderErrorType, FileUploaderLang } from './FileUploaderLang'
import type { FileUploaderRef } from './types'

interface FileWithId {
  file: File
  id: string
}

/**
 * FileUploader component props.
 *
 * @remarks
 * This component supports both **controlled** and **uncontrolled** modes for managing selected files:
 *
 * **Uncontrolled Mode (Default)**
 * - The component manages its own internal state for selected files
 * - Simply use the component without passing `selectedFiles` or `onSelectedFilesChange`
 * - Access files via the `ref` or through the `onSelect` callback
 *
 * @example
 * ```tsx
 * // Uncontrolled mode - component manages its own state
 * <FileUploader
 *   acceptedFileTypes={['image/*']}
 *   allowsMultiple
 *   onSelect={(files) => console.log('Files selected:', files)}
 * />
 * ```
 *
 * **Controlled Mode**
 * - The parent component manages the file state
 * - Pass both `selectedFiles` AND `onSelectedFilesChange` props
 * - The parent is responsible for updating the file list through `onSelectedFilesChange`
 * - Useful when you need to synchronize file state with other components or perform custom validation
 *
 * @example
 * ```tsx
 * // Controlled mode - parent manages state
 * function MyComponent() {
 *   const [files, setFiles] = useState<File[]>([])
 *
 *   return (
 *     <FileUploader
 *       selectedFiles={files}
 *       onSelectedFilesChange={setFiles}
 *       acceptedFileTypes={['application/pdf']}
 *     />
 *   )
 * }
 * ```
 *
 * @important
 * When using controlled mode, BOTH `selectedFiles` and `onSelectedFilesChange` must be provided.
 * Providing only `selectedFiles` without `onSelectedFilesChange` will result in a console error
 * and the component will not function properly.
 */
interface FileUploaderProps
  extends Omit<FileTriggerProps, 'children' | 'lang'> {
  uploadIcon?: ReactNode
  onValidationError?: (error: string) => void
  errorHandlingMode?: 'text' | 'none'
  isInvalid?: boolean
  isDisabled?: boolean
  minFiles?: number
  maxFiles?: number
  lang?: FileUploaderLang
  ref?: React.Ref<FileUploaderRef>
  /**
   * The currently selected files (for controlled mode).
   *
   * @remarks
   * When provided, the component operates in **controlled mode**, meaning the parent component
   * manages the file state. You MUST also provide `onSelectedFilesChange` to update the file list.
   *
   * Leave this undefined to use **uncontrolled mode** where the component manages its own state.
   *
   * @example
   * ```tsx
   * const [files, setFiles] = useState<File[]>([])
   * <FileUploader selectedFiles={files} onSelectedFilesChange={setFiles} />
   * ```
   */
  selectedFiles?: File[]
  /**
   * Callback fired when the selected files change (for controlled mode).
   *
   * @remarks
   * This callback is required when using controlled mode (when `selectedFiles` is provided).
   * The parent component should update its state in response to this callback.
   *
   * In uncontrolled mode, this callback is optional and can be used to observe file changes
   * without taking control of the state management.
   *
   * @param files - The new array of selected files
   *
   * @example
   * ```tsx
   * // Controlled mode
   * <FileUploader
   *   selectedFiles={files}
   *   onSelectedFilesChange={(newFiles) => {
   *     setFiles(newFiles)
   *     // Perform additional logic like validation or side effects
   *   }}
   * />
   * ```
   */
  onSelectedFilesChange?: (files: File[]) => void
}

/**
 * A flexible file upload component with drag-and-drop support.
 *
 * @remarks
 * FileUploader provides a user-friendly interface for file selection with support for:
 * - Drag-and-drop file uploads
 * - Click-to-browse file selection
 * - File type filtering
 * - Min/max file count validation
 * - Both controlled and uncontrolled state management modes
 *
 * The component can operate in two modes:
 *
 * **Uncontrolled Mode (Default)**: Component manages file state internally
 * - Best for simple use cases where you just need to upload files
 * - Use `onSelect` callback or `ref` to access selected files
 *
 * **Controlled Mode**: Parent component manages file state
 * - Best when you need to synchronize files with other state or perform custom operations
 * - Requires both `selectedFiles` and `onSelectedFilesChange` props
 *
 * @example
 * ```tsx
 * // Uncontrolled mode with validation
 * <FileUploader
 *   allowsMultiple
 *   acceptedFileTypes={['image/png', 'image/jpeg']}
 *   maxFiles={5}
 *   minFiles={1}
 *   onSelect={(files) => uploadFiles(files)}
 *   onValidationError={(error) => console.error(error)}
 * />
 *
 * // Controlled mode with state management
 * function MyComponent() {
 *   const [files, setFiles] = useState<File[]>([])
 *
 *   const handleFilesChange = (newFiles: File[]) => {
 *     // Custom validation or processing
 *     setFiles(newFiles)
 *   }
 *
 *   return (
 *     <FileUploader
 *       selectedFiles={files}
 *       onSelectedFilesChange={handleFilesChange}
 *       acceptedFileTypes={['application/pdf']}
 *     />
 *   )
 * }
 * ```
 */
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
  isDisabled = false,
  minFiles: inputMinFiles,
  maxFiles: inputMaxFiles,
  lang = new FileUploaderLang(),
  ref,
  selectedFiles: controlledFiles,
  onSelectedFilesChange,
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

  // Support controlled and uncontrolled modes
  const isControlled = controlledFiles !== undefined
  const [internalFiles, setInternalFiles] = useState<File[]>([])
  const files = isControlled ? controlledFiles : internalFiles

  // Validate that onSelectedFilesChange is provided when in controlled mode
  useEffect(() => {
    if (isControlled && !onSelectedFilesChange) {
      console.error(
        'FileUploader: selectedFiles is provided (controlled mode) but onSelectedFilesChange is not. ' +
          'The component will not be able to update the files. ' +
          'Please provide onSelectedFilesChange to handle file changes, or remove selectedFiles to use uncontrolled mode.'
      )
    }
  }, [isControlled, onSelectedFilesChange])

  // Track files with unique IDs for stable React keys
  const [filesWithIds, setFilesWithIds] = useState<FileWithId[]>([])
  const componentId = useId()
  const fileIdCounter = useRef(0)

  const generateFileId = useCallback((): string => {
    return `${componentId}-file-${fileIdCounter.current++}`
  }, [componentId])

  const setFiles = useCallback(
    (newFiles: File[]) => {
      if (!isControlled) {
        setInternalFiles(newFiles)
      }
      onSelectedFilesChange?.(newFiles)

      // Update filesWithIds, preserving IDs for existing files
      setFilesWithIds(prevFilesWithIds => {
        const newFilesWithIds = newFiles.map((file, index) => {
          // Try to find if this file already has an ID
          const existingFileWithId = prevFilesWithIds.find(
            fwi => fwi.file === file
          )
          return existingFileWithId || { file, id: generateFileId() }
        })
        return newFilesWithIds
      })
    },
    [isControlled, onSelectedFilesChange, generateFileId]
  )

  // Synchronize filesWithIds with files array when in controlled mode
  // This ensures filesWithIds stays in sync when parent updates selectedFiles
  useEffect(() => {
    if (isControlled) {
      setFilesWithIds(prev => {
        const newFilesWithIds = files.map(file => {
          const existing = prev.find(fwi => fwi.file === file)
          return existing || { file, id: generateFileId() }
        })
        return newFilesWithIds
      })
    }
  }, [files, isControlled, generateFileId])

  // Derive fileCount from files.length instead of maintaining separate state
  const fileCount = files.length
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

  const selectedFilesLabelText =
    typeof lang.selectedFilesLabelText === 'function'
      ? lang.selectedFilesLabelText({
          fileCount,
          allowsMultiple
        })
      : lang.selectedFilesLabelText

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
    if (isDisabled) {
      return
    }

    if (!fileList) {
      setFiles([])
      onSelect?.(fileList)
      return
    }

    const validatedFiles = processFiles(fileList)
    if (validatedFiles) {
      const filesArray = Array.from(validatedFiles)
      setFiles(filesArray)
      onSelect?.(validatedFiles)
    } else {
      setFiles([])
    }
  }

  const handleDrop = async (e: {
    items: Array<FileDropItem | { kind: string }>
  }) => {
    if (isDisabled) {
      return
    }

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
      const filesArray = Array.from(validatedFiles)
      setFiles(filesArray)
      onSelect?.(validatedFiles)
    } else {
      setFiles([])
    }
  }

  const handleRemoveFile = (index: number) => {
    if (isDisabled) {
      return
    }

    const newFiles = files.filter((_, i) => i !== index)
    setFiles(newFiles)

    // Create a new FileList from remaining files
    const dataTransfer = new DataTransfer()
    newFiles.forEach(file => dataTransfer.items.add(file))
    onSelect?.(dataTransfer.files)
  }

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return `${Math.round((bytes / k ** i) * 100) / 100} ${sizes[i]}`
  }

  const shouldHideDropzone = !allowsMultiple && files.length > 0

  return (
    <div className="flex flex-col gap-4">
      {!shouldHideDropzone && (
        <DropZone
          onDrop={handleDrop}
          getDropOperation={() => (allowsMultiple ? 'copy' : 'move')}
          isDisabled={isDisabled}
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
            <Button
              variant="outline"
              iconBefore={uploadIcon}
              isDisabled={isDisabled}
            >
              {buttonText}
            </Button>
          </FileTrigger>
        </DropZone>
      )}

      {files.length > 0 && (
        <section
          className="flex flex-col gap-2"
          aria-labelledby="selected-files-heading"
        >
          <h3 id="selected-files-heading" className="text-sm font-medium">
            {selectedFilesLabelText}
          </h3>
          {filesWithIds.map((fileWithId, index) => (
            <FileInfo
              key={fileWithId.id}
              fileName={fileWithId.file.name}
              fileSize={formatFileSize(fileWithId.file.size)}
              onRemove={() => handleRemoveFile(index)}
              removeButtonAriaLabel={lang.removeButtonAriaLabel}
              isRemovable={!isDisabled}
            />
          ))}
        </section>
      )}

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
