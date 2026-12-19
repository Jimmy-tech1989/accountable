// A small fetch wrapper: JSON in and out, signed in and with the browser's time zone. A 422 becomes
// field errors, a refused save a conflict, and anything else a message.
import { accessToken, endSession } from "./auth";
import type { Conflict, Tracked } from "./types";

type Details = { fields?: Record<string, string>; conflict?: Conflict };

export class ApiError extends Error {
  status: number;
  fields: Record<string, string>;
  conflict: Conflict | null;

  constructor(status: number, message: string, { fields = {}, conflict }: Details = {}) {
    super(message);
    this.status = status;
    this.fields = fields;
    this.conflict = conflict ?? null;
  }
}

/** R67: what a refused save says, with the record as it is now, or null for any other error. */
export function conflictFrom<Row extends Tracked>(error: unknown): Conflict<Row> | null {
  return error instanceof ApiError ? (error.conflict as Conflict<Row> | null) : null;
}

const SESSION_ENDED = "Your session has ended. Sign in again.";

type FieldDetail = { field?: string | null; msg?: string };

/** The first message for each field in a 422. */
function fieldErrors(detail: FieldDetail[]): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const { field, msg } of detail) {
    if (field && msg && !fields[field]) fields[field] = msg;
  }
  return fields;
}

function isConflict(detail: unknown): detail is Conflict {
  return typeof detail === "object" && detail !== null && "current" in detail;
}

function toApiError(status: number, detail: unknown): ApiError {
  if (status === 422 && Array.isArray(detail)) {
    const fields = fieldErrors(detail);
    return new ApiError(422, Object.values(fields)[0] ?? "Some fields need fixing", { fields });
  }
  if (status === 409 && isConflict(detail)) return new ApiError(409, detail.message, { conflict: detail });
  if (typeof detail === "string") return new ApiError(status, detail);
  return new ApiError(status, status === 404 ? "Not found" : "Something went wrong. Please try again.");
}

function headersFor(token: string, body: unknown): Record<string, string> {
  return {
    Authorization: `Bearer ${token}`,
    "X-Time-Zone": Intl.DateTimeFormat().resolvedOptions().timeZone,
    ...(body !== undefined && { "Content-Type": "application/json" }),
  };
}

/** The token to send. Failing to renew it because of the network is a failed request, not a sign-out. */
async function tokenToSend(): Promise<string> {
  const token = await accessToken().catch(() => {
    throw new ApiError(0, "Can't renew your sign-in. Check your connection and try again.");
  });
  if (!token) throw new ApiError(401, SESSION_ENDED);
  return token;
}

async function request<T>(method: string, path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  const token = await tokenToSend();
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: headersFor(token, body),
      body: JSON.stringify(body),
      signal,
    });
  } catch {
    throw new ApiError(0, "Can't reach Accountable. Check your connection and try again.");
  }

  if (response.status === 401) {
    void endSession(token);
    throw new ApiError(401, SESSION_ENDED);
  }
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => null);
  if (!response.ok) throw toApiError(response.status, data?.detail);
  return data as T;
}

export const api = {
  /** `signal` cancels it, such as the one TanStack Query gives a query function. */
  get: <T>(path: string, signal?: AbortSignal) => request<T>("GET", path, undefined, signal),
  post: <T>(path: string, body?: unknown) => request<T>("POST", path, body ?? {}),
  put: <T>(path: string, body: unknown) => request<T>("PUT", path, body),
  patch: <T>(path: string, body: unknown) => request<T>("PATCH", path, body),
  delete: (path: string) => request<void>("DELETE", path),
};
