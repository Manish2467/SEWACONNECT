import "server-only";

/**
 * Application error codes. Database RPCs raise `SC:<CODE>` (private.fail), which
 * `fromDatabaseError` maps to an AppError with a safe, user-facing message.
 */
export const ERROR_HTTP_STATUS = {
  VALIDATION_ERROR: 400,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  ACCOUNT_SUSPENDED: 403,
  MFA_REQUIRED: 403,
  NOT_FOUND: 404,
  INVALID_TRANSITION: 409,
  SLOT_CONFLICT: 409,
  VERSION_CONFLICT: 409,
  DUPLICATE: 409,
  RATE_LIMITED: 429,
  BUSINESS_RULE: 422,
  INTERNAL: 500,
} as const;

export type AppErrorCode = keyof typeof ERROR_HTTP_STATUS | (string & {});

export class AppError extends Error {
  readonly code: AppErrorCode;
  readonly status: number;
  readonly fields?: Record<string, string[]>;

  constructor(
    code: AppErrorCode,
    message: string,
    options?: { fields?: Record<string, string[]>; cause?: unknown },
  ) {
    super(message, { cause: options?.cause });
    this.name = "AppError";
    this.code = code;
    this.status = (ERROR_HTTP_STATUS as Record<string, number>)[code] ?? 422;
    this.fields = options?.fields;
  }
}

const SAFE_MESSAGES: Record<string, string> = {
  UNAUTHENTICATED: "Please sign in to continue.",
  FORBIDDEN: "You don't have permission to do that.",
  ACCOUNT_SUSPENDED: "Your account is suspended. Contact support if you think this is a mistake.",
  NOT_FOUND: "We couldn't find what you were looking for.",
  INVALID_TRANSITION: "That action isn't available right now.",
  SLOT_CONFLICT: "That time is no longer available.",
  VERSION_CONFLICT: "This was updated by someone else. Refresh and try again.",
  REASON_REQUIRED: "Please provide a reason.",
  SLOT_TOO_SOON: "Please choose a later time.",
  SLOT_TOO_FAR: "Please choose a date closer to today.",
  SLOT_TOO_LONG: "That time window is too long.",
  OUTSIDE_AVAILABILITY: "The professional isn't available at that time.",
  PROVIDER_UNAVAILABLE: "The professional is on leave at that time.",
  OUTSIDE_SERVICE_AREA: "The professional doesn't serve that location.",
  PROVIDER_NOT_BOOKABLE: "This professional isn't accepting bookings right now.",
  TOO_MANY_OPEN_REQUESTS:
    "You have too many pending requests. Wait for a response or cancel one first.",
  APPLICATION_INCOMPLETE: "Your application is missing required information.",
  REQUIRED_CREDENTIAL_NOT_ACCEPTED: "An accepted identity review is required to approve.",
  LAST_SUPER_ADMIN: "The last super administrator cannot be removed.",
  STAFF_CANNOT_BE_PROVIDER: "Staff accounts cannot also be provider accounts.",
};

type PostgrestLikeError = { message?: string; code?: string; details?: string | null };

/** Maps a Supabase/PostgREST error to an AppError. Unknown errors become INTERNAL. */
export function fromDatabaseError(error: PostgrestLikeError): AppError {
  const match = /^SC:([A-Z_]+)/.exec(error.message ?? "");
  if (match?.[1]) {
    const code = match[1];
    return new AppError(code, SAFE_MESSAGES[code] ?? "That request couldn't be completed.", {
      cause: error,
    });
  }
  if (error.code === "42501")
    return new AppError("FORBIDDEN", SAFE_MESSAGES.FORBIDDEN!, { cause: error });
  if (error.code === "23505")
    return new AppError("DUPLICATE", "That already exists.", { cause: error });
  if (error.code === "23514" || error.code === "22P02") {
    return new AppError("VALIDATION_ERROR", "Some of the information is invalid.", {
      cause: error,
    });
  }
  return new AppError("INTERNAL", "Something went wrong. Please try again.", { cause: error });
}
