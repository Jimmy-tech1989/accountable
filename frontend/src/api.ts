// A small fetch wrapper: JSON in and out, 422 turned into field errors, anything else into a message.

export class ApiError extends Error {
  status: number;
  fields: Record<string, string>;

  constructor(status: number, message: string, fields: Record<string, string> = {}) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

type FieldDetail = { field?: string | null; msg?: string };

/** The first message for each field in a 422. */
function fieldErrors(detail: FieldDetail[]): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const { field, msg } of detail) {
    if (field && msg && !fields[field]) fields[field] = msg;
  }
  return fields;
}

function toApiError(status: number, detail: unknown): ApiError {
  if (status === 422 && Array.isArray(detail)) {
    const fields = fieldErrors(detail);
    return new ApiError(422, Object.values(fields)[0] ?? "Some fields need fixing", fields);
  }
  if (typeof detail === "string") return new ApiError(status, detail);
  return new ApiError(status, status === 404 ? "Not found" : "Something went wrong. Please try again.");
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const json =
    body === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
  let response: Response;
  try {
    response = await fetch(`/api${path}`, { method, ...json });
  } catch {
    throw new ApiError(0, "Can't reach Accountable. Check that it's still running.");
  }

  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => null);
  if (!response.ok) throw toApiError(response.status, data?.detail);
  return data as T;
}

export const api = {
  get: <T>(path: string) => request<T>("GET", path),
  post: <T>(path: string, body?: unknown) => request<T>("POST", path, body ?? {}),
  put: <T>(path: string, body: unknown) => request<T>("PUT", path, body),
  patch: <T>(path: string, body: unknown) => request<T>("PATCH", path, body),
  delete: (path: string) => request<void>("DELETE", path),
};
