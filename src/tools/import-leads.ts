import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import type { DatabaseClient } from "../db/queries.js";
import { importLeadsInputShape, importLeadsOutputShape } from "../types.js";
import { createErrorResult, createSuccessResult } from "./helpers.js";

export function registerImportLeadsTool(server: McpServer, db: DatabaseClient): void {
  server.registerTool(
    "import_leads",
    {
      title: "Import Leads",
      description: "Bulk import leads into Revolve from a JSON array.",
      inputSchema: importLeadsInputShape,
      outputSchema: importLeadsOutputShape,
    },
    async ({ leads }) => {
      try {
        const imported = db.importLeads(leads);
        return createSuccessResult({ imported }, `Imported ${imported} leads.`);
      } catch (error) {
        return createErrorResult("Failed to import leads", error);
      }
    },
  );
}
