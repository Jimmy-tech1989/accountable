// Signing in, out and changing a password. The only file that talks to Supabase.
import {
  AuthClient,
  isAuthApiError,
  isAuthRetryableFetchError,
  isAuthWeakPasswordError,
  type AuthError,
  type Session,
} from "@supabase/auth-js";
import { useSyncExternalStore } from "react";

/** Where the browser keeps the session, for every tab. */
const SESSION_KEY = "accountable-session";
const UNREACHABLE = "Can't reach the sign-in service. Check your connection and try again.";

/** How long a request waits for a new token before it fails. */
const RENEWAL_WAIT_MS = 4_000;
/** How long one try at a renewal may hang. */
const RENEWAL_TRY_MS = 10_000;

// Renewing the session with no connection. Left to itself, Supabase's library retries for 30 seconds
// and then refuses to try again for a minute. So it isn't told about network failures: its one renewal
// stays open here, and is tried again as soon as a request needs it or the connection is back.

let renewing = false;
let retryRenewal = () => {};

function fetchForAuth(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  return String(input).endsWith("grant_type=refresh_token") ? renew(input, init) : fetch(input, init);
}

async function renew(input: RequestInfo | URL, init: RequestInit): Promise<Response> {
  const { refresh_token: refreshToken } = JSON.parse(String(init.body));
  renewing = true;
  try {
    // Once this browser has signed out, or another tab has renewed, the old token must not be used again.
    while (storedSession()?.refresh_token === refreshToken) {
      const retry = new Promise<void>((resolve) => (retryRenewal = resolve));
      const response = await answerTo(input, init);
      if (response) return response;
      await retry;
    }
    return Response.json({ error_code: "refresh_token_not_found" }, { status: 400 });
  } finally {
    renewing = false;
  }
}

/** Supabase's answer, or null if it can't be reached or is failing. */
async function answerTo(input: RequestInfo | URL, init: RequestInit): Promise<Response | null> {
  try {
    const response = await fetch(input, { ...init, signal: AbortSignal.timeout(RENEWAL_TRY_MS) });
    // Wait for all of it, as the connection can drop halfway.
    await response.clone().text();
    return response.status < 500 ? response : null;
  } catch {
    return null;
  }
}

window.addEventListener("online", () => retryRenewal());

const client = new AuthClient({
  url: `${import.meta.env.SUPABASE_URL}/auth/v1`,
  headers: { apikey: import.meta.env.SUPABASE_PUBLISHABLE_KEY },
  storageKey: SESSION_KEY,
  // Nobody signs in by a link, so a link can't sign anyone in either.
  detectSessionInUrl: false,
  fetch: fetchForAuth,
});

/** Why signing in or changing a password failed, in plain words. `field` is set when one field is at fault. */
export class AuthProblem extends Error {
  field: "current" | "new" | null;

  constructor(message: string, field: "current" | "new" | null = null) {
    super(message);
    this.field = field;
  }
}

// Who is signed in, by their id in Supabase.

let personId = storedPersonId();
const listeners = new Set<() => void>();

function storedSession(): Partial<Session> | null {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY) ?? "null");
  } catch {
    return null;
  }
}

function storedPersonId(): string | null {
  return storedSession()?.user?.id ?? null;
}

function setPersonId(id: string | null) {
  if (id === personId) return;
  personId = id;
  listeners.forEach((listener) => listener());
}

client.onAuthStateChange((event, session) => {
  // The first event has no session when the network is down, and that isn't a sign-out.
  if (event !== "INITIAL_SESSION") setPersonId(session?.user.id ?? null);
});

// Another tab signed in or out, or renewed the session.
window.addEventListener("storage", (event) => {
  if (event.key !== SESSION_KEY && event.key !== null) return;
  setPersonId(storedPersonId());
  retryRenewal();
});

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The signed-in person's id, or null when signed out. Follows every tab. */
export function usePersonId(): string | null {
  return useSyncExternalStore(subscribe, () => personId);
}

/** The token for a request, renewed if it's about to run out, or null when signed out. Throws if it can't be renewed now. */
export async function accessToken(): Promise<string | null> {
  retryRenewal();
  const result = await inTime(client.getSession());
  if (!result) return tokenStillValid();
  setPersonId(result.data.session?.user.id ?? null);
  return result.data.session?.access_token ?? null;
}

/** What `promise` gives, or null if it takes too long. */
async function inTime<T>(promise: Promise<T>): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout>;
  const tooLong = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), RENEWAL_WAIT_MS);
  });
  return Promise.race([promise, tooLong]).finally(() => clearTimeout(timer));
}

/** Renewing starts a little before the token runs out, so until then the old one still works. */
function tokenStillValid(): string {
  const { access_token: token, expires_at: expiresAt = 0 } = storedSession() ?? {};
  if (token && expiresAt * 1000 > Date.now()) return token;
  throw new AuthProblem(UNREACHABLE);
}

export async function signIn(email: string, password: string): Promise<void> {
  const { error } = await client.signInWithPassword({ email, password });
  if (!error) return;
  if (isAuthApiError(error) && error.status === 400) throw new AuthProblem("Email or password is wrong");
  throw generalProblem(error, "Couldn't sign in. Please try again.");
}

/** Ends the session in this browser, in all its tabs, even with no connection. Other browsers stay signed in. */
export async function signOut(): Promise<void> {
  setPersonId(null);
  // A renewal that's waiting for the connection would hold this up, so end it first.
  if (renewing) {
    localStorage.removeItem(SESSION_KEY);
    retryRenewal();
  }
  await client.signOut({ scope: "local" });
}

/** The backend refused `token`. Signs out, unless someone has signed in or renewed it since it was sent. */
export async function endSession(token: string): Promise<void> {
  if (storedSession()?.access_token === token) await signOut();
}

/** Throws an AuthProblem, with its field when the current or the new password is at fault (R66). */
export async function changePassword(current: string, next: string): Promise<void> {
  await accessToken();
  if (renewing) throw new AuthProblem(UNREACHABLE);
  const { error } = await client.updateUser({ current_password: current, password: next });
  if (error) throw passwordProblem(error);
}

function passwordProblem(error: AuthError): AuthProblem {
  if (error.code === "current_password_invalid" || error.code === "current_password_required") {
    return new AuthProblem("Current password is wrong", "current");
  }
  if (error.code === "same_password") return new AuthProblem("Choose a password you aren't using now", "new");
  if (isAuthWeakPasswordError(error)) return new AuthProblem("Choose a longer or less common password", "new");
  return generalProblem(error, "Couldn't change the password. Please try again.");
}

function generalProblem(error: AuthError, otherwise: string): AuthProblem {
  if (isAuthRetryableFetchError(error)) return new AuthProblem(UNREACHABLE);
  if (error.status === 429) return new AuthProblem("Too many tries. Wait a few minutes and try again.");
  return new AuthProblem(otherwise);
}
