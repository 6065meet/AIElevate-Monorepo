import {
  type Arguments,
  PlatformEnvironmentSchema,
  PresetNameSchema
} from '@/src/types'

/**
 * Parses CLI arguments used by the ecosystem build.
 *
 * Supported arguments:
 * - --env <dev|staging|test>
 * - --preset <default|local-es|cx|custom-*>
 */
export class ArgumentsHelper {
  parse(): Arguments {
    const envArg = this._getArgumentValue('--env') ?? 'dev'
    const presetArg = this._getArgumentValue('--preset') ?? 'default'

    return {
      env: PlatformEnvironmentSchema.parse(envArg),
      preset: PresetNameSchema.parse(presetArg)
    }
  }

  /**
   * Reads a CLI argument value from process.argv.
   * Supports both --arg value and --arg=value forms.
   */
  private _getArgumentValue(argumentName: string): string | undefined {
    const argumentWithEquals = process.argv.find(arg =>
      arg.startsWith(`${argumentName}=`)
    )

    if (argumentWithEquals) {
      return argumentWithEquals.split('=')[1]
    }

    const argumentIndex = process.argv.indexOf(argumentName)
    if (argumentIndex >= 0) {
      return process.argv[argumentIndex + 1]
    }

    return undefined
  }
}
