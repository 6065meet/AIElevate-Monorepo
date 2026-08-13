import { DefineFunction, Schema, SlackFunction } from "deno-slack-sdk/mod.ts";
import { AzureTableClient } from "../utils/azure_client.ts";
import { SlackFormatter } from "../utils/formatter.ts";

/**
 * Function to list build information from Azure Storage Account Tables
 */
export const ListBuildsFunction = DefineFunction({
  callback_id: "list_builds",
  title: "List Build Information",
  description: "Retrieve and display build information from Azure Storage Account Tables",
  source_file: "functions/list_builds.ts",
  input_parameters: {
    properties: {
      environment_filter: {
        type: Schema.types.string,
        description: "Optional environment name to filter by (e.g., 'dev', 'test', 'staging', 'prod')",
      },
    },
    required: [],
  },
  output_parameters: {
    properties: {
      success: {
        type: Schema.types.boolean,
        description: "Whether the operation was successful",
      },
      messages: {
        type: Schema.types.array,
        items: {
          type: Schema.types.string,
        },
        description: "Array of formatted build status messages (split if too long)",
      },
    },
    required: ["success", "messages"],
  },
});

export default SlackFunction(
  ListBuildsFunction,
  async ({ inputs, env }) => {
    try {
      const environmentFilter = inputs.environment_filter?.trim();

      console.log(`Fetching build information${environmentFilter ? ` for environment: ${environmentFilter}` : ""}`);

      // Create Azure client with environment variables
      const azureClient = await AzureTableClient.createWithLocalEnv(env);

      // Fetch build information
      const buildInfos = await azureClient.getBuildInfos(environmentFilter);

      if (buildInfos.length === 0) {
        return {
          outputs: {
            success: true,
            messages: [SlackFormatter.formatEmptyResult(environmentFilter)],
          },
        };
      }

      // Format the build information for Slack (returns array of messages)
      const formattedMessages = SlackFormatter.formatBuildStatus(buildInfos);

      console.log(`Generated ${formattedMessages.length} message(s) for ${buildInfos.length} build(s)`);

      return {
        outputs: {
          success: true,
          messages: formattedMessages,
        },
      };
    } catch (error) {
      console.error("Error listing builds:", error);

      const errorMessage = error instanceof Error
        ? error.message
        : "Unknown error occurred while fetching build information";

      return {
        outputs: {
          success: false,
          messages: [SlackFormatter.formatError(errorMessage)],
        },
      };
    }
  },
);
