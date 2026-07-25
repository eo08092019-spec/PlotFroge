export function generateSessionToken(): string {
  return crypto.randomUUID();
}

export const SESSION_COOKIE = "storycircle_session";
export const SESSION_MAX_AGE = 30 * 24 * 60 * 60; // 30 days in seconds
