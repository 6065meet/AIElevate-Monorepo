export interface FileUploaderRef {
  /**
   * Validates the current file count against minFiles and maxFiles constraints
   * @returns true if validation passes, false otherwise
   */
  validate: () => boolean
  /**
   * Gets the current number of selected files
   */
  getFileCount: () => number
}
