import { callAnthropicText } from "../lib/anthropic.js";
import { extractJsonObject } from "../lib/json.js";
import { loadPromptTemplate, renderPromptTemplate } from "../lib/prompts.js";
import type { Channel, GeneratedOutreach, LeadContext, Tone } from "../types.js";
import { formatLeadContext, normalizeSubject, normalizeWhitespace } from "./context.js";

export interface PolishRequest {
  systemPrompt: string;
  lead: LeadContext;
  channel: Channel;
  tone: Tone;
  draft: string | null;
}

interface PolishedOutreachPayload {
  subject?: unknown;
  body?: unknown;
}

const polishWithDraftSystemPrompt = loadPromptTemplate("src/prompts/polish-with-draft-system.md");
const polishUserPromptTemplate = loadPromptTemplate("src/prompts/polish-user.md");
const polishEmailJsonInstructionPrompt = loadPromptTemplate("src/prompts/polish-json-email.md").trim();
const polishLinkedInJsonInstructionPrompt = loadPromptTemplate("src/prompts/polish-json-linkedin.md").trim();
const polishDraftSectionTemplate = loadPromptTemplate("src/prompts/polish-draft-section.md");
const polishGenerateSectionPrompt = loadPromptTemplate("src/prompts/polish-generate-section.md").trim();

function buildPolishPrompt({ lead, channel, tone, draft }: PolishRequest): string {
  const instructions =
    channel === "linkedin"
      ? polishLinkedInJsonInstructionPrompt
      : polishEmailJsonInstructionPrompt;

  const draftSection = draft
    ? renderPromptTemplate(polishDraftSectionTemplate, { draft }).trim()
    : polishGenerateSectionPrompt;

  return renderPromptTemplate(polishUserPromptTemplate, {
    lead_context: formatLeadContext(lead, channel, tone),
    draft_section: draftSection.trimEnd(),
    json_instruction: instructions,
  }).trim();
}

function fallbackParseOutreach(rawText: string, channel: Channel): GeneratedOutreach {
  const trimmed = normalizeWhitespace(rawText.replace(/^```json|```$/gim, ""));

  if (channel === "linkedin") {
    return {
      subject: null,
      body: trimmed,
      wordCount: trimmed.split(/\s+/).filter(Boolean).length,
    };
  }

  const subjectMatch = trimmed.match(/^subject\s*:\s*(.+)$/im);
  const bodyMatch = trimmed.match(/body\s*:\s*([\s\S]+)$/im);
  const body = normalizeWhitespace(bodyMatch?.[1] ?? trimmed.replace(/^subject\s*:.*$/im, ""));
  const subject = normalizeSubject(subjectMatch?.[1] ?? "");

  return {
    subject: subject || null,
    body,
    wordCount: body.split(/\s+/).filter(Boolean).length,
  };
}

export async function polishOutreach(request: PolishRequest): Promise<GeneratedOutreach> {
  const system = request.draft ? polishWithDraftSystemPrompt : request.systemPrompt;

  const responseText = await callAnthropicText({
    system,
    userPrompt: buildPolishPrompt(request),
    maxTokens: request.channel === "linkedin" ? 250 : 350,
    temperature: 0.3,
  });

  try {
    const payload = extractJsonObject<PolishedOutreachPayload>(responseText);
    const body =
      typeof payload.body === "string" ? normalizeWhitespace(payload.body) : normalizeWhitespace("");

    if (!body) {
      throw new Error("Claude returned an empty body.");
    }

    if (request.channel === "linkedin") {
      return {
        subject: null,
        body,
        wordCount: body.split(/\s+/).filter(Boolean).length,
      };
    }

    const subject =
      typeof payload.subject === "string" && normalizeSubject(payload.subject)
        ? normalizeSubject(payload.subject)
        : null;

    return {
      subject,
      body,
      wordCount: body.split(/\s+/).filter(Boolean).length,
    };
  } catch {
    return fallbackParseOutreach(responseText, request.channel);
  }
}
