import type { ZodError } from "zod";

/**
 * An error whose message is safe to show to the end user.
 * Services throw AppError for business-rule violations (e.g. "Insufficient stock").
 */
export class AppError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(message: string, code = "BAD_REQUEST", status = 400) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.status = status;
  }
}

export class NotFoundError extends AppError {
  constructor(what = "Resource") {
    super(`${what} not found`, "NOT_FOUND", 404);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "You are not allowed to perform this action") {
    super(message, "FORBIDDEN", 403);
  }
}

/** Uniform result type returned by every Server Action. */
export type ActionResult<T = undefined> =
  | { ok: true; message?: string; data?: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string[] | undefined> };

export const initialActionState: ActionResult = { ok: true };

export function fieldErrorsFromZod(error: ZodError): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_form";
    (out[key] ??= []).push(issue.message);
  }
  return out;
}
