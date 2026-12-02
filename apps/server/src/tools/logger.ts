import { inspect } from "util";

import { get, logLevel } from "./env";

export const LogLevelToNumber = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
} as const;
type LogLevel = keyof typeof LogLevelToNumber;

export function LogLevelAccepts(wantedLogLevel: LogLevel) {
  return LogLevelToNumber[logLevel] <= LogLevelToNumber[wantedLogLevel];
}

export interface LogLine {
  id: number;
  date: string;
  level: LogLevel;
  message: string;
}

// In-memory ring buffer of the last printed lines, exposed to admins
const MAX_LOG_LINES = 1000;
const MAX_LINE_LENGTH = 10_000;
const logLines: LogLine[] = [];
let nextLogId = 0;

const REDACTED = "[redacted]";

// Values that must never appear in the logs exposed through the API
function getSecretValues() {
  return [
    get("SPOTIFY_SECRET"),
    get("PROMETHEUS_PASSWORD"),
  ].filter((value): value is string => !!value && value.length >= 4);
}

const redactions: [RegExp, string][] = [
  // Authorization headers
  [/\b(Bearer|Basic)\s+[\w.~+/=-]+/gi, `$1 ${REDACTED}`],
  // Credentials in connection strings (mongodb://user:pass@host)
  [/([a-z][a-z0-9+.-]*:\/\/)[^\s/@:]+:[^\s/@]+@/gi, `$1${REDACTED}@`],
  // key: value / key=value pairs (JSON, query strings, inspected objects)
  [
    /(["']?\b(?:access_?token|refresh_?token|client_?secret|authorization|password|secret|cookie|token)\b["']?\s*[:=]\s*)(["']?)[^"'\s,&;}\]]+/gi,
    `$1$2${REDACTED}`,
  ],
  // OAuth authorization codes in URLs
  [/([?&]code=)[^&\s"']+/gi, `$1${REDACTED}`],
];

export function redact(text: string) {
  let result = text;
  for (const secret of getSecretValues()) {
    result = result.split(secret).join(REDACTED);
  }
  for (const [regex, replacement] of redactions) {
    result = result.replace(regex, replacement);
  }
  return result;
}

function formatArg(arg: unknown) {
  if (typeof arg === "string") {
    return arg;
  }
  if (arg instanceof Error) {
    return arg.stack ?? `${arg.name}: ${arg.message}`;
  }
  return inspect(arg, { depth: 4, breakLength: Infinity });
}

function store(level: LogLevel, date: Date, args: unknown[]) {
  try {
    let message = redact(args.map(formatArg).join(" "));
    if (message.length > MAX_LINE_LENGTH) {
      message = `${message.slice(0, MAX_LINE_LENGTH)}…`;
    }
    logLines.push({ id: nextLogId, date: date.toISOString(), level, message });
    nextLogId += 1;
    if (logLines.length > MAX_LOG_LINES) {
      logLines.splice(0, logLines.length - MAX_LOG_LINES);
    }
  } catch {
    // Never let the log buffer break the actual logging
  }
}

export function getLogLines() {
  return logLines;
}

function makeLogger(
  level: LogLevel,
  print: (...args: any[]) => void,
): (...args: any) => boolean {
  return (...args: any[]) => {
    if (LogLevelToNumber[logLevel] > LogLevelToNumber[level]) {
      return false;
    }
    const date = new Date();
    print(`[${level}] [${date.toLocaleString()}]`, ...args);
    store(level, date, args);
    return true;
  };
}

export const logger = {
  debug: makeLogger("debug", console.log),
  info: makeLogger("info", console.log),
  warn: makeLogger("warn", console.warn),
  error: makeLogger("error", console.error),
};
