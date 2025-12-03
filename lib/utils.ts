import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// --- Added helper utilities used across the app ---

export function formatPrice(value: number | string | null | undefined) {
  const n = Number(value ?? 0);
  if (Number.isNaN(n)) return "$0.00";
  return `$${n.toFixed(2)}`;
}

export function formatDate(input?: string | number | Date | null) {
  if (!input) return "";
  try {
    const d =
      typeof input === "string" || typeof input === "number"
        ? new Date(input)
        : input;
    return d.toLocaleString();
  } catch {
    return String(input);
  }
}

export function getErrorMessage(err: unknown) {
  if (!err) return "Unknown error";
  if (typeof err === "string") return err;
  if (err instanceof Error) return err.message;
  try {
    return (err as any)?.message ?? String(err);
  } catch {
    return String(err);
  }
}

/**
 * Pick the first defined property from an object using a list of candidate keys.
 *
 * This function is intentionally permissive to support runtime JSON-like data
 * (server responses, unknown shapes). Prefer using a typed accessor in new code
 * when the source type is known.
 *
 * @template T - expected return type (defaults to unknown)
 * @param obj - source object (may be unknown/null)
 * @param keys - candidate keys to search, in priority order
 * @param defaultValue - optional default to return when no key is present
 * @returns the first defined value found, or `defaultValue` / undefined
 */
export function pick<T = unknown>(
  obj: unknown,
  keys: readonly (string | number)[],
  defaultValue?: T
): T | undefined {
  if (obj == null || typeof obj !== "object") return defaultValue;
  for (const k of keys) {
    // Use `in` to check for property presence on objects; then return value if not undefined
    try {
      if (k in (obj as Record<string | number, unknown>)) {
        const val = (obj as Record<string | number, unknown>)[k as string | number];
        if (val !== undefined) return val as unknown as T;
      }
    } catch {
      // ignore and continue
    }
  }
  return defaultValue;
}
