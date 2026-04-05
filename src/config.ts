import path from "node:path";

import { MissingConfigError } from "./lib/errors.js";
import { loadLocalEnv } from "./lib/env.js";
import { expandHomePath } from "./lib/files.js";

loadLocalEnv();

export type LogLevel = "debug" | "info" | "warn" | "error";

const DEFAULT_DB_PATH = "~/.revolve/revolve.db";
const LOG_LEVELS = new Set<LogLevel>(["debug", "info", "warn", "error"]);

function resolveDbPath(rawPath: string): string {
  const expanded = expandHomePath(rawPath);
  return path.isAbsolute(expanded) ? expanded : path.resolve(process.cwd(), expanded);
}

function resolveLogLevel(rawLevel: string | undefined): LogLevel {
  if (rawLevel && LOG_LEVELS.has(rawLevel as LogLevel)) {
    return rawLevel as LogLevel;
  }

  return "info";
}

export interface AppConfig {
  anthropicApiKey: string | null;
  ollamaBaseUrl: string;
  ollamaModel: string;
  claudeModel: string;
  dbPath: string;
  logLevel: LogLevel;
}

export const config: AppConfig = {
  anthropicApiKey: process.env.ANTHROPIC_API_KEY?.trim() || null,
  ollamaBaseUrl: process.env.OLLAMA_BASE_URL?.trim() || "http://localhost:11434",
  ollamaModel: process.env.OLLAMA_MODEL?.trim() || "qwen3:4b",
  claudeModel: process.env.CLAUDE_MODEL?.trim() || "claude-sonnet-4-20250514",
  dbPath: resolveDbPath(process.env.DB_PATH?.trim() || DEFAULT_DB_PATH),
  logLevel: resolveLogLevel(process.env.LOG_LEVEL),
};

export function requireAnthropicApiKey(): string {
  if (!config.anthropicApiKey) {
    throw new MissingConfigError(
      "ANTHROPIC_API_KEY is required for outreach generation, evaluation, and improvement.",
    );
  }

  return config.anthropicApiKey;
}
