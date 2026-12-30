export const REMEMBER_COOKIE_NAME = "qna_remember";
export const LAST_EMAIL_STORAGE_KEY = "qna_last_email";
/** 400 days — maximum persistent cookie lifetime allowed by Chrome & Safari. */
export const REMEMBER_MAX_AGE_SECONDS = 400 * 24 * 60 * 60;

export function applyRememberCookieOptions<
  T extends { maxAge?: number; expires?: Date; sameSite?: "lax" | "strict" | "none" | boolean; path?: string }
>(options: T | undefined, remember: boolean): T {
  const base = { ...(options ?? {}) } as T;
  base.path = base.path ?? "/";
  base.sameSite = base.sameSite ?? "lax";

  // Always allow explicit deletion cookies (maxAge <= 0) through unchanged.
  if (typeof base.maxAge === "number" && base.maxAge <= 0) {
    return base;
  }

  if (remember) {
    base.maxAge = REMEMBER_MAX_AGE_SECONDS;
  } else {
    delete base.maxAge;
    delete base.expires;
  }
  return base;
}

export function isRememberEnabledFromCookieList(
  cookies: ReadonlyArray<{ name: string; value: string }>
): boolean {
  const entry = cookies.find((c) => c.name === REMEMBER_COOKIE_NAME);
  return entry?.value !== "0";
}

export function writeRememberPreference(remember: boolean): void {
  if (typeof document === "undefined") return;
  const secure =
    typeof window !== "undefined" && window.location.protocol === "https:"
      ? "; Secure"
      : "";
  if (remember) {
    document.cookie = `${REMEMBER_COOKIE_NAME}=1; Path=/; Max-Age=${REMEMBER_MAX_AGE_SECONDS}; SameSite=Lax${secure}`;
  } else {
    document.cookie = `${REMEMBER_COOKIE_NAME}=0; Path=/; SameSite=Lax${secure}`;
  }
}

export function readRememberPreferenceClient(): boolean {
  if (typeof document === "undefined") return true;
  const match = document.cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${REMEMBER_COOKIE_NAME}=`));
  return match?.split("=")[1] !== "0";
}
