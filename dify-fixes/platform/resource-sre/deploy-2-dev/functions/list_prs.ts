import { DefineFunction, Schema, SlackFunction } from "deno-slack-sdk/mod.ts";
import { ApiClient } from "../utils/api_client.ts";

/**
 * Function to list available PR numbers
 */
export const ListPRsFunction = DefineFunction({
  callback_id: "list_prs",
  title: "List Available PRs",
  description: "Returns a list of available PR numbers for deployment",
  source_file: "functions/list_prs.ts",
  input_parameters: {
    properties: {
      interactivity: {
        type: Schema.slack.types.interactivity,
      },
    },
    required: ["interactivity"],
  },
  output_parameters: {
    properties: {
      prs: {
        type: Schema.types.array,
        items: {
          type: Schema.types.string,
        },
        description: "List of available PRs",
      },
      interactivity: {
        type: Schema.slack.types.interactivity,
      },
    },
    required: ["prs", "interactivity"],
  },
});

export default SlackFunction(
  ListPRsFunction,
  async ({ inputs, env }) => {
    try {
      console.log("ListPRsFunction: Fetching PRs from API");

      // Create API client with environment variables from function context
      // This method supports both ROSI deployment and local development with .env
      const apiClient = await ApiClient.createWithLocalEnv(env);
      const prs = await apiClient.fetchPRs();

      console.log(`ListPRsFunction: Retrieved ${prs.length} PRs from API`);

      // Ensure we have valid PRs
      const validPrs = Array.isArray(prs) && prs.length > 0 ? prs : ["main"];

      return {
        outputs: {
          prs: validPrs,
          interactivity: inputs.interactivity,
        },
      };
    } catch (error) {
      console.error("ListPRsFunction: Error -", error instanceof Error ? error.message : error);

      // Return safe fallback on any error
      return {
        outputs: {
          prs: ["main"],
          interactivity: inputs.interactivity,
        },
      };
    }
  },
);
