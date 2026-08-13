import { observer } from 'mobx-react-lite'
import { DatastoreBootstrapError } from './DatastoreBootstrapError'
import { DatastoreConnectionError } from './DatastoreConnectionError'
import { DatastoreConnectionSuccessAlert } from './DatastoreConnectionSuccessAlert'
import { DatastoreConnectionVersionRequirementsAlert } from './DatastoreConnectionVersionRequirementsAlert'

export const DatastoreConnectionAlerts = observer(
  function DatastoreConnectionAlerts() {
    return (
      <div className="space-y-4 empty:hidden">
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
