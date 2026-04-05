import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import type { DatabaseClient } from "../db/queries.js";
import { runImprovementCycle } from "../engine/improver.js";
import { runImprovementOutputShape } from "../types.js";
import { createErrorResult, createSuccessResult } from "./helpers.js";

export function registerRunImprovementTool(server: McpServer, db: DatabaseClient): void {
  server.registerTool(
    "run_improvement",
    {
      title: "Run Improvement",
      description: "Run the nightly prompt-improvement cycle manually.",
      outputSchema: runImprovementOutputShape,
    },
    async () => {
      try {
        const result = await runImprovementCycle(db);
        const output = {
          candidates_tested: result.candidatesTested,
          improvements_found: result.improvementsFound,
          new_active_version: result.newActiveVersion,
          score_change: result.scoreChange,
        };

        return createSuccessResult(output, JSON.stringify(output, null, 2));
      } catch (error) {
        return createErrorResult("Failed to run improvement cycle", error);
      }
    },
  );
}
