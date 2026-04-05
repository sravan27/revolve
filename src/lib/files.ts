import { existsSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

function findPackageRoot(startDir: string): string {
  let current = path.resolve(startDir);

  while (true) {
    if (existsSync(path.join(current, "package.json"))) {
      return current;
    }

    const parent = path.dirname(current);
    if (parent === current) {
      throw new Error(`Unable to locate package root from ${startDir}`);
    }

    current = parent;
  }
}

export function getPackageRoot(): string {
  const currentFilePath = fileURLToPath(import.meta.url);
  return findPackageRoot(path.dirname(currentFilePath));
}

export function resolveProjectPath(relativePath: string): string {
  return path.join(getPackageRoot(), relativePath);
}

export function loadProjectText(relativePath: string): string {
  return readFileSync(resolveProjectPath(relativePath), "utf8");
}

export function ensureParentDirectory(filePath: string): void {
  mkdirSync(path.dirname(filePath), { recursive: true });
}

export function expandHomePath(inputPath: string): string {
  if (inputPath === "~") {
    return process.env.HOME ?? inputPath;
  }

  if (inputPath.startsWith("~/")) {
    return path.join(process.env.HOME ?? "", inputPath.slice(2));
  }

  return inputPath;
}
