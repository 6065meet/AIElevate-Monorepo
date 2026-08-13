import { DefineWorkflow, Schema } from "deno-slack-sdk/mod.ts";
import { ListBuildsFunction } from "../functions/list_builds.ts";
import { SendMessagesFunction } from "../functions/send_messages.ts";

/**
 * DepSee Workflow
 *
 * Allows users to list build information via /depsee list [environment]
 * Results are displayed as ephemeral messages (only visible to the requester)
 * Messages are automatically split if they exceed Slack's length limits
 */
export const DepSeeWorkflow = DefineWorkflow({
  callback_id: "depsee_workflow",
  title: "DepSee - List Build Information",
  description: "Display build deployment status across Ailevate environments",
  input_parameters: {
    properties: {
      interactivity: {
        type: Schema.slack.types.interactivity,
      },
      channel_id: {
        type: Schema.slack.types.channel_id,
      },
      environment_filter: {
        type: Schema.types.string,
        description: "Optional environment name to filter by",
      },
    },
    required: ["interactivity", "channel_id"],
  },
});

// Step 1: Fetch build information
const listBuildsStep = DepSeeWorkflow.addStep(
  ListBuildsFunction,
  {
    environment_filter: DepSeeWorkflow.inputs.environment_filter,
  },
);

// Step 2: Send multiple ephemeral messages (handles message splitting)
DepSeeWorkflow.addStep(
  SendMessagesFunction,
  {
    channel_id: DepSeeWorkflow.inputs.channel_id,
    user_id: DepSeeWorkflow.inputs.interactivity.interactor.id,
    messages: listBuildsStep.outputs.messages,
  },
);

export default DepSeeWorkflow;
