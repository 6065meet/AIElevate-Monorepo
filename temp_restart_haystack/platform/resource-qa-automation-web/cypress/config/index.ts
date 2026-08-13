import dev from './env.dev'
import local from './env.local'
import staging from './env.staging'
import test from './env.test'

const configs = {
  local,
  dev,
  staging,
  test
}

export default function getEnvConfig(env: string) {
  return configs[env] || test
}
