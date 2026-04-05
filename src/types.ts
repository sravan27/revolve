import * as z from "zod/v4";

export const channelSchema = z.enum(["email", "linkedin"]);
export const toneSchema = z.enum(["professional", "casual", "provocative"]);
export const engagementEventSchema = z.enum([
  "sent",
  "opened",
  "replied",
  "positive_reply",
  "negative_reply",
  "meeting_booked",
]);

export type Channel = z.infer<typeof channelSchema>;
export type Tone = z.infer<typeof toneSchema>;
export type EngagementEvent = z.infer<typeof engagementEventSchema>;

export const leadShape = {
  name: z.string(),
  title: z.string().optional(),
  company: z.string(),
  industry: z.string().optional(),
  company_size: z.string().optional(),
  recent_signals: z.array(z.string()).default([]),
} as const;

export const leadSchema = z.object(leadShape);
export type LeadInput = z.infer<typeof leadSchema>;

export const generateOutreachInputShape = {
  lead_name: z.string(),
  title: z.string().optional(),
  company: z.string(),
  industry: z.string().optional(),
  company_size: z.string().optional(),
  recent_signals: z.array(z.string()).default([]),
  channel: channelSchema.default("email"),
  tone: toneSchema.default("professional"),
} as const;

export const generateOutreachInputSchema = z.object(generateOutreachInputShape);
export type GenerateOutreachInput = z.infer<typeof generateOutreachInputSchema>;

export const generateOutreachOutputShape = {
  subject: z.string().nullable(),
  body: z.string(),
  prompt_version: z.string(),
  quality_score: z.number().min(0).max(1),
  word_count: z.number().int().nonnegative(),
} as const;

export const generateOutreachOutputSchema = z.object(generateOutreachOutputShape);
export type GenerateOutreachOutput = z.infer<typeof generateOutreachOutputSchema>;

export const importLeadsInputShape = {
  leads: z.array(leadSchema),
} as const;

export const importLeadsInputSchema = z.object(importLeadsInputShape);
export type ImportLeadsInput = z.infer<typeof importLeadsInputSchema>;

export const importLeadsOutputShape = {
  imported: z.number().int().nonnegative(),
} as const;

export const importLeadsOutputSchema = z.object(importLeadsOutputShape);
export type ImportLeadsOutput = z.infer<typeof importLeadsOutputSchema>;

export const logEngagementInputShape = {
  email_id: z.string(),
  event: engagementEventSchema,
} as const;

export const logEngagementInputSchema = z.object(logEngagementInputShape);
export type LogEngagementInput = z.infer<typeof logEngagementInputSchema>;

export const logEngagementOutputShape = {
  logged: z.boolean(),
  prompt_version_stats_updated: z.boolean(),
} as const;

export const logEngagementOutputSchema = z.object(logEngagementOutputShape);
export type LogEngagementOutput = z.infer<typeof logEngagementOutputSchema>;

export const performanceHistoryEntrySchema = z.object({
  date: z.string(),
  old_score: z.number().min(0).max(1),
  new_score: z.number().min(0).max(1),
  kept: z.boolean(),
});

export type PerformanceHistoryEntry = z.infer<typeof performanceHistoryEntrySchema>;

export const getPerformanceOutputShape = {
  total_emails_generated: z.number().int().nonnegative(),
  total_sent: z.number().int().nonnegative(),
  total_replies: z.number().int().nonnegative(),
  reply_rate: z.number().min(0),
  positive_reply_rate: z.number().min(0),
  current_prompt_version: z.string(),
  current_eval_score: z.number().min(0).max(1),
  improvement_history: z.array(performanceHistoryEntrySchema),
} as const;

export const getPerformanceOutputSchema = z.object(getPerformanceOutputShape);
export type GetPerformanceOutput = z.infer<typeof getPerformanceOutputSchema>;

export const runImprovementOutputShape = {
  candidates_tested: z.number().int().nonnegative(),
  improvements_found: z.number().int().nonnegative(),
  new_active_version: z.string().nullable(),
  score_change: z.number(),
} as const;

export const runImprovementOutputSchema = z.object(runImprovementOutputShape);
export type RunImprovementOutput = z.infer<typeof runImprovementOutputSchema>;

export interface LeadRecord {
  id: string;
  name: string;
  title: string | null;
  company: string;
  industry: string | null;
  companySize: string | null;
  recentSignals: string[];
  source: string;
  createdAt: string;
}

export interface PromptVersionRecord {
  id: number;
  version: string;
  systemPrompt: string;
  evalScore: number;
  emailsGenerated: number;
  positiveReplyRate: number;
  isActive: boolean;
  createdAt: string;
}

export interface EmailRecord {
  id: string;
  leadId: string;
  promptVersionId: number;
  channel: Channel;
  subject: string | null;
  body: string;
  tone: Tone;
  evalScore: number | null;
  createdAt: string;
}

export interface EngagementRecord {
  id: string;
  emailId: string;
  eventType: EngagementEvent;
  createdAt: string;
}

export interface ImprovementLogRecord {
  id: number;
  baselineVersion: string;
  candidateVersion: string;
  baselineScore: number;
  candidateScore: number;
  kept: boolean;
  details: string | null;
  createdAt: string;
}

export interface EvaluationCriteria {
  c1: 0 | 1;
  c2: 0 | 1;
  c3: 0 | 1;
  c4: 0 | 1;
  c5: 0 | 1;
}

export interface EvaluationResult {
  criteria: EvaluationCriteria;
  score: number;
}

export interface GeneratedOutreach {
  subject: string | null;
  body: string;
  wordCount: number;
}

export interface PerformanceSummary {
  totalEmailsGenerated: number;
  totalSent: number;
  totalReplies: number;
  replyRate: number;
  positiveReplyRate: number;
  currentPromptVersion: string;
  currentEvalScore: number;
  improvementHistory: PerformanceHistoryEntry[];
}

export interface ImprovementCycleResult {
  candidatesTested: number;
  improvementsFound: number;
  newActiveVersion: string | null;
  scoreChange: number;
}

export interface LeadContext {
  name: string;
  title?: string;
  company: string;
  industry?: string;
  companySize?: string;
  recentSignals: string[];
}

export interface PromptCandidateComparison {
  baselineVersion: string;
  candidateVersion: string;
  baselineScore: number;
  candidateScore: number;
  kept: boolean;
  details: string;
}
