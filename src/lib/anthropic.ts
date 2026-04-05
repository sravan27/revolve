import { config, requireAnthropicApiKey } from "../config.js";
import { ExternalServiceError, getErrorMessage } from "./errors.js";
import { fetchWithTimeout } from "./http.js";

interface AnthropicTextBlock {
  type: "text";
  text: string;
}

interface AnthropicNonTextBlock {
  type: string;
}

interface AnthropicResponse {
  content?: Array<AnthropicTextBlock | AnthropicNonTextBlock>;
  error?: {
    message?: string;
  };
}

export interface AnthropicTextRequest {
  system: string;
  userPrompt: string;
  maxTokens?: number;
  temperature?: number;
  model?: string;
  timeoutMs?: number;
}

export async function callAnthropicText({
  system,
  userPrompt,
  maxTokens = 700,
  temperature = 0.2,
  model = config.claudeModel,
  timeoutMs = 30_000,
}: AnthropicTextRequest): Promise<string> {
  const apiKey = requireAnthropicApiKey();

  let response: Response;
  try {
    response = await fetchWithTimeout(
      "https://api.anthropic.com/v1/messages",
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model,
          max_tokens: maxTokens,
          temperature,
          system,
          messages: [
            {
              role: "user",
              content: userPrompt,
            },
          ],
        }),
      },
      timeoutMs,
    );
  } catch (error) {
    throw new ExternalServiceError(
      "anthropic",
      `Anthropic request failed: ${getErrorMessage(error)}`,
    );
  }

  let payload: AnthropicResponse | null = null;
  try {
    payload = (await response.json()) as AnthropicResponse;
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const message =
      payload?.error?.message ||
      `Anthropic request failed with status ${response.status}.`;
    throw new ExternalServiceError("anthropic", message);
  }

  const text = (payload?.content ?? [])
    .filter((block): block is AnthropicTextBlock => block.type === "text")
    .map((block) => block.text)
    .join("\n")
    .trim();

  if (!text) {
    throw new ExternalServiceError("anthropic", "Anthropic returned an empty response.");
  }

  return text;
}
