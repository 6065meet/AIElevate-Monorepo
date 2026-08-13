/**
 * Types related to process options that can be specified in presets and start options builders
 */
export type ProcessOptions = {
  cwd?: string
  args?: string[]
}

/**
 * Factory that receives computed replica ports and returns process options.
 */
export type ProcessOptionsFactory<TProcessOptions extends ProcessOptions> = (
  port: string,
  debugPort?: string
) => TProcessOptions

/**
 * Type representing a preset with optional process options.
 */
export type PresetWithOptionalProcessOptions<
  TProcessOptions extends ProcessOptions
> =
  | {
      enabled: false
    }
  | {
      enabled: string
      processOptions?: TProcessOptions
      processOptionsFactory?: ProcessOptionsFactory<TProcessOptions>
    }
