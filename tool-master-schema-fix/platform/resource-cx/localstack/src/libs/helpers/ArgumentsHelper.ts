import {
  type Arguments,
  PlatformEnvironmentSchema,
  PresetNameSchema
} from '@/src/types'

export class MissingRequiredArgumentsError extends Error {
  constructor(public readonly missingArguments: string[]) {
    super(
      `Missing required localstack argument(s): ${missingArguments.join(', ')}.`
    )
  }
}

/**
 * Parses CLI arguments used by the ecosystem build.
 *
 * Supported arguments:
 * - --env <dev|staging|test|prod>
 * - --customer <customer-name>
 * - --preset <preset-file-name>
 */
export class ArgumentsHelper {
  parse(cliArgs: string[] = process.argv.slice(2)): Arguments {
    const envArg = this._getArgumentValue('--env', cliArgs)
    const customerArg =
      this._getArgumentValue('--customer', cliArgs) ?? 'ailevate'
    const presetArg = this._getArgumentValue('--preset', cliArgs)
    const missingArguments = [
      ...(presetArg ? [] : ['--preset']),
      ...(envArg ? [] : ['--env'])
    ]

    if (!presetArg || !envArg) {
      throw new MissingRequiredArgumentsError(missingArguments)
    }

    return {
      env: PlatformEnvironmentSchema.parse(envArg),
      customer: customerArg,
      preset: PresetNameSchema.parse(presetArg)
    }
  }

  /**
   * Reads a CLI argument value from process.argv.
   * Supports both --arg value and --arg=value forms.
   */
  private _getArgumentValue(
    argumentName: string,
    cliArgs: string[]
  ): string | undefined {
    const argumentWithEquals = cliArgs.find(arg =>
      arg.startsWith(`${argumentName}=`)
    )

    if (argumentWithEquals) {
      return argumentWithEquals.split('=')[1]
    }

    const argumentIndex = cliArgs.indexOf(argumentName)
    if (argumentIndex >= 0) {
      return cliArgs[argumentIndex + 1]
    }

    return undefined
  }
}
