export interface FileUploaderRef {
  /**
   * Validates the current file count against minFiles and maxFiles
   * constraints, returning true if validation passes
   */
  validate: () => boolean
  /**
   * Gets the current number of selected files
   */
  getFileCount: () => number
}
