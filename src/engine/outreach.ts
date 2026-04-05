import { generateLocalDraft } from "./drafter.js";
import { evaluateOutreach } from "./evaluator.js";
import { countWords } from "./context.js";
import { polishOutreach } from "./polisher.js";
import type {
  Channel,
  EvaluationResult,
  GeneratedOutreach,
  LeadContext,
  Tone,
} from "../types.js";

export interface GenerateOutreachRequest {
  systemPrompt: string;
  lead: LeadContext;
  channel: Channel;
  tone: Tone;
}

export interface GeneratedAndEvaluatedOutreach extends GeneratedOutreach {
  qualityScore: number;
  evaluation: EvaluationResult;
}

export async function generateOutreachWithPrompt({
  systemPrompt,
  lead,
  channel,
  tone,
}: GenerateOutreachRequest): Promise<GeneratedAndEvaluatedOutreach> {
  const draft = await generateLocalDraft({
    systemPrompt,
    lead,
    channel,
    tone,
  });

  const polished = await polishOutreach({
    systemPrompt,
    lead,
    channel,
    tone,
    draft,
  });

  const evaluation = await evaluateOutreach({
    subject: polished.subject,
    body: polished.body,
    lead,
  });

  return {
    ...polished,
    wordCount: countWords(polished.body),
    qualityScore: evaluation.score,
    evaluation,
  };
}
