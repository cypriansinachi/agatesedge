import { unstable_rethrow } from "next/navigation";
import type { z } from "zod";
import { AppError, type ActionResult, fieldErrorsFromZod } from "@/lib/errors";

/**
 * Wraps a Server Action body: converts AppErrors into user-facing results and
 * hides unexpected errors. Next.js control-flow errors (redirect/notFound) are re-thrown.
 */
export async function runAction<T = undefined>(fn: () => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  try {
    return await fn();
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof AppError) return { ok: false, error: error.message };
    console.error("[action] unexpected error", error);
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}

/** Parses FormData/objects with a Zod schema, returning field errors on failure. */
export function parseInput<S extends z.ZodType>(
  schema: S,
  input: unknown,
): { success: true; data: z.infer<S> } | { success: false; result: ActionResult<never> } {
  const parsed = schema.safeParse(input);
  if (parsed.success) return { success: true, data: parsed.data };
  const fieldErrors = fieldErrorsFromZod(parsed.error);
  const first = parsed.error.issues[0]?.message ?? "Invalid input";
  return { success: false, result: { ok: false, error: first, fieldErrors } };
}

/** Converts FormData into a plain object (repeated keys become arrays). */
export function formToObject(formData: FormData): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of formData.entries()) {
    if (key.startsWith("$ACTION")) continue;
    if (typeof value !== "string") continue;
    if (key in out) {
      const existing = out[key];
      out[key] = Array.isArray(existing) ? [...existing, value] : [existing, value];
    } else {
      out[key] = value;
    }
  }
  return out;
}
