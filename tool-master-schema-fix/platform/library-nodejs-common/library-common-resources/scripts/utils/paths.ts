import * as path from 'node:path'

// /!\ Be careful to not move this file, as paths are relative to it /!\

export const ROOT_DIR = path.join(__dirname, '..', '..')
export const SCRIPTS_DIR = path.join(ROOT_DIR, 'scripts')
export const SRC_DIR = path.join(ROOT_DIR, 'src')
export const DIST_DIR = path.join(ROOT_DIR, 'dist')
