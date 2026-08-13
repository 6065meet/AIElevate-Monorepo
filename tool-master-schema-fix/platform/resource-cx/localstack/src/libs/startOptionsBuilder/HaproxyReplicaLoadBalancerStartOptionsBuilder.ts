import type { StartOptions } from 'pm2'
import { pm2ProcessDefaults } from '@/src/libs/startOptionsBuilder/defaults'

type ReplicaEndpoint = {
  replicaName: string
  replicaOrdinal: number
  replicaPort: number
}

/**
 * Builds HAProxy PM2 processes for replicated local services.
 */
export class HaproxyReplicaLoadBalancerStartOptionsBuilder {
  build(startOptions: StartOptions[]): StartOptions[] {
    const groupedReplicas = this.groupReplicaEndpoints(startOptions)
    const loadBalancers: StartOptions[] = []

    for (const [serviceName, replicas] of groupedReplicas.entries()) {
      if (replicas.length < 2) {
        continue
      }

      const frontendPort = this.resolveFrontendPort(replicas)
      if (!frontendPort) {
        throw new Error(
          `Invalid replica port pattern for service "${serviceName}". Expected +100 stepping with numbered process names.`
        )
      }

      const configFilePath = `dist/haproxy/${serviceName}.cfg`
      const containerName = `localstack-haproxy-${serviceName}`
      const serverLines = replicas
        .sort((a, b) => a.replicaOrdinal - b.replicaOrdinal)
        .map(
          replica =>
            `  server ${replica.replicaName} host.docker.internal:${replica.replicaPort}`
        )
        .join('\n')

      const config = [
        'global',
        '  log stdout format raw local0',
        'defaults',
        '  mode http',
        '  timeout connect 5s',
        '  timeout client 30s',
        '  timeout server 30s',
        'frontend localstack_front',
        `  bind *:${frontendPort}`,
        '  default_backend localstack_back',
        'backend localstack_back',
        '  balance random',
        serverLines
      ].join('\n')

      const shellCommand = [
        'mkdir -p dist/haproxy',
        `cat > ${configFilePath} <<'HAPROXY_EOF'`,
        config,
        'HAPROXY_EOF',
        `docker rm -f ${containerName} >/dev/null 2>&1 || true`,
        [
          'docker run --rm',
          `--name ${containerName}`,
          '--add-host=host.docker.internal:host-gateway',
          `-p ${frontendPort}:${frontendPort}`,
          `-v "$PWD/${configFilePath}":/usr/local/etc/haproxy/haproxy.cfg:ro`,
          'haproxy:3.1-alpine',
          '-f /usr/local/etc/haproxy/haproxy.cfg',
          '-db'
        ].join(' ')
      ].join('\n')

      loadBalancers.push({
        name: `${serviceName}-lb`,
        cwd: process.cwd(),
        script: 'sh',
        args: ['-c', shellCommand],
        env: {
          PORT: String(frontendPort)
        },
        ...pm2ProcessDefaults
      })
    }

    return loadBalancers
  }

  /**
   * Groups replica processes by base service name.
   */
  private groupReplicaEndpoints(
    startOptions: StartOptions[]
  ): Map<string, ReplicaEndpoint[]> {
    const groups = new Map<string, ReplicaEndpoint[]>()

    for (const option of startOptions) {
      const processName = String(option.name ?? '')
      const match = processName.match(/^(.*)-(\d+)$/)
      if (!match) {
        continue
      }

      const baseServiceName = match[1]
      const replicaOrdinal = Number.parseInt(match[2], 10)
      const replicaPort = Number.parseInt(String(option.env?.PORT ?? ''), 10)

      if (Number.isNaN(replicaOrdinal) || Number.isNaN(replicaPort)) {
        continue
      }

      const serviceReplicas = groups.get(baseServiceName) ?? []
      serviceReplicas.push({
        replicaName: processName,
        replicaOrdinal,
        replicaPort
      })
      groups.set(baseServiceName, serviceReplicas)
    }

    return groups
  }

  /**
   * Resolves canonical frontend port using +100 replica stepping.
   */
  private resolveFrontendPort(replicas: ReplicaEndpoint[]): number | undefined {
    if (replicas.length === 0) {
      return undefined
    }

    const frontendCandidates = replicas.map(
      replica => replica.replicaPort - replica.replicaOrdinal * 100
    )

    const first = frontendCandidates[0]
    if (
      first <= 0 ||
      first > 65535 ||
      frontendCandidates.some(candidate => candidate !== first)
    ) {
      return undefined
    }

    return first
  }
}
