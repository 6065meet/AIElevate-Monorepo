import { Manifest } from "deno-slack-sdk/mod.ts";
import { DepSeeWorkflow } from "./workflows/depsee_workflow.ts";
import { ListBuildsFunction } from "./functions/list_builds.ts";
import { SendMessagesFunction } from "./functions/send_messages.ts";
import _DepSeeTrigger from "./triggers/depsee_trigger.ts";

/**
 * The app manifest contains the app's configuration. This
 * file defines attributes like app name and description.
 * https://api.slack.com/automation/manifest
 */
export default Manifest({
  name: "DepSee",
  description: "Display build information across Ailevate environments",
  longDescription:
    "DepSee allows users to query and view build deployment status across different Ailevate environments directly from Slack. It integrates with Azure Storage Account Tables to retrieve real-time build information including PR numbers, build IDs, and commit SHAs.",
  backgroundColor: "#1E3A8A",
  icon: "assets/icon.png",
  functions: [ListBuildsFunction, SendMessagesFunction],
  workflows: [DepSeeWorkflow],
  outgoingDomains: [
    "lucsa.table.core.windows.net",
  ],
  botScopes: [
    "commands",
    "chat:write",
    "chat:write.public",
    "users:read",
    "users:read.email",
  ],
});
