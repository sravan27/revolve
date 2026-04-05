import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import type { DatabaseClient } from "../db/queries.js";
import { generateOutreachWithPrompt } from "../engine/outreach.js";
import {
  generateOutreachInputShape,
  generateOutreachOutputShape,
  type GenerateOutreachInput,
  type LeadContext,
} from "../types.js";
import { createErrorResult, createSuccessResult } from "./helpers.js";

function toLeadContext(input: GenerateOutreachInput): LeadContext {
  return {
    name: input.lead_name,
    title: input.title,
    company: input.company,
    industry: input.industry,
    companySize: input.company_size,
    recentSignals: input.recent_signals,
  };
}

export function registerGenerateOutreachTool(server: McpServer, db: DatabaseClient): void {
  server.registerTool(
    "generate_outreach",
    {
      title: "Generate Outreach",
      description:
        "Generate a hyper-personalized cold email or LinkedIn message, store it, and score its quality.",
      inputSchema: generateOutreachInputShape,
      outputSchema: generateOutreachOutputShape,
    },
    async (input) => {
      try {
        const activePrompt = db.getActivePromptVersion();
        const leadContext = toLeadContext(input);
        const generated = await generateOutreachWithPrompt({
          systemPrompt: activePrompt.systemPrompt,
          lead: leadContext,
          channel: input.channel,
          tone: input.tone,
        });

        const lead = db.upsertLead({
          name: input.lead_name,
          title: input.title,
          company: input.company,
          industry: input.industry,
          company_size: input.company_size,
          recent_signals: input.recent_signals,
          source: "manual",
        });

        const email = db.createEmail({
          leadId: lead.id,
          promptVersionId: activePrompt.id,
          channel: input.channel,
          subject: input.channel === "linkedin" ? null : generated.subject,
          body: generated.body,
          tone: input.tone,
          evalScore: generated.qualityScore,
        });

        const output = {
          subject: input.channel === "linkedin" ? null : generated.subject,
          body: generated.body,
          prompt_version: activePrompt.version,
          quality_score: generated.qualityScore,
          word_count: generated.wordCount,
        };

        const lines = [
          `Prompt version: ${output.prompt_version}`,
          `Quality score: ${output.quality_score.toFixed(2)}`,
          `Word count: ${output.word_count}`,
          `Email ID: ${email.id}`,
        ];

        if (output.subject) {
          lines.push(`Subject: ${output.subject}`);
        }
        lines.push(`Body: ${output.body}`);

        return createSuccessResult(output, lines.join("\n"));
      } catch (error) {
        return createErrorResult("Failed to generate outreach", error);
      }
    },
  );
}
