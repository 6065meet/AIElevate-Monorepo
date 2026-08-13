import { Trigger } from "deno-slack-sdk/types.ts";
import { TriggerContextData, TriggerTypes } from "deno-slack-api/mod.ts";
import { DeployWorkflow } from "../workflows/deploy_workflow.ts";

/**
 * Trigger for Deploy to Dev workflow
 */
const deployTrigger: Trigger<typeof DeployWorkflow.definition> = {
  type: TriggerTypes.Shortcut,
  name: "Deploy2Dev",
  description: "Deploy [Ai]levate services to the development environment",
  workflow: "#/workflows/deploy_workflow",
  inputs: {
    interactivity: {
      value: TriggerContextData.Shortcut.interactivity,
    },
    channel_id: {
      value: TriggerContextData.Shortcut.channel_id,
    },
  },
};

export default deployTrigger;
