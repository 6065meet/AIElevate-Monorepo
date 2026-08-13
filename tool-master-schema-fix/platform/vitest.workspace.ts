// @ts-expect-error - This file is only used by the Vitest VS Code extension and should not be imported by any code in the repo.
import { defineWorkspace } from 'vitest/config'

// Explicitly list the projects that the Vitest VS Code extension should manage
// when the monorepo root is opened. This prevents auto-discovery of nested
// configs (e.g. the design-system) whose dependencies aren't installed in the
// parent node_modules, which would cause ERR_MODULE_NOT_FOUND errors on startup.
export default defineWorkspace([
  // UI
  'service-ux-client-webapp/vitest.config.ts',

  // Backends
  'service-ux-api-webapp/vitest.config.ts',
  'service-ux-report-generator/vitest.config.ts',

  // Libraries
  'library-nodejs-common/library-common-resources/vitest.config.ts',
  'library-nodejs-common/library_front_tracing/vitest.config.ts',
  'library-nodejs-common/library_front_logging/vitest.config.ts',
  'library-nodejs-common/library-common-metrics/vitest.config.ts'
])
