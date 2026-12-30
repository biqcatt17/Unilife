export function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function hasOnlyKeys(value: Record<string, unknown>, allowed: readonly string[]) {
  const keys = new Set(allowed);
  return Object.keys(value).every(key => keys.has(key));
}

export function isShortString(value: unknown, max = 2000, min = 1): value is string {
  return typeof value === "string" && value.trim().length >= min && value.length <= max;
}

export function isDateOnly(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && !Number.isNaN(Date.parse(`${value}T00:00:00.000Z`));
}

export function isTime24(value: unknown): value is string {
  return typeof value === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function isStringArray(value: unknown, maxItems = 7, maxString = 40): value is string[] {
  return Array.isArray(value) && value.length <= maxItems
    && value.every(item => isShortString(item, maxString));
}
