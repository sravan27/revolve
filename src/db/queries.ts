import { randomUUID } from "node:crypto";

import Database from "better-sqlite3";

import type {
  Channel,
  EmailRecord,
  EngagementEvent,
  EngagementRecord,
  ImprovementLogRecord,
  LeadInput,
  LeadRecord,
  PerformanceHistoryEntry,
  PerformanceSummary,
  PromptVersionRecord,
  Tone,
} from "../types.js";
import { ensureParentDirectory } from "../lib/files.js";

interface LeadRow {
  id: string;
  name: string;
  title: string | null;
  company: string;
  industry: string | null;
  company_size: string | null;
  recent_signals: string;
  source: string;
  created_at: string;
}

interface PromptVersionRow {
  id: number;
  version: string;
  system_prompt: string;
  eval_score: number | null;
  emails_generated: number | null;
  positive_reply_rate: number | null;
  is_active: number;
  created_at: string;
}

interface EmailRow {
  id: string;
  lead_id: string;
  prompt_version_id: number;
  channel: Channel;
  subject: string | null;
  body: string;
  tone: Tone;
  eval_score: number | null;
  created_at: string;
}

interface EngagementRow {
  id: string;
  email_id: string;
  event_type: EngagementEvent;
  created_at: string;
}

interface ImprovementLogRow {
  id: number;
  baseline_version: string;
  candidate_version: string;
  baseline_score: number;
  candidate_score: number;
  kept: number;
  details: string | null;
  created_at: string;
}

interface CountRow {
  count: number;
}

interface RateRow {
  rate: number | null;
}

interface VersionOnlyRow {
  version: string;
}

interface PerformanceCountRow {
  total_emails_generated: number;
  total_sent: number;
  total_replies: number;
  total_positive_replies: number;
}

function parseRecentSignals(rawValue: string): string[] {
  try {
    const parsed = JSON.parse(rawValue) as unknown;
    if (Array.isArray(parsed) && parsed.every((entry) => typeof entry === "string")) {
      return parsed;
    }
  } catch {
    return [];
  }

  return [];
}

function mapLead(row: LeadRow): LeadRecord {
  return {
    id: row.id,
    name: row.name,
    title: row.title,
    company: row.company,
    industry: row.industry,
    companySize: row.company_size,
    recentSignals: parseRecentSignals(row.recent_signals),
    source: row.source,
    createdAt: row.created_at,
  };
}

function mapPromptVersion(row: PromptVersionRow): PromptVersionRecord {
  return {
    id: row.id,
    version: row.version,
    systemPrompt: row.system_prompt,
    evalScore: row.eval_score ?? 0,
    emailsGenerated: row.emails_generated ?? 0,
    positiveReplyRate: row.positive_reply_rate ?? 0,
    isActive: row.is_active === 1,
    createdAt: row.created_at,
  };
}

function mapEmail(row: EmailRow): EmailRecord {
  return {
    id: row.id,
    leadId: row.lead_id,
    promptVersionId: row.prompt_version_id,
    channel: row.channel,
    subject: row.subject,
    body: row.body,
    tone: row.tone,
    evalScore: row.eval_score,
    createdAt: row.created_at,
  };
}

function mapEngagement(row: EngagementRow): EngagementRecord {
  return {
    id: row.id,
    emailId: row.email_id,
    eventType: row.event_type,
    createdAt: row.created_at,
  };
}

function mapImprovementLog(row: ImprovementLogRow): ImprovementLogRecord {
  return {
    id: row.id,
    baselineVersion: row.baseline_version,
    candidateVersion: row.candidate_version,
    baselineScore: row.baseline_score,
    candidateScore: row.candidate_score,
    kept: row.kept === 1,
    details: row.details,
    createdAt: row.created_at,
  };
}

export function openDatabaseConnection(dbPath: string): Database.Database {
  ensureParentDirectory(dbPath);

  const database = new Database(dbPath);
  database.pragma("journal_mode = WAL");
  database.pragma("foreign_keys = ON");
  database.pragma("synchronous = NORMAL");

  return database;
}

export interface CreateLeadParams extends LeadInput {
  source?: string;
}

export interface CreateEmailParams {
  leadId: string;
  promptVersionId: number;
  channel: Channel;
  subject: string | null;
  body: string;
  tone: Tone;
  evalScore: number;
}

export interface CreatePromptVersionParams {
  version: string;
  systemPrompt: string;
  evalScore?: number;
  isActive?: boolean;
}

