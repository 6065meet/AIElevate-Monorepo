import { DefineWorkflow, Schema } from "deno-slack-sdk/mod.ts";
import { DeployServiceFunction } from "../functions/deploy_service.ts";
import { ListPRsFunction } from "../functions/list_prs.ts";

// Import services directly from the JSON file
import services from "../services.json" with { type: "json" };

/**
 * Deploy to Dev Workflow
 */
export const DeployWorkflow = DefineWorkflow({
  callback_id: "deploy_workflow",
  title: "Deploy Ailevate Service to Dev",
  description: "Deploy an Ailevate service to the development cluster",
  input_parameters: {
    properties: {
      interactivity: {
        type: Schema.slack.types.interactivity,
      },
      channel_id: {
        type: Schema.slack.types.channel_id,
      },
    },
    required: ["interactivity", "channel_id"],
  },
});

// Step 1: Select service to deploy
const serviceSelectionStep = DeployWorkflow.addStep(
  Schema.slack.functions.OpenForm,
  {
    title: "Select Service",
    interactivity: DeployWorkflow.inputs.interactivity,
    submit_label: "Next: Select PR",
    description: "Choose which service you want to deploy to the dev cluster.",
    fields: {
      elements: [
        {
          name: "service",
          title: "Service",
          type: Schema.types.string,
          description: "Select the service to deploy",
          enum: services,
        },
      ],
      required: ["service"],
    },
  },
);

// Step 2: Get the list of available PRs (direct API call)
const listPRsStep = DeployWorkflow.addStep(ListPRsFunction, {
  interactivity: serviceSelectionStep.outputs.interactivity,
});

// Step 3: Select PR or branch to deploy
const prSelectionStep = DeployWorkflow.addStep(
  Schema.slack.functions.OpenForm,
  {
    title: "Select PR/Branch",
    interactivity: listPRsStep.outputs.interactivity,
    submit_label: "Deploy",
    description: `Choose which PR or branch to deploy for ${serviceSelectionStep.outputs.fields.service}.`,
    fields: {
      elements: [
        {
          name: "pr_number",
          title: "PR Number or Branch",
          type: Schema.types.string,
          description: "Select the PR number or branch to deploy",
          enum: listPRsStep.outputs.prs,
        },
      ],
      required: ["pr_number"],
    },
  },
);

// Step 4: Deploy the service
const deployStep = DeployWorkflow.addStep(
  DeployServiceFunction,
  {
    service: serviceSelectionStep.outputs.fields.service,
    pr_number: prSelectionStep.outputs.fields.pr_number,
    user_id: DeployWorkflow.inputs.interactivity.interactor.id,
    user_email: DeployWorkflow.inputs.interactivity.interactor.id, // Use user_id as fallback
    channel_id: DeployWorkflow.inputs.channel_id,
  },
);

// Step 5: Send result message only to the requester (ephemeral message)
DeployWorkflow.addStep(
  Schema.slack.functions.SendEphemeralMessage,
  {
    channel_id: DeployWorkflow.inputs.channel_id,
    user_id: DeployWorkflow.inputs.interactivity.interactor.id,
    message: deployStep.outputs.message,
  },
);

export default DeployWorkflow;
