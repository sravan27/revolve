export function extractJsonObject<T>(rawText: string): T {
  const trimmed = rawText.trim();

  try {
    return JSON.parse(trimmed) as T;
  } catch {
    const start = trimmed.indexOf("{");
    if (start === -1) {
      throw new Error("No JSON object found in model response.");
    }

    let depth = 0;

    for (let index = start; index < trimmed.length; index += 1) {
      const character = trimmed[index];

      if (character === "{") {
        depth += 1;
      } else if (character === "}") {
        depth -= 1;

        if (depth === 0) {
          const candidate = trimmed.slice(start, index + 1);
          return JSON.parse(candidate) as T;
        }
      }
    }
  }

  throw new Error("Unable to extract JSON object from model response.");
}
