/**
 * Slack Message Formatter
 *
 * Formats build information into Slack-friendly messages with hyperlinks and emojis.
 */

import { BuildInfo } from "../types/index.ts";

export class SlackFormatter {
  // Slack's text block limit is 3000 characters
  private static readonly MAX_MESSAGE_LENGTH = 2800; // Leave some buffer

  /**
   * Format a PR number as a clickable Slack link
   */
  private static formatPrLink(prNumber: string | null): string {
    if (!prNumber || prNumber === "Unknown" || prNumber.toLowerCase() === "unknown") {
      return "⚠️ Unknown";
    }

    const url = `https://github.com/Ailevate-LLC/platform/pull/${prNumber}`;
    return `<${url}|PR-${prNumber}>`;
  }

  /**
   * Format a commit SHA as a clickable Slack link (shortened)
   */
  private static formatCommitLink(commitSha: string | null): string {
    if (!commitSha) {
      return "⚠️ No commit";
    }

    // Shorten commit SHA to first 7 characters
    const shortSha = commitSha.substring(0, 7);
    const url = `https://github.com/Ailevate-LLC/platform/commit/${commitSha}`;
    return `<${url}|${shortSha}...>`;
  }

  /**
   * Format a build ID as a clickable Slack link
   */
  private static formatBuildLink(buildId: string | null): string {
    if (!buildId) {
      return "⚠️ No build";
    }

    const url = `https://dev.azure.com/ailevate/Platform/_build/results?buildId=${buildId}`;
    return `<${url}|Build-${buildId}>`;
  }

  /**
   * Group build infos by environment
   */
  private static groupByEnvironment(buildInfos: BuildInfo[]): Map<string, BuildInfo[]> {
    const grouped = new Map<string, BuildInfo[]>();

    for (const info of buildInfos) {
      if (!grouped.has(info.environmentName)) {
        grouped.set(info.environmentName, []);
      }
      grouped.get(info.environmentName)?.push(info);
    }

    return grouped;
  }

  /**
   * Format build information into a Slack message
   * Returns an array of messages if content is too long
   */
  static formatBuildStatus(buildInfos: BuildInfo[]): string[] {
    if (buildInfos.length === 0) {
      return ["⚠️ No build information available."];
    }

    const messages: string[] = [];
    let currentMessage: string[] = [];
    let currentLength = 0;

    // Group by environment
    const grouped = this.groupByEnvironment(buildInfos);

    // Sort environments alphabetically
    const sortedEnvs = Array.from(grouped.keys()).sort();

    const header = "Build status per environment:";
    currentMessage.push(header);
    currentLength += header.length + 1; // +1 for newline

    for (const envName of sortedEnvs) {
      const services = grouped.get(envName) || [];

      // Sort services alphabetically
      const sortedServices = services.sort((a, b) => a.serviceName.localeCompare(b.serviceName));

      // Add environment header
      const envHeader = `🌐 *Environment:* ${envName}`;
      const envHeaderLength = envHeader.length + 1;

      // Check if we need to start a new message before adding environment header
      if (currentLength + envHeaderLength > this.MAX_MESSAGE_LENGTH) {
        messages.push(currentMessage.join("\n"));
        const continueHeader = `Build status per environment (continued):`;
        currentMessage = [continueHeader];
        currentLength = continueHeader.length + 1;
      }

      currentMessage.push(envHeader);
      currentLength += envHeaderLength;

      // Add services one by one
      for (const service of sortedServices) {
        const serviceLines: string[] = [];
        serviceLines.push(`  *${service.serviceName}*`);

        if (service.buildId || service.commitSha || service.prNumber) {
          if (service.prNumber) {
            serviceLines.push(`      - PR: ${this.formatPrLink(service.prNumber)}`);
          }
          if (service.buildId) {
            serviceLines.push(`      - Build: ${this.formatBuildLink(service.buildId)}`);
          }
          if (service.commitSha) {
            serviceLines.push(`      - Commit: ${this.formatCommitLink(service.commitSha)}`);
          }
        } else {
          serviceLines.push(`      ⚠️ No build information available`);
        }

        const serviceText = serviceLines.join("\n");
        const serviceLength = serviceText.length + 1; // +1 for newline

        // Check if adding this service would exceed the limit
        if (currentLength + serviceLength > this.MAX_MESSAGE_LENGTH) {
          // Save current message and start a new one
          messages.push(currentMessage.join("\n"));
          const continueHeader = `Build status per environment (continued):`;
          currentMessage = [continueHeader, envHeader]; // Include environment header in new message
          currentLength = continueHeader.length + 1 + envHeaderLength;
        }

        // Add service to current message
        currentMessage.push(...serviceLines);
        currentLength += serviceLength;
      }

      // Add blank line after environment
      currentMessage.push("");
      currentLength += 1;
    }

    // Add the last message
    // Add the last message if it has content beyond the header,
    // or if it's the only message (even if just the header)
    if (currentMessage.length > 1 || (currentMessage.length === 1 && messages.length === 0)) {
      messages.push(currentMessage.join("\n"));
    }

    return messages;
  }

  /**
   * Format error message for Slack
   */
  static formatError(errorMessage: string): string {
    return `❌ *Error retrieving build information*\n\n${errorMessage}`;
  }

  /**
   * Format empty result message
   */
  static formatEmptyResult(environmentFilter?: string): string {
    if (environmentFilter) {
      return `⚠️ No build information found for environment: *${environmentFilter}*`;
    }
    return "⚠️ No build information available.";
  }
}
