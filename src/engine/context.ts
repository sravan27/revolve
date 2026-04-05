import type { Channel, LeadContext, Tone } from "../types.js";

export function formatLeadContext(lead: LeadContext, channel: Channel, tone: Tone): string {
  const signals =
    lead.recentSignals.length > 0
      ? lead.recentSignals.map((signal, index) => `${index + 1}. ${signal}`).join("\n")
      : "None provided";

  return [
    `Recipient Name: ${lead.name}`,
    `Title: ${lead.title ?? "Unknown"}`,
    `Company: ${lead.company}`,
    `Industry: ${lead.industry ?? "Unknown"}`,
    `Company Size: ${lead.companySize ?? "Unknown"}`,
    `Channel: ${channel}`,
    `Tone: ${tone}`,
    "Recent Signals:",
    signals,
  ].join("\n");
}

export function normalizeWhitespace(text: string): string {
  return text
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) {
    return 0;
  }

  return trimmed.split(/\s+/).length;
}

export function normalizeSubject(subject: string): string {
  return subject
    .replace(/^subject\s*:\s*/i, "")
    .replace(/\s+/g, " ")
    .trim();
}
