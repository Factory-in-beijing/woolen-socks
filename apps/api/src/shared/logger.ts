import { pino, stdSerializers, type DestinationStream, type Logger } from "pino";

export type { Logger };

/** PII, tokens and one-time codes never reach logs (principle 15). Keys are redacted wherever they appear one level deep. */
const SENSITIVE_KEYS = [
  "phone",
  "email",
  "code",
  "otp",
  "token",
  "idToken",
  "password",
  "authorization",
  "cookie",
];

/**
 * `code` is redacted everywhere because it may be a one-time code, but a failure's own code (a gRPC status, "auth/…")
 * is what diagnoses an outage: it is logged as `errorCode`.
 */
const serializeError = (error: Error & { code?: unknown }) => ({
  ...stdSerializers.err(error),
  errorCode: (error as typeof error | null | undefined)?.code,
});

export interface LoggerOptions {
  level?: string;
  destination?: DestinationStream;
}

export function createLogger(options: LoggerOptions = {}): Logger {
  const config = {
    level: options.level ?? "info",
    // Cloud Logging reads `severity`; keep the level label instead of pino's numeric level.
    formatters: { level: (label: string) => ({ severity: label.toUpperCase() }) },
    serializers: { err: serializeError },
    redact: {
      paths: [
        ...SENSITIVE_KEYS,
        ...SENSITIVE_KEYS.map((k) => `*.${k}`),
        "req.headers.authorization",
        "req.headers.cookie",
      ],
      censor: "[redacted]",
    },
  };
  return options.destination ? pino(config, options.destination) : pino(config);
}
