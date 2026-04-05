import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";

import { getErrorMessage } from "../lib/errors.js";

export function createSuccessResult<T extends Record<string, unknown>>(
  structuredContent: T,
  text: string,
): CallToolResult {
  return {
    content: [
      {
        type: "text",
        text,
      },
    ],
    structuredContent,
  };
}

export function createErrorResult(prefix: string, error: unknown): CallToolResult {
  return {
    content: [
      {
        type: "text",
        text: `${prefix}: ${getErrorMessage(error)}`,
      },
    ],
    isError: true,
  };
}
