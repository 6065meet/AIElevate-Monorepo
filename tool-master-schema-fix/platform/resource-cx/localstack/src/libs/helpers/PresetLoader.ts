import { access, readdir } from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { match, P } from 'ts-pattern'
import { ZodError } from 'zod'
import type {
  Arguments,
  NodeServicePreset,
  Preset,
  PresetName,
  PythonServicePreset
} from '@/src/types'

type AvailablePreset = {
  name: string
  whenToUse: string
  description: string
}

type AvailablePresetList = {
  presets: AvailablePreset[]
  warnings: string[]
}

const presetNameColumnWidth = 18
const presetWhenToUseColumnWidth = 44
const presetDescriptionColumnWidth = 64

export interface PresetAccessor {
  platformEnvironment: Arguments['env']
  customer: Arguments['customer']
  getValue<K extends keyof Preset>(name: K, defaultValue?: Preset[K]): Preset[K]
  getUrl(servicePreset: NodeServicePreset | PythonServicePreset): string
}

/**
 * PresetLoader is responsible for loading and providing access to preset configurations.
 */
export class PresetLoader implements PresetAccessor {
  private constructor(
    public readonly platformEnvironment: Arguments['env'],
    public readonly customer: Arguments['customer'],
    public readonly name: Arguments['preset'],
    private readonly _presetConfiguration: Preset
  ) {}

  getValue<K extends keyof Preset>(name: K, defaultValue?: Preset[K]) {
    const value = this._presetConfiguration[name] ?? defaultValue

    if (!value) {
      throw new Error(
        `Preset variable "${String(name)}" is not defined in preset "${this.name}".`
      )
    }

    return value
  }

  /**
   * Return the url of a service.
   */
  getUrl(servicePreset: NodeServicePreset | PythonServicePreset): string {
    return match(servicePreset)
      .with(
        P.union({ enabled: 'local' }, { enabled: 'kubePortForward' }),
        ({ url }) => url
      )
      .otherwise(() => '')
  }

  /**
   * Initializes the PresetLoader by loading the preset configuration based on the provided arguments.
   */
  static async create(args: Arguments): Promise<PresetLoader> {
    const presetConfiguration = await PresetLoader._loadPreset(args.preset)
    return new PresetLoader(
      args.env,
      args.customer,
      args.preset,
      presetConfiguration
    )
  }

  /**
   * Loads a preset configuration by preset name.
   */
  private static async _loadPreset(presetName: PresetName): Promise<Preset> {
    const presetsDirPath = PresetLoader._getPresetsDirPath()
    const presetFilePath = path.resolve(presetsDirPath, `${presetName}.ts`)

    try {
      await access(presetFilePath)
    } catch {
      const availablePresets = await PresetLoader.getAvailablePresetHelp()

      throw new Error(
        `Preset "${presetName}" was not found in the \`src/presets\` directory.\n${availablePresets}`
      )
    }

    try {
      const module = await import(pathToFileURL(presetFilePath).href)
      return module.default as Preset
    } catch (error) {
      // Preserve Zod validation errors so the CLI can display them clearly
      if (error instanceof ZodError) {
        throw error
      }

      const err = error as NodeJS.ErrnoException

      if (err?.code === 'ERR_MODULE_NOT_FOUND') {
        const availablePresets = await PresetLoader.getAvailablePresetHelp()

        throw new Error(
          `Preset "${presetName}" was not found in the \`src/presets\` directory.\n${availablePresets}`
        )
      }

      throw new Error(`Failed to load preset "${presetName}": ${String(error)}`)
    }
  }

  static async getAvailablePresetHelp(): Promise<string> {
    const { presets, warnings } = await PresetLoader._listAvailablePresets()

    const presetHelp =
      presets.length === 0
        ? 'Available presets: none found.'
        : [
            'Available presets:',
            PresetLoader._formatAvailablePresetsTable(presets)
          ].join('\n')

    if (warnings.length === 0) {
      return presetHelp
    }

    return [
      presetHelp,
      'Preset warnings:',
      ...warnings.map(warning => `- ${warning}`)
    ].join('\n')
  }

