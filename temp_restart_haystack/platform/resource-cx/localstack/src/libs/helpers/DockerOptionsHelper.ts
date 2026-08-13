/**
 * Builds Docker command arguments used by start-option builders.
 */
export class DockerOptionsHelper {
  /**
   * Builds Docker command arguments to start a service using a specified Docker Compose template.
   */
  buildComposeUpArgs(templatePath: string): string[] {
    return ['compose', '-f', templatePath, 'up']
  }
}
