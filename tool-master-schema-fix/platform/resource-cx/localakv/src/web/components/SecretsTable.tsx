import { useNavigate } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useState } from 'react'
import type { SecretListItem } from '@/web/stores/SecretsStore'

/**
 * Props for the secrets table.
 */
type Props = {
  items: SecretListItem[]
}

/**
 * Tabular view of secret metadata rows.
 */
export const SecretsTable = observer(function SecretsTable({ items }: Props) {
  const navigate = useNavigate()
  const [hoveredName, setHoveredName] = useState<string | null>(null)

  if (items.length === 0) {
    return <p className="muted">No secrets found.</p>
  }

  return (
    <table className="table" data-attr-name="SecretsTable">
      <thead>
        <tr>
          <th>Name</th>
          <th>Updated</th>
        </tr>
      </thead>
      <tbody>
        {items.map(item => (
          <tr
            key={item.name}
            onClick={() =>
              navigate({ to: '/secret/$name', params: { name: item.name } })
            }
            onMouseEnter={() => setHoveredName(item.name)}
            onMouseLeave={() => setHoveredName(null)}
            style={{
              cursor: 'pointer',
              backgroundColor:
                hoveredName === item.name ? 'rgba(0, 0, 0, 0.05)' : undefined
            }}
          >
            <td>{item.name}</td>
            <td>{new Date(item.updatedAt).toLocaleString()}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
})