export interface LogImprovementParams {
  baselineVersion: string;
  candidateVersion: string;
  baselineScore: number;
  candidateScore: number;
  kept: boolean;
  details: string;
}

export interface DatabaseClient {
  close(): void;
  countPromptVersions(): number;
  getActivePromptVersion(): PromptVersionRecord;
  getPromptVersionByVersion(version: string): PromptVersionRecord | null;
  getPromptVersionBySystemPrompt(systemPrompt: string): PromptVersionRecord | null;
  listPromptVersions(): PromptVersionRecord[];
  getNextPromptVersionLabel(): string;
  createPromptVersion(params: CreatePromptVersionParams): PromptVersionRecord;
  setActivePromptVersion(promptVersionId: number): PromptVersionRecord;
  updatePromptVersionEvalScore(promptVersionId: number, evalScore: number): PromptVersionRecord;
  createLead(params: CreateLeadParams): LeadRecord;
  upsertLead(params: CreateLeadParams): LeadRecord;
  importLeads(leads: LeadInput[]): number;
  getRandomLeads(limit: number): LeadRecord[];
  createEmail(params: CreateEmailParams): EmailRecord;
  getEmailById(emailId: string): EmailRecord | null;
  createEngagement(emailId: string, eventType: EngagementEvent): EngagementRecord;
  refreshPromptVersionStats(promptVersionId: number): PromptVersionRecord;
  logImprovement(params: LogImprovementParams): ImprovementLogRecord;
  getPerformanceSummary(): PerformanceSummary;
  listImprovementHistory(limit?: number): PerformanceHistoryEntry[];
}

