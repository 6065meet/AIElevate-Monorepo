import { DefineFunction, Schema, SlackFunction } from "deno-slack-sdk/mod.ts";

/**
 * Function to send multiple ephemeral messages
 * Used when build status is split across multiple messages
 */
export const SendMessagesFunction = DefineFunction({
  callback_id: "send_messages",
  title: "Send Multiple Messages",
  description: "Send multiple ephemeral messages to a user",
  source_file: "functions/send_messages.ts",
  input_parameters: {
    properties: {
      channel_id: {
        type: Schema.slack.types.channel_id,
        description: "Channel ID where messages will be sent",
      },
      user_id: {
        type: Schema.slack.types.user_id,
        description: "User ID who will receive the ephemeral messages",
      },
      messages: {
        type: Schema.types.array,
        items: {
          type: Schema.types.string,
        },
        description: "Array of messages to send",
      },
    },
    required: ["channel_id", "user_id", "messages"],
  },
  output_parameters: {
    properties: {
      success: {
        type: Schema.types.boolean,
        description: "Whether all messages were sent successfully",
      },
      count: {
        type: Schema.types.number,
        description: "Number of messages sent",
      },
    },
    required: ["success", "count"],
  },
});

export default SlackFunction(
  SendMessagesFunction,
  async ({ inputs, client }) => {
    try {
      const messages = inputs.messages as string[];
      console.log(`Sending ${messages.length} message(s) to user ${inputs.user_id}`);

      for (let i = 0; i < messages.length; i++) {
        const message = messages[i];
        if (!message) continue;

        console.log(`Sending message ${i + 1}/${messages.length} (${message.length} chars)`);

        await client.chat.postEphemeral({
          channel: inputs.channel_id,
          user: inputs.user_id,
          text: message,
        });

        // Small delay between messages to avoid rate limits
        if (i < messages.length - 1) {
          await new Promise((resolve) => setTimeout(resolve, 100));
        }
      }

      return {
        outputs: {
          success: true,
          count: messages.length,
        },
      };
    } catch (error) {
      console.error("Error sending messages:", error);

      return {
        outputs: {
          success: false,
          count: 0,
        },
      };
    }
  },
);
