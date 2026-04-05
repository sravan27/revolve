#!/usr/bin/env node

import { config } from "../src/config.js";
import { initializeDatabase } from "../src/db/migrate.js";
import { runImprovementCycle } from "../src/engine/improver.js";
import { logger } from "../src/lib/logger.js";

async function main(): Promise<void> {
  const db = initializeDatabase(config.dbPath);

  try {
    const result = await runImprovementCycle(db);
    logger.info(`Nightly improvement result: ${JSON.stringify(result)}`);
  } finally {
    db.close();
  }
}

main().catch((error) => {
  logger.error("Nightly improvement run failed.", error);
  process.exit(1);
});
