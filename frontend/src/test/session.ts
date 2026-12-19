// Who is signed in during a test. Supabase's session in this browser is all the app goes by.

let refreshTokens = 0;

/** A session as Supabase gives it, for an hour unless a test says otherwise. */
export function aSession(email = "ed.donner@example.com", expiresIn = 3600) {
  return {
    access_token: `token-for-${email}`,
    refresh_token: `refresh-${++refreshTokens}`,
    token_type: "bearer",
    expires_in: expiresIn,
    expires_at: Math.floor(Date.now() / 1000) + expiresIn,
    user: { id: `id-of-${email}`, email },
  };
}

/** Puts a session in this browser, or takes it away with null, as another tab would. */
export function setSession(session: ReturnType<typeof aSession> | null) {
  const key = "accountable-session";
  if (session) localStorage.setItem(key, JSON.stringify(session));
  else localStorage.removeItem(key);
  window.dispatchEvent(new StorageEvent("storage", { key }));
}
