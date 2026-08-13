import type { ReactNode } from 'react'

export enum FileUploaderErrorType {
  MinFiles = 'minFiles',
  MaxFiles = 'maxFiles',
  InvalidFileType = 'invalidFileType',
  MultipleFiles = 'multipleFiles',
  Generic = 'generic'
}

export class FileUploaderLang {
  instructionsText?:
    | ReactNode
    | ((params: {
        allowsMultiple: boolean
        maxFiles?: number
        minFiles: number
        acceptedFileTypes?: readonly string[]
      }) => ReactNode) = undefined
  selectFilesText:
    | ReactNode
    | ((params: { allowsMultiple: boolean; maxFiles?: number }) => ReactNode) =
    (params: { allowsMultiple: boolean; maxFiles?: number }) => {
      const effectivelyAllowsMultiple =
        params.allowsMultiple && params.maxFiles !== 1
      return effectivelyAllowsMultiple ? 'Select files' : 'Select file'
    }
  selectedFilesLabelText:
    | ReactNode
    | ((params: { fileCount: number; allowsMultiple: boolean }) => ReactNode) =
    (params: { fileCount: number; allowsMultiple: boolean }) => {
      if (params.fileCount === 1) {
        return 'Selected file'
      }
      return `Selected files (${params.fileCount})`
    }
  removeButtonAriaLabel?: string | ((fileName: string) => string) = (
    fileName: string
  ) => `Remove ${fileName}`
  errorMessage:
    | ReactNode
    | ((params: {
        errorType: FileUploaderErrorType
        minFiles: number
        maxFiles?: number
        selectedFileCount: number
        acceptedFileTypes?: readonly string[]
        allowsMultiple: boolean
        invalidFileNames?: string[]
      }) => ReactNode) = (params: {
    errorType: FileUploaderErrorType
    minFiles: number
    maxFiles?: number
    selectedFileCount: number
    acceptedFileTypes?: readonly string[]
    allowsMultiple: boolean
    invalidFileNames?: string[]
  }) => {
    switch (params.errorType) {
      case FileUploaderErrorType.MinFiles: {
        // If only one file is allowed (either explicitly or implicitly)
        if (!params.allowsMultiple || params.maxFiles === 1) {
          const acceptedTypesStr = params.acceptedFileTypes?.length
            ? ` (${params.acceptedFileTypes.join(', ')})`
            : ''
          return `Please upload a file${acceptedTypesStr}`
        }
        return `At least ${params.minFiles} file${params.minFiles !== 1 ? 's' : ''} ${params.minFiles !== 1 ? 'are' : 'is'} required`
      }
      case FileUploaderErrorType.MaxFiles:
        return `Maximum ${params.maxFiles} file${params.maxFiles !== 1 ? 's' : ''} allowed`
      case FileUploaderErrorType.InvalidFileType: {
        const acceptedTypesStr =
          params.acceptedFileTypes?.join(', ') || 'unknown'
        return `Invalid file type(s): ${params.invalidFileNames?.join(', ')}. Accepted type(s): ${acceptedTypesStr}`
      }
      case FileUploaderErrorType.MultipleFiles:
        return 'Only one file is allowed'
      default:
        return 'An error occurred'
    }
  }

  constructor(overrides?: Partial<FileUploaderLang>) {
    if (overrides) {
      Object.assign(this, overrides)
    }
  }
}
