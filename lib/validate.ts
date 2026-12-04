const KENYAN_MOBILE_PHONE = /^254[17]\d{8}$/;

export function normalizeKenyanPhone(raw: string): string | null {
  const stripped = raw.trim().replace(/[\s\-()]/g, "");
  let candidate = stripped;

  if (candidate.startsWith("+")) {
    candidate = candidate.slice(1);
  }
  if (/^0[17]\d{8}$/.test(candidate)) {
    candidate = `254${candidate.slice(1)}`;
  } else if (/^[17]\d{8}$/.test(candidate)) {
    candidate = `254${candidate}`;
  }

  return KENYAN_MOBILE_PHONE.test(candidate) ? candidate : null;
}

export function isValidPhone(phone: string): boolean {
  return KENYAN_MOBILE_PHONE.test(phone);
}

export function isPositiveInt(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    Number.isSafeInteger(value) &&
    value > 0
  );
}

export function isNonEmptyString(value: unknown, minLen = 1, maxLen = 120): value is string {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  return trimmed.length >= minLen && trimmed.length <= maxLen;
}

export function sanitizeRegNo(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim().toUpperCase();
  if (!trimmed) return null;
  return /^[A-Z0-9/\-]{3,35}$/.test(trimmed) ? trimmed : null;
}
