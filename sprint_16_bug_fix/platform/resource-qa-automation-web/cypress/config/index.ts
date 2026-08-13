import dev from './env.dev';
import staging from './env.staging';
import test from './env.test';

const configs: Record<string, any> = {
  dev,
  staging,
  test,
};

export default function getEnvConfig(env: string) {
  return configs[env] || test;
}
