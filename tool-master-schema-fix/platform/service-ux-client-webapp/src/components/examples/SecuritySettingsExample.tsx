import { observer } from 'mobx-react-lite'
import { useEffect } from 'react'
import { useStores } from '../../hooks/useStores'
import type { DomainList, IpList } from '../../stores/SecuritySettingsStore'

/**
 * Example component showing how to use the SecuritySettingsStore
 */
export const SecuritySettingsExample = observer(() => {
  const { securitySettingsStore: store } = useStores()

  useEffect(() => {
    store.init()
  }, [store])

  if (store.loader.isError) {
    return (
      <div>Error loading security settings: {store.loader.error?.message}</div>
    )
  }

  if (!store.isInitialized) {
    return <div>Loading security settings...</div>
  }

  return (
    <div>
      <h2>Security Settings</h2>

      <div>
        <h3>IP Settings</h3>
        <p>Active: {store.ipsActive ? 'Yes' : 'No'}</p>
        <ul>
          {store.ips.map((ip: IpList) => (
            <li key={ip.id}>
              {ip.ip} - {ip.description}
            </li>
          ))}
        </ul>
      </div>

      <div>
        <h3>Domain Settings</h3>
        <p>Active: {store.domainsActive ? 'Yes' : 'No'}</p>
        <ul>
          {store.domains.map((domain: DomainList) => (
            <li key={domain.id}>
              {domain.domain} - {domain.description}
            </li>
          ))}
        </ul>
      </div>

      <div>
        <p>Store initialized: {store.isInitialized ? 'Yes' : 'No'}</p>
        <p>State hash: {store.stateHash}</p>
        <p>Is pristine: {store.isStatePristine() ? 'Yes' : 'No'}</p>
      </div>
    </div>
  )
})
