import { config } from "../config.js";
import { getErrorMessage } from "../lib/errors.js";
import { fetchWithTimeout } from "../lib/http.js";
import { logger } from "../lib/logger.js";
import { loadPromptTemplate, renderPromptTemplate } from "../lib/prompts.js";
import type { Channel, LeadContext, Tone } from "../types.js";
import { formatLeadContext } from "./context.js";

interface OllamaGenerateResponse {
  response?: string;
}

const draftUserPromptTemplate = loadPromptTemplate("src/prompts/draft-user.md");
const draftEmailInstructionPrompt = loadPromptTemplate("src/prompts/draft-channel-email.md").trim();
const draftLinkedInInstructionPrompt = loadPromptTemplate("src/prompts/draft-channel-linkedin.md").trim();

export interface DraftRequest {
  systemPrompt: string;
  lead: LeadContext;
  channel: Channel;
  tone: Tone;
}

function buildDraftPrompt({ lead, channel, tone }: DraftRequest): string {
  const linkedInInstruction =
    channel === "linkedin"
      ? draftLinkedInInstructionPrompt
      : draftEmailInstructionPrompt;

  return renderPromptTemplate(draftUserPromptTemplate, {
    lead_context: formatLeadContext(lead, channel, tone),
    channel_instruction: linkedInInstruction,
  }).trim();
}

export async function generateLocalDraft(request: DraftRequest): Promise<string | null> {
  try {
    const response = await fetchWithTimeout(
      new URL("/api/generate", config.ollamaBaseUrl),
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify({
          model: config.ollamaModel,
          system: request.systemPrompt,
          prompt: buildDraftPrompt(request),
          stream: false,
        }),
      },
      30_000,
    );

    if (!response.ok) {
      logger.warn(`Ollama returned ${response.status}. Falling back to Claude-only generation.`);
      return null;
    }

    const payload = (await response.json()) as OllamaGenerateResponse;
    const draft = payload.response?.trim();

    if (!draft) {
      logger.warn("Ollama returned an empty draft. Falling back to Claude-only generation.");
      return null;
    }

    return draft;
  } catch (error) {
    logger.warn(
      `Ollama is unavailable. Falling back to Claude-only generation. ${getErrorMessage(error)}`,
    );
    return null;
  }
}
