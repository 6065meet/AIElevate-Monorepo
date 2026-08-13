import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { match, P } from 'ts-pattern'
import {
  type Arguments,
  DefaultPresetName,
  type NodeServicePreset,
  type Preset,
  type PresetName,
  type PythonServicePreset
} from '@/src/types'

/**
 * PresetLoader is responsible for loading and providing access to preset configurations.
 */
export class PresetLoader {
  private constructor(
    public readonly platformEnvironment: Arguments['env'],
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
    return new PresetLoader(args.env, args.preset, presetConfiguration)
  }

  /**
   * Loads a preset configuration by preset name.
   */
  private static async _loadPreset(presetName: PresetName): Promise<Preset> {
    try {
      const presetFilePath = path.resolve(
        __dirname,
        '..',
        '..',
        'presets',
        `${presetName}.ts`
      )
      const module = await import(pathToFileURL(presetFilePath).href)
      return module.default as Preset
    } catch (error) {
      const err = error as NodeJS.ErrnoException

      if (err?.code === 'ERR_MODULE_NOT_FOUND') {
        throw new Error(
          `Preset "${presetName}" was not found in the \`src/presets\` directory.\nAvailable presets: ${DefaultPresetName.options.join(', ')} or custom-<name>.`
        )
      }

      throw new Error(`Failed to load preset "${presetName}": ${String(error)}`)
    }
  }
}
