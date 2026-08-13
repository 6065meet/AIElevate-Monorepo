import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import { DatastoreBootstrapError } from './DatastoreBootstrapError'
import { DatastoreConnectionError } from './DatastoreConnectionError'
import { DatastoreConnectionSuccessAlert } from './DatastoreConnectionSuccessAlert'
import { DatastoreConnectionVersionRequirementsAlert } from './DatastoreConnectionVersionRequirementsAlert'

export interface DatastoreConnectionAlertsProps {
  testIdKey?: string
}

export const DatastoreConnectionAlerts = observer(
  function DatastoreConnectionAlerts({
    testIdKey
  }: DatastoreConnectionAlertsProps) {
    return (
      <div
        className="space-y-4 empty:hidden"
        data-testid={
          TestSelectors.webapp.DatastoreConnectionAlertsSelectors.containerKey
        }
        data-testid-key={testIdKey}
      >
        {/* Version Requirements Alert - delegated to VersionRequirementsAlert component */}
        <DatastoreConnectionVersionRequirementsAlert />

        {/* Connection Success Alert - delegated to DatastoreConnectionSuccessAlert component */}
        <DatastoreConnectionSuccessAlert />

        {/* Connection Error Alert - delegated to DatastoreConnectionError component */}
        <DatastoreConnectionError />

        {/* Bootstrap Error Alert - delegated to DatastoreBootstrapError component */}
        <DatastoreBootstrapError />
      </div>
    )
  }
)