  /**
   * Builds a deterministic ASCII table for preset discovery output.
   */
  private static _formatAvailablePresetsTable(
    presets: AvailablePreset[]
  ): string {
    const horizontalBorder = [
      '+',
      '-'.repeat(presetNameColumnWidth + 2),
      '+',
      '-'.repeat(presetWhenToUseColumnWidth + 2),
      '+',
      '-'.repeat(presetDescriptionColumnWidth + 2),
      '+'
    ].join('')
    const rows = [
      PresetLoader._formatPresetTableRow(
        'Preset',
        'When to use',
        'Description'
      ),
      horizontalBorder,
      ...presets.flatMap((preset, index) =>
        PresetLoader._formatPresetDescriptionRows(preset, {
          separator: index < presets.length - 1 ? horizontalBorder : undefined
        })
      )
    ]

    return [horizontalBorder, ...rows, horizontalBorder].join('\n')
  }

  /**
   * Keeps each preset name visible once while allowing long descriptions to wrap.
   */
  private static _formatPresetDescriptionRows(
    preset: AvailablePreset,
    options: { separator?: string } = {}
  ): string[] {
    const whenToUseLines = PresetLoader._wrapText(
      preset.whenToUse,
      presetWhenToUseColumnWidth
    )
    const descriptionLines = PresetLoader._wrapText(
      preset.description,
      presetDescriptionColumnWidth
    )
    const rowCount = Math.max(whenToUseLines.length, descriptionLines.length)

    const rows = Array.from({ length: rowCount }, (_, index) =>
      PresetLoader._formatPresetTableRow(
        index === 0 ? preset.name : '',
        whenToUseLines[index] ?? '',
        descriptionLines[index] ?? ''
      )
    )

    return options.separator ? [...rows, options.separator] : rows
  }

  private static _formatPresetTableRow(
    name: string,
    whenToUse: string,
    description: string
  ): string {
    return `| ${PresetLoader._formatTableCell(name, presetNameColumnWidth)} | ${PresetLoader._formatTableCell(whenToUse, presetWhenToUseColumnWidth)} | ${PresetLoader._formatTableCell(description, presetDescriptionColumnWidth)} |`
  }

  /**
   * Wraps descriptions by words so the CLI table remains readable in terminals.
   */
  private static _wrapText(text: string, width: number): string[] {
    const words = text.split(/\s+/).filter(Boolean)
    const lines: string[] = []
    let currentLine = ''

    for (const word of words) {
      const candidate = currentLine ? `${currentLine} ${word}` : word

      if (candidate.length <= width) {
        currentLine = candidate
        continue
      }

      if (currentLine) {
        lines.push(currentLine)
        currentLine = ''
      }

      if (word.length > width) {
        const chunks = PresetLoader._chunkText(word, width)
        lines.push(...chunks.slice(0, -1))
        currentLine = chunks.at(-1) ?? ''
        continue
      }

      currentLine = word
    }

    if (currentLine) {
      lines.push(currentLine)
    }

    return lines.length > 0 ? lines : ['']
  }

  private static _formatTableCell(text: string, width: number): string {
    return text.slice(0, width).padEnd(width)
  }

  /**
   * Splits unusually long words so a single token cannot break table columns.
   */
  private static _chunkText(text: string, width: number): string[] {
    const chunks: string[] = []

    for (let index = 0; index < text.length; index += width) {
      chunks.push(text.slice(index, index + width))
    }

    return chunks
  }

  private static _getPresetsDirPath(): string {
    return path.resolve(__dirname, '..', '..', 'presets')
  }

  private static async _listAvailablePresets(): Promise<AvailablePresetList> {
    const presetsDirPath = PresetLoader._getPresetsDirPath()

    try {
      const files = await readdir(presetsDirPath)

      const presetNames = files
        .filter(fileName => fileName.endsWith('.ts'))
        .filter(fileName => !fileName.endsWith('.d.ts'))
        .map(fileName => fileName.replace(/\.ts$/, ''))
        .sort((a, b) => a.localeCompare(b))

      const presets: AvailablePreset[] = []
      const warnings: string[] = []

      for (const name of presetNames) {
        try {
          const presetFilePath = path.resolve(presetsDirPath, `${name}.ts`)
          const module = await import(pathToFileURL(presetFilePath).href)
          const preset = module.default as Preset

          presets.push({
            name,
            whenToUse: preset.whenToUse,
            description: preset.description
          })
        } catch (error) {
          warnings.push(
            `Skipped preset "${name}" because it could not be loaded: ${error instanceof Error ? error.message : String(error)}`
          )
        }
      }

      return { presets, warnings }
    } catch {
      return { presets: [], warnings: [] }
    }
  }
}
