import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import type { DatabaseClient } from "../db/queries.js";
import { NotFoundError } from "../lib/errors.js";
import { logEngagementInputShape, logEngagementOutputShape } from "../types.js";
import { createErrorResult, createSuccessResult } from "./helpers.js";

export function registerLogEngagementTool(server: McpServer, db: DatabaseClient): void {
  server.registerTool(
    "log_engagement",
    {
      title: "Log Engagement",
      description: "Record a delivery, open, reply, or meeting event for a generated outreach message.",
      inputSchema: logEngagementInputShape,
      outputSchema: logEngagementOutputShape,
    },
    async ({ email_id, event }) => {
      try {
        const email = db.getEmailById(email_id);
        if (!email) {
          throw new NotFoundError(`Email ${email_id} does not exist.`);
        }

        db.createEngagement(email_id, event);
        const output = {
          logged: true,
          prompt_version_stats_updated: true,
        };

        return createSuccessResult(output, `Logged ${event} for email ${email_id}.`);
      } catch (error) {
        return createErrorResult("Failed to log engagement", error);
      }
    },
  );
}
