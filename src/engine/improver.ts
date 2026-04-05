import { callAnthropicText } from "../lib/anthropic.js";
import { extractJsonObject } from "../lib/json.js";
import { logger } from "../lib/logger.js";
import { loadPromptTemplate, renderPromptTemplate } from "../lib/prompts.js";
import type {
  DatabaseClient,
} from "../db/queries.js";
import type {
  EvaluationCriteria,
  ImprovementCycleResult,
  LeadContext,
  PromptVersionRecord,
} from "../types.js";
import { generateOutreachWithPrompt } from "./outreach.js";

const candidateDimensions = [
  "hook strategy",
  "structure",
  "personalization depth",
] as const;

const improveSystemPrompt = loadPromptTemplate("src/prompts/improve-system.md");
const improveUserPromptTemplate = loadPromptTemplate("src/prompts/improve-user.md");

interface CandidatePromptResponse {
  prompt: string;
}

interface CandidateEvaluation {
  version: string;
  prompt: string;
  dimension: string;
  baselineScore: number;
  score: number;
  details: string;
}

function average(values: number[]): number {
  if (values.length === 0) {
    return 0;
  }

  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function toLeadContext(record: {
  name: string;
  title: string | null;
  company: string;
  industry: string | null;
  companySize: string | null;
  recentSignals: string[];
}): LeadContext {
  return {
    name: record.name,
    title: record.title ?? undefined,
    company: record.company,
    industry: record.industry ?? undefined,
    companySize: record.companySize ?? undefined,
    recentSignals: record.recentSignals,
  };
}

async function generateCandidatePrompt(
  baseline: PromptVersionRecord,
  dimension: string,
): Promise<string> {
  const responseText = await callAnthropicText({
    system: improveSystemPrompt,
    userPrompt: renderPromptTemplate(improveUserPromptTemplate, {
      score: baseline.evalScore.toFixed(2),
      dimension,
      baseline_prompt: baseline.systemPrompt,
    }).trim(),
    maxTokens: 700,
    temperature: 0.7,
  });

  try {
    const parsed = extractJsonObject<CandidatePromptResponse>(responseText);
    if (typeof parsed.prompt === "string" && parsed.prompt.trim()) {
      return parsed.prompt.trim();
    }
  } catch {
    // Fall through to the raw response fallback below.
  }

  return responseText.trim();
}

async function generateCandidatePrompts(baseline: PromptVersionRecord): Promise<
  Array<{ dimension: string; prompt: string }>
> {
  const generated = await Promise.all(
    candidateDimensions.map(async (dimension) => ({
      dimension,
      prompt: await generateCandidatePrompt(baseline, dimension),
    })),
  );

  const seen = new Set<string>([baseline.systemPrompt.trim()]);
  return generated.filter((candidate) => {
    const normalized = candidate.prompt.trim();
    if (!normalized || seen.has(normalized)) {
      return false;
    }

    seen.add(normalized);
    return true;
  });
}

async function generateAverageScoreForLeads(
  systemPrompt: string,
  leads: LeadContext[],
): Promise<{
  averageScore: number;
  samples: Array<{
    leadName: string;
    subject: string | null;
    score: number;
    criteria: EvaluationCriteria;
  }>;
}> {
  const results = await Promise.all(
    leads.map(async (lead) => generateOutreachWithPrompt({
      systemPrompt,
      lead,
      channel: "email",
      tone: "professional",
    })),
  );

  return {
    averageScore: average(results.map((result) => result.qualityScore)),
    samples: results.map((result, index) => ({
      leadName: leads[index].name,
      subject: result.subject,
      score: result.qualityScore,
      criteria: result.evaluation.criteria,
    })),
  };
}

function ensureCandidatePromptVersion(db: DatabaseClient, prompt: string): PromptVersionRecord {
  const existing = db.getPromptVersionBySystemPrompt(prompt);
  if (existing) {
    return existing;
  }

  return db.createPromptVersion({
    version: db.getNextPromptVersionLabel(),
    systemPrompt: prompt,
    isActive: false,
  });
}

export async function runImprovementCycle(db: DatabaseClient): Promise<ImprovementCycleResult> {
  const baseline = db.getActivePromptVersion();
  const availableLeads = db.getRandomLeads(1);
  if (availableLeads.length === 0) {
    logger.warn("Improvement cycle skipped because there are no leads in the database.");
    return {
      candidatesTested: 0,
      improvementsFound: 0,
      newActiveVersion: null,
      scoreChange: 0,
    };
  }

  const candidates = await generateCandidatePrompts(baseline);

  if (candidates.length === 0) {
    logger.info("Improvement cycle found no unique candidate prompts to test.");
    return {
      candidatesTested: 0,
      improvementsFound: 0,
      newActiveVersion: null,
      scoreChange: 0,
    };
  }

  const evaluations: CandidateEvaluation[] = [];

  for (const candidate of candidates) {
    const sampledLeads = db.getRandomLeads(5);
    if (sampledLeads.length === 0) {
      logger.warn("Improvement cycle skipped because there are no leads in the database.");
      return {
        candidatesTested: 0,
        improvementsFound: 0,
        newActiveVersion: null,
        scoreChange: 0,
      };
    }

    const testLeads = sampledLeads.map(toLeadContext);
    const baselineResult = await generateAverageScoreForLeads(baseline.systemPrompt, testLeads);
    const candidateRecord = ensureCandidatePromptVersion(db, candidate.prompt);
    const candidateResult = await generateAverageScoreForLeads(candidateRecord.systemPrompt, testLeads);

    evaluations.push({
      version: candidateRecord.version,
      prompt: candidateRecord.systemPrompt,
      dimension: candidate.dimension,
      baselineScore: baselineResult.averageScore,
      score: candidateResult.averageScore,
      details: JSON.stringify({
        dimension: candidate.dimension,
        leads: testLeads.map((lead) => lead.name),
        baseline: baselineResult,
        candidate: candidateResult,
      }),
    });
  }

  const bestCandidate = evaluations
    .filter((evaluation) => evaluation.score > evaluation.baselineScore + 0.05)
    .sort((left, right) => right.score - left.score)[0];

  for (const evaluation of evaluations) {
    db.logImprovement({
      baselineVersion: baseline.version,
      candidateVersion: evaluation.version,
      baselineScore: evaluation.baselineScore,
      candidateScore: evaluation.score,
      kept: bestCandidate?.version === evaluation.version,
      details: evaluation.details,
    });
  }

  if (!bestCandidate) {
    logger.info(
      `Improvement cycle complete. Tested ${evaluations.length} candidates. No candidate cleared the 5% threshold.`,
    );
    return {
      candidatesTested: evaluations.length,
      improvementsFound: 0,
      newActiveVersion: null,
      scoreChange: 0,
    };
  }

  const promoted = db.getPromptVersionByVersion(bestCandidate.version);
  if (!promoted) {
    throw new Error(`Candidate prompt version ${bestCandidate.version} disappeared before promotion.`);
  }

  db.updatePromptVersionEvalScore(promoted.id, bestCandidate.score);
  db.setActivePromptVersion(promoted.id);

  logger.info(
    `Improvement cycle complete. Tested ${evaluations.length} candidates. Best: ${bestCandidate.version} (${bestCandidate.score.toFixed(2)}).`,
  );

  return {
    candidatesTested: evaluations.length,
    improvementsFound: 1,
    newActiveVersion: bestCandidate.version,
    scoreChange: bestCandidate.score - bestCandidate.baselineScore,
  };
}
