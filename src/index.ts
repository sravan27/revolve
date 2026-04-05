#!/usr/bin/env node

import { pathToFileURL } from "node:url";

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

import { config } from "./config.js";
import { initializeDatabase } from "./db/migrate.js";
import { loadProjectText } from "./lib/files.js";
import { logger } from "./lib/logger.js";
import { registerGenerateOutreachTool } from "./tools/generate-outreach.js";
import { registerGetPerformanceTool } from "./tools/get-performance.js";
import { registerImportLeadsTool } from "./tools/import-leads.js";
import { registerLogEngagementTool } from "./tools/log-engagement.js";
import { registerRunImprovementTool } from "./tools/run-improvement.js";

function readPackageVersion(): string {
  const packageJson = JSON.parse(loadProjectText("package.json")) as {
    version?: string;
  };
  return packageJson.version ?? "0.0.0";
}

function isDirectExecution(metaUrl: string): boolean {
  const entryPoint = process.argv[1];
  return entryPoint ? metaUrl === pathToFileURL(entryPoint).href : false;
}

export async function main(): Promise<void> {
  const db = initializeDatabase(config.dbPath);
  const server = new McpServer({
    name: "revolve",
    version: readPackageVersion(),
  });

  if (!config.anthropicApiKey) {
    logger.warn(
      "ANTHROPIC_API_KEY is not configured. Generation, evaluation, and improvement tools will return clear errors until it is set.",
    );
  }

  registerGenerateOutreachTool(server, db);
  registerImportLeadsTool(server, db);
  registerLogEngagementTool(server, db);
  registerGetPerformanceTool(server, db);
  registerRunImprovementTool(server, db);

  const transport = new StdioServerTransport();

  let shuttingDown = false;
  const shutdown = async (signal: string): Promise<void> => {
    if (shuttingDown) {
      return;
    }

    shuttingDown = true;
    logger.info(`Received ${signal}. Shutting down Revolve MCP server.`);

    try {
      await server.close();
    } catch (error) {
      logger.error("Failed to close MCP server cleanly.", error);
    }

    db.close();
  };

  process.on("SIGINT", () => {
    void shutdown("SIGINT").finally(() => process.exit(0));
  });
  process.on("SIGTERM", () => {
    void shutdown("SIGTERM").finally(() => process.exit(0));
  });

  await server.connect(transport);
  logger.info("Revolve MCP server is running on stdio.");
}

if (isDirectExecution(import.meta.url)) {
  main().catch((error) => {
    logger.error("Failed to start Revolve MCP server.", error);
    process.exit(1);
  });
}
