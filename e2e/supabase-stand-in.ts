// A small stand-in for Supabase Auth, for the end-to-end tests and ui-check only.
// The addresses, answers and errors copy what github.com/supabase/auth gives @supabase/auth-js.
// Node runs this file directly, so it uses nothing but Node's own modules.
import { generateKeyPairSync, randomBytes, randomUUID, sign, verify } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import path from "node:path";

export type Person = { id: string; email: string; name: string };

// Fixed ids, so a person is the same one after a restart.
export const ED: Person = {
  id: "0b0e6c1e-5a0f-4c53-9f0e-1d6b7a2c0001",
  email: "ed.donner@example.com",
  name: "Ed Donner",
};
export const MAYA: Person = {
  id: "0b0e6c1e-5a0f-4c53-9f0e-1d6b7a2c0002",
  email: "maya.okafor@example.com",
  name: "Maya Okafor",
};
/** For tests that change a password, which ends the person's other sessions. */
export const LENA: Person = {
  id: "0b0e6c1e-5a0f-4c53-9f0e-1d6b7a2c0003",
  email: "lena.park@example.com",
  name: "Lena Park",
};

/** Everyone's password, until a test changes it. */
export const PASSWORD = "only for tests";
export const PUBLISHABLE_KEY = "stand-in";

const PORT = Number(process.env.STAND_IN_PORT ?? 8200);
const ISSUER = `http://127.0.0.1:${PORT}/auth/v1`;
const TOKEN_SECONDS = 3600;
const SHORTEST_PASSWORD = 8;
const API_VERSION_HEADER = "x-supabase-api-version";
const LOCAL_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1):\d+$/;

type Account = Person & { password: string; createdAt: string; updatedAt: string; lastSignInAt: string };
type Session = {
  id: string;
  account: Account;
  signedInAt: number;
  refreshToken: string;
  previousRefreshToken?: string;
};
type Answer = { status: number; body?: unknown };
type Body = Record<string, unknown>;

class AuthError extends Error {
  status: number;
  code: string;
  extra: Body;

