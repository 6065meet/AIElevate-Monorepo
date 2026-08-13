import { createRoute } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useEffect } from 'react'
import { SecretsTable } from '@/web/components/SecretsTable'
import { useStores } from '@/web/hooks/useStores'
import { rootRoute } from '@/web/routes/__root'

/**
 * Index page listing secrets and search filters.
 */
const SecretsIndexPage = observer(function SecretsIndexPage() {
  const { secretsStore } = useStores()

  useEffect(() => {
    secretsStore.loadList()
  }, [secretsStore])

  /**
   * Reloads the secrets list.
   */
  const refreshList = () => {
    secretsStore.loadList()
  }

  /**
   * Clears search filter and refreshes the list.
   */
  const clearSearch = () => {
    secretsStore.setSearch('')
    secretsStore.loadList()
  }

  /**
   * Tracks whether the empty state should be displayed.
   */
  const isEmptyState =
    !secretsStore.isLoading &&
    !secretsStore.error &&
    secretsStore.items.length === 0

  /**
   * Tracks whether there is an active search filter.
   */
  const hasActiveSearch = Boolean(secretsStore.search)

  return (
    <section className="panel">
      <div className="toolbar">
        <input
          placeholder="Search by name"
          value={secretsStore.search}
          onChange={event => {
            secretsStore.setSearch(event.target.value)
            secretsStore.loadList()
          }}
        />
        <button type="button" className="btn btn-neutral" onClick={refreshList}>
          Refresh
        </button>
      </div>

      <div className="toolbar-meta">
        <p className="muted">
          {secretsStore.items.length} secret
          {secretsStore.items.length === 1 ? '' : 's'}
        </p>
        {hasActiveSearch ? (
          <button
            type="button"
            className="btn btn-neutral"
            onClick={clearSearch}
          >
            Clear Search
          </button>
        ) : null}
      </div>

      {secretsStore.error ? (
        <div className="state-box state-error" role="alert">
          <p className="state-title">Could not load secrets</p>
          <p className="error">{secretsStore.error}</p>
          <button
            type="button"
            className="btn btn-neutral"
            onClick={refreshList}
          >
            Retry
          </button>
        </div>
      ) : null}

      {secretsStore.isLoading ? (
        <div className="state-box" aria-live="polite">
          <p className="state-title">Loading secrets...</p>
          <p className="muted">Fetching current local secret metadata.</p>
        </div>
      ) : null}

      {isEmptyState ? (
        <div className="state-box" aria-live="polite">
          <p className="muted">No secrets found.</p>
        </div>
      ) : null}

      <SecretsTable items={secretsStore.items} />
    </section>
  )
})

/**
 * Route configuration for the secrets index page.
 */
export const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: SecretsIndexPage
})
