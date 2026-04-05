import * as z from "zod/v4";

import { callAnthropicText } from "../lib/anthropic.js";
import { extractJsonObject } from "../lib/json.js";
import { loadProjectText } from "../lib/files.js";
import type { EvaluationResult, LeadContext } from "../types.js";
import { formatLeadContext } from "./context.js";

const evaluatorResponseSchema = z.object({
  c1: z.union([z.literal(0), z.literal(1)]),
  c2: z.union([z.literal(0), z.literal(1)]),
  c3: z.union([z.literal(0), z.literal(1)]),
  c4: z.union([z.literal(0), z.literal(1)]),
  c5: z.union([z.literal(0), z.literal(1)]),
});

const evalCriteriaPrompt = loadProjectText("src/prompts/eval-criteria.md");

export interface EvaluateOutreachRequest {
  subject: string | null;
  body: string;
  lead: LeadContext;
}

export async function evaluateOutreach({
  subject,
  body,
  lead,
}: EvaluateOutreachRequest): Promise<EvaluationResult> {
  const responseText = await callAnthropicText({
    system: evalCriteriaPrompt,
    userPrompt: [
      formatLeadContext(lead, "email", "professional"),
      "",
      `Subject: ${subject ?? "(none)"}`,
      `Body: ${body}`,
    ].join("\n"),
    maxTokens: 120,
    temperature: 0,
  });

  const parsed = evaluatorResponseSchema.parse(extractJsonObject(responseText));
  const score = (parsed.c1 + parsed.c2 + parsed.c3 + parsed.c4 + parsed.c5) / 5;

  return {
    criteria: parsed,
    score,
  };
}
