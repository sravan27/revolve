import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import type { DatabaseClient } from "../db/queries.js";
import { getPerformanceOutputShape } from "../types.js";
import { createErrorResult, createSuccessResult } from "./helpers.js";

export function registerGetPerformanceTool(server: McpServer, db: DatabaseClient): void {
  server.registerTool(
    "get_performance",
    {
      title: "Get Performance",
      description: "View total outreach volume, reply metrics, and prompt-improvement history.",
      outputSchema: getPerformanceOutputShape,
    },
    async () => {
      try {
        const summary = db.getPerformanceSummary();
        const output = {
          total_emails_generated: summary.totalEmailsGenerated,
          total_sent: summary.totalSent,
          total_replies: summary.totalReplies,
          reply_rate: summary.replyRate,
          positive_reply_rate: summary.positiveReplyRate,
          current_prompt_version: summary.currentPromptVersion,
          current_eval_score: summary.currentEvalScore,
          improvement_history: summary.improvementHistory,
        };

        return createSuccessResult(output, JSON.stringify(output, null, 2));
      } catch (error) {
        return createErrorResult("Failed to fetch performance", error);
      }
    },
  );
}
