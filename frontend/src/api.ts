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

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "Can't reach Accountable. Check that it's still running.");
  }

  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => null);
  if (response.ok) return data as T;

  if (response.status === 422 && Array.isArray(data?.detail)) {
    const fields: Record<string, string> = {};
    for (const item of data.detail as FieldDetail[]) {
      if (item.field && item.msg && !fields[item.field]) fields[item.field] = item.msg;
    }
    const first = Object.values(fields)[0];
    throw new ApiError(422, first ?? "Some fields need fixing", fields);
  }
  if (response.status === 404) throw new ApiError(404, typeof data?.detail === "string" ? data.detail : "Not found");
  if (typeof data?.detail === "string") throw new ApiError(response.status, data.detail);
  throw new ApiError(response.status, "Something went wrong. Please try again.");
}

export const api = {
  get: <T>(path: string) => request<T>("GET", path),
  post: <T>(path: string, body?: unknown) => request<T>("POST", path, body ?? {}),
  put: <T>(path: string, body: unknown) => request<T>("PUT", path, body),
  patch: <T>(path: string, body: unknown) => request<T>("PATCH", path, body),
  delete: (path: string) => request<void>("DELETE", path),
};
