import { ApiError, NetworkError, type ValidationIssue } from "./api.ts";

/** Readable Polish message for any error thrown by the API client. */
export function errorMessage(error: unknown): string {
  if (error instanceof NetworkError) return error.message;
  if (error instanceof ApiError) return sentence(error.detail);
  return "Wystąpił nieoczekiwany błąd.";
}

/** Backend messages come with or without a final period. */
function sentence(text: string): string {
  return /[.!?…]$/.test(text.trim()) ? text.trim() : `${text.trim()}.`;
}

/**
 * Problems of a 422 answer by field name, in Polish, to show next to the inputs.
 * Empty for any other error: show errorMessage() above the form then.
 */
export function fieldErrors(error: unknown): Record<string, string> {
  const result: Record<string, string> = {};
  if (!(error instanceof ApiError)) return result;
  for (const issue of error.issues) {
    // ["body", "keywords", 3] is still about the keywords field.
    const field = issue.loc?.find((part) => typeof part === "string" && part !== "body");
    if (typeof field !== "string") continue;
    const message = issueMessage(issue);
    const index = issue.loc?.find((part) => typeof part === "number");
    result[field] ??= index === undefined ? message : `Pozycja ${index + 1}: ${message[0].toLowerCase()}${message.slice(1)}`;
  }
  return result;
}

function issueMessage({ type = "", msg = "", ctx = {} }: ValidationIssue): string {
  if (type === "missing" || type === "string_too_short") return "Wypełnij to pole.";
  if (type === "string_too_long") return `Najwyżej ${ctx.max_length} znaków.`;
  if (type === "too_long") return `Najwyżej ${ctx.max_length} pozycji.`;
  if (type.startsWith("date")) return "Podaj prawidłową datę.";
  // Raised by our own validators, already in Polish.
  if (type === "value_error") return sentence(msg.replace(/^Value error, /, ""));
  return "Nieprawidłowa wartość.";
}
