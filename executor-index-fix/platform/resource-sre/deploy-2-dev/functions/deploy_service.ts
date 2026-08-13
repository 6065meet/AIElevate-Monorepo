import { DefineFunction, Schema, SlackFunction } from "deno-slack-sdk/mod.ts";
import { ApiClient } from "../utils/api_client.ts";
import { ServicesManager } from "../utils/services.ts";

/**
 * Function to deploy a service
 */
export const DeployServiceFunction = DefineFunction({
  callback_id: "deploy_service",
  title: "Deploy Service",
  description: "Deploy a service to the development cluster",
  source_file: "functions/deploy_service.ts",
  input_parameters: {
    properties: {
      service: {
        type: Schema.types.string,
        description: "Service name to deploy",
      },
      pr_number: {
        type: Schema.types.string,
        description: "PR number or branch to deploy",
      },
      user_id: {
        type: Schema.types.string,
        description: "Slack user ID who initiated the deployment",
      },
      user_email: {
        type: Schema.types.string,
        description: "User email for tracking",
      },
    },
    required: ["service", "pr_number", "user_id", "user_email"],
  },
  output_parameters: {
    properties: {
      success: {
        type: Schema.types.boolean,
        description: "Whether the deployment was successful",
      },
      message: {
        type: Schema.types.string,
        description: "Deployment result message",
      },
      status_code: {
        type: Schema.types.number,
        description: "HTTP status code from Logic App",
      },
    },
    required: ["success", "message"],
  },
});

export default SlackFunction(
  DeployServiceFunction,
  async ({ inputs, env }) => {
    try {
      const { service, pr_number, user_id, user_email } = inputs;

      // Create API client with environment variables from function context
      // This method supports both ROSI deployment and local development with .env
      const apiClient = await ApiClient.createWithLocalEnv(env);

      // Validate service
      if (!ServicesManager.isValidService(service)) {
        return {
          outputs: {
            success: false,
            message: `❌ Invalid service: ${service}`,
          },
        };
      }

      // Validate inputs
      if (!service || !pr_number.trim()) {
        return {
          outputs: {
            success: false,
            message: "⚠️ Please provide both service and PR number.",
          },
        };
      }

      // Get Azure DevOps build information (defaults to "1" if unavailable)
      const { buildId, commitSha } = await apiClient.fetchBuildInfo(service, pr_number.trim());

      // Prepare payload - maintain exact same format as Teams app
      const payload = {
        service: service,
        prNumber: pr_number.trim(),
        who: user_email || user_id || "unknown",
        buildId,
        commitSha,
      };

      // Call Logic App
      const result = await apiClient.deployService(payload);

      return {
        outputs: {
          success: result.success,
          message: result.message,
          status_code: Number(result.statusCode) || 200,
        },
      };
    } catch (error) {
      console.error("Error deploying service:", error);

      const errorMessage = error instanceof Error ? error.message : "Unknown error";

      return {
        outputs: {
          success: false,
          message: `❌ Deployment failed: ${errorMessage}`,
          status_code: 500,
        },
      };
    }
  },
);
