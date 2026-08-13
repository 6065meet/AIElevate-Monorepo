import { Trigger } from "deno-slack-sdk/types.ts";
import { TriggerContextData, TriggerTypes } from "deno-slack-api/mod.ts";
import { DepSeeWorkflow } from "../workflows/depsee_workflow.ts";

/**
 * Trigger for DepSee workflow
 */
const depseeTrigger: Trigger<typeof DepSeeWorkflow.definition> = {
  type: TriggerTypes.Shortcut,
  name: "DepSee List Builds",
  description: "Display build deployment status across Ailevate environments",
  workflow: "#/workflows/depsee_workflow",
  inputs: {
    interactivity: {
      value: TriggerContextData.Shortcut.interactivity,
    },
    channel_id: {
      value: TriggerContextData.Shortcut.channel_id,
    },
  },
};

export default depseeTrigger;
