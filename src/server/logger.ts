import "server-only";

/**
 * Minimal structured JSON logger (pino-compatible shape) with redaction.
 * Never log passwords, tokens, cookies or document paths (SECURITY.md §3.9).
 */
type Fields = Record<string, unknown>;
const REDACT = /pass(word)?|token|secret|authorization|cookie|storage_path|id_number/i;

function scrub(value: unknown, depth = 0): unknown {
  if (depth > 4 || value === null || typeof value !== "object") return value;
  if (value instanceof Error) return { name: value.name, message: value.message };
  if (Array.isArray(value)) return value.map((v) => scrub(v, depth + 1));
  return Object.fromEntries(
    Object.entries(value as Fields).map(([k, v]) => [
      k,
      REDACT.test(k) ? "[redacted]" : scrub(v, depth + 1),
    ]),
  );
}

function write(level: "info" | "warn" | "error", fields: Fields, msg: string) {
  const line = JSON.stringify({
    level,
    time: new Date().toISOString(),
    msg,
    ...(scrub(fields) as Fields),
  });
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else process.stdout.write(`${line}\n`);
}

export const logger = {
  info: (fields: Fields, msg: string) => write("info", fields, msg),
  warn: (fields: Fields, msg: string) => write("warn", fields, msg),
  error: (fields: Fields, msg: string) => write("error", fields, msg),
};
