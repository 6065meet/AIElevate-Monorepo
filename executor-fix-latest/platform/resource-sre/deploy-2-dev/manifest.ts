import { Manifest } from "deno-slack-sdk/mod.ts";
import { DeployWorkflow } from "./workflows/deploy_workflow.ts";
import { DeployServiceFunction } from "./functions/deploy_service.ts";
import { ListPRsFunction } from "./functions/list_prs.ts";

/**
 * The app manifest contains the app's configuration. This
 * file defines attributes like app name and description.
 * https://api.slack.com/automation/manifest
 */
export default Manifest({
  name: "Deploy2Dev",
  description: "Deploy Ailevate services to development cluster from Slack",
  longDescription:
    "This Slack app allows users to deploy Ailevate services to the development cluster directly from Slack. It integrates with our CI/CD pipeline to facilitate quick and easy deployments, enhancing our development workflow and collaboration.",
  backgroundColor: "#000000",
  icon: "assets/icon.png",
  functions: [DeployServiceFunction, ListPRsFunction],
  workflows: [DeployWorkflow],
  outgoingDomains: [
    "api.github.com",
    "prod-60.eastus2.logic.azure.com",
    "dev.azure.com",
  ],
  botScopes: [
    "commands",
    "chat:write",
    "chat:write.public",
    "users:read",
    "users:read.email",
  ],
});
