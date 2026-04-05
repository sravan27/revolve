import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { getPackageRoot } from "./files.js";

function stripMatchingQuotes(value: string): string {
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    return value.slice(1, -1);
  }

  return value;
}

function loadEnvFile(filePath: string): void {
  if (!existsSync(filePath)) {
    return;
  }

  const contents = readFileSync(filePath, "utf8");

  for (const rawLine of contents.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) {
      continue;
    }

    const normalized = line.startsWith("export ") ? line.slice(7).trim() : line;
    const separatorIndex = normalized.indexOf("=");
    if (separatorIndex <= 0) {
      continue;
    }

    const key = normalized.slice(0, separatorIndex).trim();
    const value = stripMatchingQuotes(normalized.slice(separatorIndex + 1).trim());

    if (!key || process.env[key] !== undefined) {
      continue;
    }

    process.env[key] = value;
  }
}

export function loadLocalEnv(): void {
  const cwdEnvPath = path.join(process.cwd(), ".env");
  loadEnvFile(cwdEnvPath);

  const packageRoot = getPackageRoot();
  const packageEnvPath = path.join(packageRoot, ".env");
  if (packageEnvPath !== cwdEnvPath) {
    loadEnvFile(packageEnvPath);
  }
}