export function createDatabaseClient(database: Database.Database): DatabaseClient {
  const countPromptVersionsStatement = database.prepare<[], CountRow>(
    "SELECT COUNT(*) AS count FROM prompt_versions",
  );
  const selectActivePromptVersionStatement = database.prepare<[], PromptVersionRow>(
    "SELECT * FROM prompt_versions WHERE is_active = 1 ORDER BY id DESC LIMIT 1",
  );
  const selectPromptVersionByVersionStatement = database.prepare<[string], PromptVersionRow>(
    "SELECT * FROM prompt_versions WHERE version = ? LIMIT 1",
  );
  const selectPromptVersionByIdStatement = database.prepare<[number], PromptVersionRow>(
    "SELECT * FROM prompt_versions WHERE id = ? LIMIT 1",
  );
  const selectPromptVersionBySystemPromptStatement = database.prepare<[string], PromptVersionRow>(
    "SELECT * FROM prompt_versions WHERE system_prompt = ? LIMIT 1",
  );
  const listPromptVersionsStatement = database.prepare<[], PromptVersionRow>(
    "SELECT * FROM prompt_versions ORDER BY id ASC",
  );
  const listPromptVersionNamesStatement = database.prepare<[], VersionOnlyRow>(
    "SELECT version FROM prompt_versions ORDER BY id ASC",
  );
  const insertPromptVersionStatement = database.prepare<
    [string, string, number, number],
    Database.RunResult
  >(
    `
      INSERT INTO prompt_versions (version, system_prompt, eval_score, is_active)
      VALUES (?, ?, ?, ?)
    `,
  );
  const updatePromptVersionEvalScoreStatement = database.prepare<[number, number], Database.RunResult>(
    "UPDATE prompt_versions SET eval_score = ? WHERE id = ?",
  );
  const clearActivePromptVersionsStatement = database.prepare<[], Database.RunResult>(
    "UPDATE prompt_versions SET is_active = 0 WHERE is_active = 1",
  );
  const setActivePromptVersionStatement = database.prepare<[number], Database.RunResult>(
    "UPDATE prompt_versions SET is_active = 1 WHERE id = ?",
  );

  const insertLeadStatement = database.prepare<
    [string, string, string | null, string, string | null, string | null, string, string],
    Database.RunResult
  >(
    `
      INSERT INTO leads (id, name, title, company, industry, company_size, recent_signals, source)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `,
  );
  const selectRandomLeadsStatement = database.prepare<[number], LeadRow>(
    "SELECT * FROM leads ORDER BY RANDOM() LIMIT ?",
  );
  const selectLeadByIdentityStatement = database.prepare<[string, string, string | null, string | null], LeadRow>(
    `
      SELECT *
      FROM leads
      WHERE lower(name) = lower(?)
        AND lower(company) = lower(?)
        AND (
          ? IS NULL
          OR title IS NULL
          OR lower(COALESCE(title, '')) = lower(COALESCE(?, ''))
        )
      ORDER BY created_at ASC
      LIMIT 1
    `,
  );
  const updateLeadStatement = database.prepare<
    [string | null, string | null, string | null, string, string],
    Database.RunResult
  >(
    `
      UPDATE leads
      SET
        title = ?,
        industry = ?,
        company_size = ?,
        recent_signals = ?
      WHERE id = ?
    `,
  );

  const insertEmailStatement = database.prepare<
    [string, string, number, Channel, string | null, string, Tone, number],
    Database.RunResult
  >(
    `
      INSERT INTO emails (id, lead_id, prompt_version_id, channel, subject, body, tone, eval_score)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `,
  );
  const selectEmailByIdStatement = database.prepare<[string], EmailRow>(
    "SELECT * FROM emails WHERE id = ? LIMIT 1",
  );

  const insertEngagementStatement = database.prepare<[string, string, EngagementEvent], Database.RunResult>(
    "INSERT INTO engagement (id, email_id, event_type) VALUES (?, ?, ?)",
  );

  const selectPromptVersionStatsStatement = database.prepare<
    [number, number],
    {
      avg_eval_score: number | null;
      emails_generated: number;
      positive_reply_rate: number | null;
    }
  >(
    `
      SELECT
        COALESCE(AVG(eval_score), 0) AS avg_eval_score,
        COUNT(*) AS emails_generated,
        (
          SELECT COALESCE(
            CAST(COUNT(DISTINCT CASE WHEN g.event_type = 'positive_reply' THEN g.email_id END) AS REAL) /
            NULLIF(COUNT(DISTINCT CASE WHEN g.event_type = 'sent' THEN g.email_id END), 0),
            0
          )
          FROM engagement g
          INNER JOIN emails e2 ON e2.id = g.email_id
          WHERE e2.prompt_version_id = ?
        ) AS positive_reply_rate
      FROM emails
      WHERE prompt_version_id = ?
    `,
  );
  const updatePromptVersionStatsStatement = database.prepare<
    [number, number, number, number],
    Database.RunResult
  >(
    `
      UPDATE prompt_versions
      SET eval_score = ?, emails_generated = ?, positive_reply_rate = ?
      WHERE id = ?
    `,
  );

  const insertImprovementLogStatement = database.prepare<
    [string, string, number, number, number, string],
    Database.RunResult
  >(
    `
      INSERT INTO improvement_logs (
        baseline_version,
        candidate_version,
        baseline_score,
        candidate_score,
        kept,
        details
      )
      VALUES (?, ?, ?, ?, ?, ?)
    `,
  );
  const selectImprovementLogByIdStatement = database.prepare<[number], ImprovementLogRow>(
    "SELECT * FROM improvement_logs WHERE id = ? LIMIT 1",
  );
  const listImprovementHistoryStatement = database.prepare<[number], ImprovementLogRow>(
    "SELECT * FROM improvement_logs ORDER BY created_at DESC, id DESC LIMIT ?",
  );

  const performanceCountsStatement = database.prepare<[], PerformanceCountRow>(
    `
      SELECT
        COUNT(DISTINCT e.id) AS total_emails_generated,
        COUNT(DISTINCT CASE WHEN g.event_type = 'sent' THEN g.email_id END) AS total_sent,
        COUNT(
          DISTINCT CASE
            WHEN g.event_type IN ('replied', 'positive_reply', 'negative_reply') THEN g.email_id
          END
        ) AS total_replies,
        COUNT(DISTINCT CASE WHEN g.event_type = 'positive_reply' THEN g.email_id END) AS total_positive_replies
      FROM emails e
      LEFT JOIN engagement g ON g.email_id = e.id
    `,
  );
  const currentPromptVersionStatement = database.prepare<[], PromptVersionRow>(
    "SELECT * FROM prompt_versions WHERE is_active = 1 ORDER BY id DESC LIMIT 1",
  );

  const createLead = (params: CreateLeadParams): LeadRecord => {
    const leadId = randomUUID().replaceAll("-", "");
    const normalizedSignals = JSON.stringify(params.recent_signals);

    insertLeadStatement.run(
      leadId,
      params.name,
      params.title ?? null,
      params.company,
      params.industry ?? null,
      params.company_size ?? null,
      normalizedSignals,
      params.source ?? "manual",
    );

    return {
      id: leadId,
      name: params.name,
      title: params.title ?? null,
      company: params.company,
      industry: params.industry ?? null,
      companySize: params.company_size ?? null,
      recentSignals: params.recent_signals,
      source: params.source ?? "manual",
      createdAt: new Date().toISOString(),
    };
  };

  const upsertLead = (params: CreateLeadParams): LeadRecord => {
    const existing = selectLeadByIdentityStatement.get(
      params.name,
      params.company,
      params.title ?? null,
      params.title ?? null,
    );

    if (!existing) {
      return createLead(params);
    }

    const existingSignals = parseRecentSignals(existing.recent_signals);
    const mergedSignals = Array.from(new Set([...existingSignals, ...params.recent_signals]));
    const nextTitle = params.title ?? existing.title;
    const nextIndustry = params.industry ?? existing.industry;
    const nextCompanySize = params.company_size ?? existing.company_size;

    updateLeadStatement.run(
      nextTitle,
      nextIndustry,
      nextCompanySize,
      JSON.stringify(mergedSignals),
      existing.id,
    );

    return {
      id: existing.id,
      name: existing.name,
      title: nextTitle,
      company: existing.company,
      industry: nextIndustry,
      companySize: nextCompanySize,
      recentSignals: mergedSignals,
      source: existing.source,
      createdAt: existing.created_at,
    };
  };

  const importLeadsTransaction = database.transaction((leads: LeadInput[]): number => {
    for (const lead of leads) {
      upsertLead({
        ...lead,
        source: "import",
      });
    }

    return leads.length;
  });

  const setActivePromptVersionTransaction = database.transaction((promptVersionId: number): PromptVersionRecord => {
    clearActivePromptVersionsStatement.run();
    setActivePromptVersionStatement.run(promptVersionId);

    const updated = selectPromptVersionByIdStatement.get(promptVersionId);
    if (!updated) {
      throw new Error(`Prompt version ${promptVersionId} was not found after activation.`);
    }

    return mapPromptVersion(updated);
  });

  const refreshPromptVersionStatsInternal = (promptVersionId: number): PromptVersionRecord => {
    const stats = selectPromptVersionStatsStatement.get(promptVersionId, promptVersionId);
    if (!stats) {
      throw new Error(`Prompt version stats for ${promptVersionId} could not be calculated.`);
    }

    const currentPromptVersion = selectPromptVersionByIdStatement.get(promptVersionId);
    if (!currentPromptVersion) {
      throw new Error(`Prompt version ${promptVersionId} was not found during stats refresh.`);
    }

    const nextEvalScore =
      stats.emails_generated > 0 ? stats.avg_eval_score ?? 0 : currentPromptVersion.eval_score ?? 0;
    updatePromptVersionStatsStatement.run(
      nextEvalScore,
      stats.emails_generated,
      stats.positive_reply_rate ?? 0,
      promptVersionId,
    );

    const promptVersion = selectPromptVersionByIdStatement.get(promptVersionId);
    if (!promptVersion) {
      throw new Error(`Prompt version ${promptVersionId} was not found after stats refresh.`);
    }

    return mapPromptVersion(promptVersion);
  };

  return {
    close(): void {
      database.close();
    },

    countPromptVersions(): number {
      const row = countPromptVersionsStatement.get();
      if (!row) {
        return 0;
      }

      return row.count;
    },

    getActivePromptVersion(): PromptVersionRecord {
      const row = selectActivePromptVersionStatement.get();
      if (!row) {
        throw new Error("No active prompt version found.");
      }

      return mapPromptVersion(row);
    },

    getPromptVersionByVersion(version: string): PromptVersionRecord | null {
      const row = selectPromptVersionByVersionStatement.get(version);
      return row ? mapPromptVersion(row) : null;
    },

    getPromptVersionBySystemPrompt(systemPrompt: string): PromptVersionRecord | null {
      const row = selectPromptVersionBySystemPromptStatement.get(systemPrompt);
      return row ? mapPromptVersion(row) : null;
    },

    listPromptVersions(): PromptVersionRecord[] {
      return listPromptVersionsStatement.all().map(mapPromptVersion);
    },

    getNextPromptVersionLabel(): string {
      const versions = listPromptVersionNamesStatement.all().map((row) => row.version);
      const highest = versions.reduce((max, version) => {
        const match = /^v(\d+)$/.exec(version.trim());
        if (!match) {
          return max;
        }

        return Math.max(max, Number(match[1]));
      }, 0);

      return `v${highest + 1}`;
    },

    createPromptVersion(params: CreatePromptVersionParams): PromptVersionRecord {
      insertPromptVersionStatement.run(
        params.version,
        params.systemPrompt.trim(),
        params.evalScore ?? 0,
        params.isActive ? 1 : 0,
      );

      const row = selectPromptVersionByVersionStatement.get(params.version);
      if (!row) {
        throw new Error(`Prompt version ${params.version} was not found after insert.`);
      }

      return mapPromptVersion(row);
    },

    setActivePromptVersion(promptVersionId: number): PromptVersionRecord {
      return setActivePromptVersionTransaction(promptVersionId);
    },

    updatePromptVersionEvalScore(promptVersionId: number, evalScore: number): PromptVersionRecord {
      updatePromptVersionEvalScoreStatement.run(evalScore, promptVersionId);
      const row = selectPromptVersionByIdStatement.get(promptVersionId);
      if (!row) {
        throw new Error(`Prompt version ${promptVersionId} was not found after eval score update.`);
      }

      return mapPromptVersion(row);
    },

    createLead,

    upsertLead,

    importLeads(leads: LeadInput[]): number {
      return importLeadsTransaction(leads);
    },

    getRandomLeads(limit: number): LeadRecord[] {
      return selectRandomLeadsStatement.all(limit).map(mapLead);
    },

    createEmail(params: CreateEmailParams): EmailRecord {
      const emailId = randomUUID().replaceAll("-", "");

      insertEmailStatement.run(
        emailId,
        params.leadId,
        params.promptVersionId,
        params.channel,
        params.subject,
        params.body,
        params.tone,
        params.evalScore,
      );

      refreshPromptVersionStatsInternal(params.promptVersionId);

      return {
        id: emailId,
        leadId: params.leadId,
        promptVersionId: params.promptVersionId,
        channel: params.channel,
        subject: params.subject,
        body: params.body,
        tone: params.tone,
        evalScore: params.evalScore,
        createdAt: new Date().toISOString(),
      };
    },

    getEmailById(emailId: string): EmailRecord | null {
      const row = selectEmailByIdStatement.get(emailId);
      return row ? mapEmail(row) : null;
    },

    createEngagement(emailId: string, eventType: EngagementEvent): EngagementRecord {
      const engagementId = randomUUID().replaceAll("-", "");
      insertEngagementStatement.run(engagementId, emailId, eventType);

      const email = selectEmailByIdStatement.get(emailId);
      if (!email) {
        throw new Error(`Email ${emailId} was not found while refreshing prompt metrics.`);
      }

      refreshPromptVersionStatsInternal(email.prompt_version_id);

      return mapEngagement({
        id: engagementId,
        email_id: emailId,
        event_type: eventType,
        created_at: new Date().toISOString(),
      });
    },

    refreshPromptVersionStats(promptVersionId: number): PromptVersionRecord {
      return refreshPromptVersionStatsInternal(promptVersionId);
    },

    logImprovement(params: LogImprovementParams): ImprovementLogRecord {
      const result = insertImprovementLogStatement.run(
        params.baselineVersion,
        params.candidateVersion,
        params.baselineScore,
        params.candidateScore,
        params.kept ? 1 : 0,
        params.details,
      );
      const row = selectImprovementLogByIdStatement.get(Number(result.lastInsertRowid));
      if (!row) {
        throw new Error("Improvement log insert failed.");
      }

      return mapImprovementLog(row);
    },

    getPerformanceSummary(): PerformanceSummary {
      const counts = performanceCountsStatement.get();
      if (!counts) {
        throw new Error("Performance counts could not be calculated.");
      }

      const currentPromptVersion = currentPromptVersionStatement.get();
      if (!currentPromptVersion) {
        throw new Error("No active prompt version found.");
      }

      const totalSent = counts.total_sent;
      const totalReplies = counts.total_replies;
      const totalPositiveReplies = counts.total_positive_replies;

      return {
        totalEmailsGenerated: counts.total_emails_generated,
        totalSent,
        totalReplies,
        replyRate: totalSent === 0 ? 0 : totalReplies / totalSent,
        positiveReplyRate: totalSent === 0 ? 0 : totalPositiveReplies / totalSent,
        currentPromptVersion: currentPromptVersion.version,
        currentEvalScore: currentPromptVersion.eval_score ?? 0,
        improvementHistory: listImprovementHistoryStatement.all(20).map((row) => ({
          date: row.created_at,
          old_score: row.baseline_score,
          new_score: row.candidate_score,
          kept: row.kept === 1,
        })),
      };
    },

    listImprovementHistory(limit = 20): PerformanceHistoryEntry[] {
      return listImprovementHistoryStatement.all(limit).map((row) => ({
        date: row.created_at,
        old_score: row.baseline_score,
        new_score: row.candidate_score,
        kept: row.kept === 1,
      }));
    },
  };
}
