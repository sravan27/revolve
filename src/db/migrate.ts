import type { DatabaseClient } from "./queries.js";
import { createDatabaseClient, openDatabaseConnection } from "./queries.js";
import { loadProjectText } from "../lib/files.js";

export function initializeDatabase(dbPath: string): DatabaseClient {
  const database = openDatabaseConnection(dbPath);
  const schemaSql = loadProjectText("src/db/schema.sql");
  database.exec(schemaSql);

  const client = createDatabaseClient(database);

  if (client.countPromptVersions() === 0) {
    const baseSystemPrompt = loadProjectText("src/prompts/base-system.md");
    const seeded = client.createPromptVersion({
      version: "v1",
      systemPrompt: baseSystemPrompt,
      isActive: true,
    });
    client.setActivePromptVersion(seeded.id);
  } else {
    client.getActivePromptVersion();
  }

  return client;
}
