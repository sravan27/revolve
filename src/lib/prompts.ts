import { loadProjectText } from "./files.js";

export function loadPromptTemplate(relativePath: string): string {
  return loadProjectText(relativePath);
}

export function renderPromptTemplate(
  template: string,
  values: Record<string, string>,
): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_match, key: string) => values[key] ?? "");
}