  constructor(status: number, code: string, message: string, extra: Body = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

const { publicKey, privateKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
const keyId = randomUUID();

const accounts = new Map<string, Account>();
const sessions = new Map<string, Session>();
/** Every refresh token given out, so a used one can be told from an unknown one. */
const sessionOfRefreshToken = new Map<string, string>();

function reset() {
  const now = new Date().toISOString();
  accounts.clear();
  sessions.clear();
  sessionOfRefreshToken.clear();
  for (const person of [ED, MAYA, LENA])
    accounts.set(person.email, { ...person, password: PASSWORD, createdAt: now, updatedAt: now, lastSignInAt: now });
}

function endSessions(account: Account, except?: Session) {
  for (const session of sessions.values()) if (session.account === account && session !== except) endSession(session);
}

/** Supabase deletes a session's refresh tokens with it, so they become unknown. */
function endSession(session: Session) {
  sessions.delete(session.id);
  for (const [token, sessionId] of sessionOfRefreshToken)
    if (sessionId === session.id) sessionOfRefreshToken.delete(token);
}

const base64url = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
const seconds = () => Math.floor(Date.now() / 1000);

function accessToken({ id, account, signedInAt }: Session, issuedAt: number) {
  const header = { alg: "ES256", kid: keyId, typ: "JWT" };
  const claims = {
    iss: ISSUER,
    sub: account.id,
    aud: "authenticated",
    exp: issuedAt + TOKEN_SECONDS,
    iat: issuedAt,
    email: account.email,
    phone: "",
    app_metadata: { provider: "email", providers: ["email"] },
    user_metadata: { email_verified: true },
    role: "authenticated",
    aal: "aal1",
    amr: [{ method: "password", timestamp: signedInAt }],
    session_id: id,
    is_anonymous: false,
  };
  const content = `${base64url(header)}.${base64url(claims)}`;
  const signature = sign("sha256", Buffer.from(content), { key: privateKey, dsaEncoding: "ieee-p1363" });
  return `${content}.${signature.toString("base64url")}`;
}

/** The session a request's access token belongs to, refused in the same ways as Supabase refuses one. */
function sessionFromToken(request: IncomingMessage): Session {
  const token = /^bearer (\S+)$/i.exec(request.headers.authorization ?? "")?.[1];
  if (!token) throw new AuthError(401, "no_authorization", "This endpoint requires a valid Bearer token");
  const claims = verifiedClaims(token);
  const session = sessions.get(claims.session_id);
  if (!session) throw new AuthError(403, "session_not_found", "Session from session_id claim in JWT does not exist");
  return session;
}

function verifiedClaims(token: string): { session_id: string } {
  const badToken = (why: string) =>
    new AuthError(403, "bad_jwt", `invalid JWT: unable to parse or verify signature, ${why}`);
  const [header, claims, signature, ...rest] = token.split(".");
  if (!signature || rest.length > 0) throw badToken("token is malformed");
  const key = { key: publicKey, dsaEncoding: "ieee-p1363" } as const;
  if (!verify("sha256", Buffer.from(`${header}.${claims}`), key, Buffer.from(signature, "base64url")))
    throw badToken("token signature is invalid");
  const parsed = JSON.parse(Buffer.from(claims, "base64url").toString()) as { session_id: string; exp: number };
  if (parsed.exp <= seconds()) throw badToken("token has invalid claims: token is expired");
  return parsed;
}

function userBody(account: Account) {
  const { id, email, createdAt, updatedAt, lastSignInAt } = account;
  const times = { last_sign_in_at: lastSignInAt, created_at: createdAt, updated_at: updatedAt };
  return {
    id,
    aud: "authenticated",
    role: "authenticated",
    email,
    email_confirmed_at: createdAt,
    phone: "",
    confirmed_at: createdAt,
    app_metadata: { provider: "email", providers: ["email"] },
    user_metadata: { email_verified: true },
    identities: [
      {
        identity_id: id,
        id,
        user_id: id,
        identity_data: { email, email_verified: false, phone_verified: false, sub: id },
        provider: "email",
        ...times,
        email,
      },
    ],
    ...times,
    is_anonymous: false,
  };
}

function sessionBody(session: Session) {
  const issuedAt = seconds();
  return {
    access_token: accessToken(session, issuedAt),
    token_type: "bearer",
    expires_in: TOKEN_SECONDS,
    expires_at: issuedAt + TOKEN_SECONDS,
    refresh_token: session.refreshToken,
    user: userBody(session.account),
  };
}

function newRefreshToken(sessionId: string) {
  const token = randomBytes(6).toString("hex");
  sessionOfRefreshToken.set(token, sessionId);
  return token;
}

function signIn({ email, password }: Body): Answer {
  if (!email) throw new AuthError(400, "validation_failed", "missing email or phone");
  const account = accounts.get(String(email).toLowerCase());
  if (!account || account.password !== password)
    throw new AuthError(400, "invalid_credentials", "Invalid login credentials");
  account.lastSignInAt = new Date().toISOString();
  const id = randomUUID();
  const session = { id, account, signedInAt: seconds(), refreshToken: newRefreshToken(id) };
  sessions.set(id, session);
  return { status: 200, body: sessionBody(session) };
}

function refresh({ refresh_token: token }: Body): Answer {
  const session = sessions.get(sessionOfRefreshToken.get(String(token)) ?? "");
  if (!session) throw new AuthError(400, "refresh_token_not_found", "Invalid Refresh Token: Refresh Token Not Found");
  // The one before the current one is let through, in case the browser never got the answer to its last refresh.
  if (token === session.refreshToken) {
    session.previousRefreshToken = session.refreshToken;
    session.refreshToken = newRefreshToken(session.id);
  } else if (token !== session.previousRefreshToken) {
    throw new AuthError(400, "refresh_token_already_used", "Invalid Refresh Token: Already Used");
  }
  return { status: 200, body: sessionBody(session) };
}

/** A new password, with Supabase set up as in docs/specs/running.md: 8 characters, and the current one required. */
function changePassword(session: Session, { password, current_password: current }: Body) {
  const { account } = session;
  if (typeof password !== "string") return;
  if ([...password].length < SHORTEST_PASSWORD)
    throw new AuthError(422, "weak_password", `Password should be at least ${SHORTEST_PASSWORD} characters.`, {
      weak_password: { reasons: ["length"] },
    });
  // Supabase really uses this one message for both, so only the code tells them apart.
  const message = "Current password required when setting new password.";
  if (!current) throw new AuthError(400, "current_password_required", message);
  if (current !== account.password) throw new AuthError(400, "current_password_invalid", message);
  if (password === account.password)
    throw new AuthError(422, "same_password", "New password should be different from the old password.");
  account.password = password;
  account.updatedAt = new Date().toISOString();
  endSessions(account, session);
}

function signOut(session: Session, scope: string): Answer {
  if (!["", "global", "local", "others"].includes(scope))
    throw new AuthError(400, "validation_failed", `Unsupported logout scope "${scope}"`);
  if (scope === "local") endSession(session);
  else endSessions(session.account, scope === "others" ? session : undefined);
  return { status: 204 };
}

function publicKeys(): Answer {
  const key = { ...publicKey.export({ format: "jwk" }), alg: "ES256", kid: keyId, use: "sig", key_ops: ["verify"] };
  return { status: 200, body: { keys: [{ ...key, ext: true }] } };
}

type Route = (request: IncomingMessage, url: URL, body: Body) => Answer;

const authRoutes: Record<string, Route> = {
  "POST /auth/v1/token": (_request, url, body) => {
    const grant = url.searchParams.get("grant_type");
    if (grant === "password") return signIn(body);
    if (grant === "refresh_token") return refresh(body);
    throw new AuthError(400, "invalid_credentials", "unsupported_grant_type");
  },
  "GET /auth/v1/user": (request) => ({ status: 200, body: userBody(sessionFromToken(request).account) }),
  "PUT /auth/v1/user": (request, _url, body) => {
    const session = sessionFromToken(request);
    changePassword(session, body);
    return { status: 200, body: userBody(session.account) };
  },
  "POST /auth/v1/logout": (request, url) => signOut(sessionFromToken(request), url.searchParams.get("scope") ?? ""),
};

/** What needs no publishable key: the public keys, and the routes that are only for tests. */
const openRoutes: Record<string, Route> = {
  "GET /auth/v1/.well-known/jwks.json": publicKeys,
  "POST /test/reset": () => {
    reset();
    return { status: 204 };
  },
  "POST /test/end-sessions": (_request, _url, body) => {
    const account = accounts.get(String(body.email));
    if (!account) throw new AuthError(404, "user_not_found", "User not found");
    endSessions(account);
    return { status: 204 };
  },
};

async function readBody(request: IncomingMessage): Promise<Body> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(chunk as Buffer);
  const text = Buffer.concat(chunks).toString();
  if (!text) return {};
  try {
    return JSON.parse(text) as Body;
  } catch {
    throw new AuthError(400, "bad_json", "Could not parse request body as JSON");
  }
}

async function answer(request: IncomingMessage): Promise<Answer> {
  const url = new URL(request.url ?? "/", ISSUER);
  const name = `${request.method} ${url.pathname}`;
  const body = await readBody(request);
  const openRoute = openRoutes[name];
  if (openRoute) return openRoute(request, url, body);
  if (request.headers.apikey !== PUBLISHABLE_KEY)
    return { status: 401, body: { message: "Invalid API key", hint: "Double check your Supabase API key." } };
  const route = authRoutes[name];
  if (!route) return { status: 404, body: { message: `The stand-in for Supabase has no ${name}` } };
  return route(request, url, body);
}

function errorAnswer(error: unknown): Answer {
  if (error instanceof AuthError)
    return { status: error.status, body: { code: error.code, message: error.message, ...error.extra } };
  console.error(error);
  return { status: 500, body: { code: "unexpected_failure", message: "Unexpected failure" } };
}

/** The app's own address differs from this one, so the browser asks before it sends anything. */
function allowLocalPages(request: IncomingMessage, response: ServerResponse) {
  const { origin } = request.headers;
  if (!origin || !LOCAL_ORIGIN.test(origin)) return;
  response.setHeader("Access-Control-Allow-Origin", origin);
  response.setHeader("Vary", "Origin");
  response.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT");
  response.setHeader(
    "Access-Control-Allow-Headers",
    `apikey, authorization, content-type, x-client-info, ${API_VERSION_HEADER}`,
  );
  response.setHeader("Access-Control-Expose-Headers", API_VERSION_HEADER);
}

async function handle(request: IncomingMessage, response: ServerResponse) {
  allowLocalPages(request, response);
  if (request.method === "OPTIONS") {
    response.writeHead(204).end();
    return;
  }
  const { status, body } = await answer(request).catch(errorAnswer);
  // auth-js only reads an error's code when the answer names the version it asked for.
  const version = request.headers[API_VERSION_HEADER];
  if (version) response.setHeader(API_VERSION_HEADER, version);
  if (body === undefined) {
    response.writeHead(status).end();
    return;
  }
  response.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(body));
}

// The tests import the people above, which mustn't start a server.
if (path.basename(process.argv[1] ?? "") === "supabase-stand-in.ts") {
  reset();
  createServer((request, response) => void handle(request, response)).listen(PORT, "127.0.0.1", () =>
    console.log(`Stand-in for Supabase Auth at http://127.0.0.1:${PORT}`),
  );
}
