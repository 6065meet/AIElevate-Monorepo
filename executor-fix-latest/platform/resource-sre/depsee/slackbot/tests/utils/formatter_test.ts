import { assertEquals, assertStringIncludes } from "std/assert/mod.ts";
import { SlackFormatter } from "../../utils/formatter.ts";
import { BuildInfo } from "../../types/index.ts";

/**
 * Unit tests for Slack Formatter
 */

Deno.test("SlackFormatter - formats build status with all data", () => {
  const buildInfos: BuildInfo[] = [
    {
      environmentName: "Dev",
      serviceName: "service-ai-gateway",
      buildId: "12345",
      commitSha: "abc123def456",
      prNumber: "456",
    },
    {
      environmentName: "Dev",
      serviceName: "service-ai-data",
      buildId: "12346",
      commitSha: "def789ghi012",
      prNumber: "457",
    },
  ];

  const messages = SlackFormatter.formatBuildStatus(buildInfos);
  const result = messages.join("\n");

  assertEquals(Array.isArray(messages), true);
  assertStringIncludes(result, "Build status per environment:");
  assertStringIncludes(result, "*Environment:* Dev");
  assertStringIncludes(result, "*service-ai-gateway*");
  assertStringIncludes(result, "*service-ai-data*");
  assertStringIncludes(result, "PR-456");
  assertStringIncludes(result, "Build-12345");
  assertStringIncludes(result, "abc123d...");
});

Deno.test("SlackFormatter - handles missing build data", () => {
  const buildInfos: BuildInfo[] = [
    {
      environmentName: "QA",
      serviceName: "service-ai-workflow",
      buildId: null,
      commitSha: null,
      prNumber: null,
    },
  ];

  const messages = SlackFormatter.formatBuildStatus(buildInfos);
  const result = messages.join("\n");

  assertStringIncludes(result, "*Environment:* QA");
  assertStringIncludes(result, "*service-ai-workflow*");
  assertStringIncludes(result, "No build information available");
});

Deno.test("SlackFormatter - handles unknown PR number", () => {
  const buildInfos: BuildInfo[] = [
    {
      environmentName: "Prod",
      serviceName: "service-ux-api-webapp",
      buildId: "99999",
      commitSha: "xyz789abc123",
      prNumber: "Unknown",
    },
  ];

  const messages = SlackFormatter.formatBuildStatus(buildInfos);
  const result = messages.join("\n");

  assertStringIncludes(result, "⚠️ Unknown");
});

Deno.test("SlackFormatter - formats empty result", () => {
  const result = SlackFormatter.formatEmptyResult();
  assertEquals(result, "⚠️ No build information available.");
});

Deno.test("SlackFormatter - formats empty result with filter", () => {
  const result = SlackFormatter.formatEmptyResult("staging");
  assertStringIncludes(result, "staging");
});

Deno.test("SlackFormatter - formats error message", () => {
  const result = SlackFormatter.formatError("Connection timeout");
  assertStringIncludes(result, "Error retrieving build information");
  assertStringIncludes(result, "Connection timeout");
});

Deno.test("SlackFormatter - sorts environments alphabetically", () => {
  const buildInfos: BuildInfo[] = [
    {
      environmentName: "Prod",
      serviceName: "service-a",
      buildId: "1",
      commitSha: "abc",
      prNumber: "1",
    },
    {
      environmentName: "Dev",
      serviceName: "service-b",
      buildId: "2",
      commitSha: "def",
      prNumber: "2",
    },
    {
      environmentName: "QA",
      serviceName: "service-c",
      buildId: "3",
      commitSha: "ghi",
      prNumber: "3",
    },
  ];

  const messages = SlackFormatter.formatBuildStatus(buildInfos);
  const result = messages.join("\n");

  // Dev should appear before Prod and QA
  const devIndex = result.indexOf("*Environment:* Dev");
  const prodIndex = result.indexOf("*Environment:* Prod");
  const qaIndex = result.indexOf("*Environment:* QA");

  assertEquals(devIndex < prodIndex, true);
  assertEquals(devIndex < qaIndex, true);
});

Deno.test("SlackFormatter - creates clickable links", () => {
  const buildInfos: BuildInfo[] = [
    {
      environmentName: "Dev",
      serviceName: "test-service",
      buildId: "100",
      commitSha: "abcdef123456",
      prNumber: "50",
    },
  ];

  const messages = SlackFormatter.formatBuildStatus(buildInfos);
  const result = messages.join("\n");

  assertStringIncludes(result, "<https://github.com/Ailevate-LLC/platform/pull/50|PR-50>");
  assertStringIncludes(result, "<https://github.com/Ailevate-LLC/platform/commit/abcdef123456|abcdef1...>");
  assertStringIncludes(result, "<https://dev.azure.com/ailevate/Platform/_build/results?buildId=100|Build-100>");
});

Deno.test("SlackFormatter - splits long messages", () => {
  // Create enough build infos to exceed the message limit (2800 chars)
  const buildInfos: BuildInfo[] = [];
  for (let i = 0; i < 100; i++) {
    buildInfos.push({
      environmentName: `Environment-${i % 10}`,
      serviceName: `service-with-a-very-long-name-${i}`,
      buildId: `${10000 + i}`,
      commitSha: `abcdef123456789012345678901234567890${i}`,
      prNumber: `${i + 1}`,
    });
  }

  const messages = SlackFormatter.formatBuildStatus(buildInfos);

  // Should split into multiple messages when exceeding limit
  assertEquals(messages.length > 1, true, "Should split into multiple messages with 100 services");

  // Each message should be within limits
  for (const message of messages) {
    assertEquals(message.length < 3000, true, `Message exceeds 3000 chars: ${message.length}`);
  }

  // If split into multiple messages, continuation messages should have "continued"
  if (messages.length > 1) {
    for (let i = 1; i < messages.length; i++) {
      const msg = messages[i];
      if (msg) {
        assertStringIncludes(msg, "continued");
      }
    }
  }
});
