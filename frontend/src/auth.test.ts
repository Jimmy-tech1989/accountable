import { act, screen } from "@testing-library/react";
import { accessToken, changePassword, signIn, signOut } from "./auth";
import { fails, renderApp, stubApi } from "./test/app";
import { aDeal } from "./test/records";
import { aSession, setSession } from "./test/session";

const SIGN_IN = "POST /auth/v1/token?grant_type=password";
const RENEW = "POST /auth/v1/token?grant_type=refresh_token";
const SIGN_OUT = "POST /auth/v1/logout?scope=local";
const USER = "PUT /auth/v1/user";

const maya = aSession("maya.chen@example.com");
const storedSession = () => localStorage.getItem("accountable-session");
const signInButton = () => screen.findByRole("button", { name: "Sign in" });

/** Supabase's answer when it refuses something. */
const refusal = (status: number, code: string) => ({ status, body: { error_code: code, msg: code } });

describe("the token", () => {
  test("is renewed when it's about to run out", async () => {
    const renewed = { ...aSession(), access_token: "renewed" };
    stubApi({ [RENEW]: renewed });
    setSession(aSession("ed.donner@example.com", 10));
    expect(await accessToken()).toBe("renewed");
  });

  test("a session that can't be renewed any more leads to the sign-in screen", async () => {
    stubApi({ [RENEW]: refusal(400, "refresh_token_not_found") });
    setSession(aSession("ed.donner@example.com", -10));
    renderApp("/deals");
    expect(await signInButton()).toBeInTheDocument();
    expect(storedSession()).toBeNull();
  });

  describe("with no connection to renew it", () => {
    const expired = () => aSession("ed.donner@example.com", -10);
    const renewed = { ...aSession(), access_token: "renewed" };
    const renewals = () => vi.mocked(fetch).mock.calls.filter(([url]) => String(url).includes("refresh_token"));
    const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

    beforeEach(() => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      onTestFinished(() => {
        vi.useRealTimers();
      });
    });

    // Ends a renewal a test leaves waiting.
    afterEach(() => act(() => setSession(null)));

    test.each([
      ["out of reach", undefined],
      ["failing", fails(503)],
    ])("loading fails within a few seconds, and works at once when Supabase is back: %s", async (_, answer) => {
      const routes: Record<string, unknown> = { "GET /deals": [aDeal()], [RENEW]: answer };
      stubApi(routes);
      setSession(expired());
      renderApp("/deals");
      await pass(5_000);
      expect(screen.getByText(/Couldn't load deals/)).toBeInTheDocument();
      expect(storedSession()).not.toBeNull();

      routes[RENEW] = renewed;
      expect(await accessToken()).toBe("renewed");
      expect(screen.queryByRole("button", { name: "Sign in" })).not.toBeInTheDocument();
    });

    test("it's renewed as soon as the browser is back online", async () => {
      const routes: Record<string, unknown> = {};
      stubApi(routes);
      setSession(expired());
      const refused = expect(accessToken()).rejects.toThrow("Can't reach the sign-in service");
      await pass(5_000);
      await refused;

      routes[RENEW] = renewed;
      window.dispatchEvent(new Event("online"));
      await pass(0);
      expect(storedSession()).toContain("renewed");
    });

    test("requests share one renewal, however long it takes", async () => {
      stubApi({});
      let answer: (response: Response) => void = () => {};
      vi.mocked(fetch).mockImplementation(() => new Promise((resolve) => (answer = resolve)));
      setSession(expired());
      const first = expect(accessToken()).rejects.toThrow();
      const second = expect(accessToken()).rejects.toThrow();
      await pass(5_000);
      await Promise.all([first, second]);
      const third = accessToken();
      await pass(0);
      expect(renewals()).toHaveLength(1);

      answer(Response.json(renewed));
      expect(await third).toBe("renewed");
    });

    test("a token with a little time left is still used", async () => {
      stubApi({});
      setSession(aSession("ed.donner@example.com", 60));
      const token = accessToken();
      await pass(5_000);
      expect(await token).toBe("token-for-ed.donner@example.com");
    });

    test("another tab's renewal is used, and the old refresh token isn't sent again", async () => {
      stubApi({});
      setSession(expired());
      const refused = expect(accessToken()).rejects.toThrow();
      await pass(5_000);
      await refused;
      const before = renewals().length;

      setSession(renewed);
      expect(await accessToken()).toBe("renewed");
      expect(renewals()).toHaveLength(before);
    });

    test("signing out still works at once", async () => {
      stubApi({ "GET /deals": [] });
      setSession(expired());
      renderApp("/deals");
      await pass(5_000);
      await act(() => signOut());
      expect(screen.getByRole("button", { name: "Sign in" })).toBeInTheDocument();
      expect(storedSession()).toBeNull();
    });

    test("changing a password says it can't reach Supabase", async () => {
      stubApi({});
      setSession(aSession("ed.donner@example.com", 60));
      const refused = expect(changePassword("old-password", "new-password")).rejects.toThrow("Can't reach");
      await pass(5_000);
      await refused;
    });
  });
});

describe("signing out", () => {
  test("ends this browser's session only, and shows the sign-in screen", async () => {
    const sent = stubApi({ "GET /deals": [], [SIGN_OUT]: { status: 204 } });
    renderApp("/deals");
    await act(() => signOut());
    expect(await signInButton()).toBeInTheDocument();
    expect(storedSession()).toBeNull();
    expect(sent.map(({ path }) => path)).toEqual(["/auth/v1/logout?scope=local"]);
  });

  test("works with no connection", async () => {
    stubApi({});
    await signOut();
    expect(await accessToken()).toBeNull();
    expect(storedSession()).toBeNull();
  });

  test("in another tab signs this one out too", async () => {
    stubApi({ "GET /deals": [] });
    renderApp("/deals");
    act(() => setSession(null));
    expect(await signInButton()).toBeInTheDocument();
  });

  test.each([
    ["after signing out", [null, maya]],
    ["straight from one person to another, in another tab", [maya]],
  ])("the next person never sees the last one's records: %s", async (_, sessions) => {
    const routes: Record<string, unknown> = { "GET /deals": [aDeal({ name: "Ed's deal" })] };
    stubApi(routes);
    renderApp("/deals");
    await screen.findByText("Ed's deal");

    delete routes["GET /deals"];
    for (const session of sessions) act(() => setSession(session));
    expect(screen.queryByText("Ed's deal")).not.toBeInTheDocument();
    expect(await screen.findByText(/Couldn't load deals/)).toBeInTheDocument();
    expect(screen.queryByText("Ed's deal")).not.toBeInTheDocument();
  });
});

test.each([
  [refusal(400, "invalid_credentials"), "Email or password is wrong"],
  [refusal(429, "over_request_rate_limit"), "Too many tries. Wait a few minutes and try again."],
  [fails(503), "Can't reach the sign-in service. Check your connection and try again."],
  [refusal(403, "user_banned"), "Couldn't sign in. Please try again."],
])("signing in refused with %j", async (answer, message) => {
  setSession(null);
  stubApi({ [SIGN_IN]: answer });
  await expect(signIn("ed.donner@example.com", "guess")).rejects.toMatchObject({ message });
  expect(storedSession()).toBeNull();
});

describe("changing a password (R66)", () => {
  test("sends the current one with the new one, and stays signed in", async () => {
    const sent = stubApi({ [USER]: aSession().user });
    await changePassword("old-password", "new-password");
    expect(sent[0].body).toMatchObject({ current_password: "old-password", password: "new-password" });
    await expect(accessToken()).resolves.toBe("token-for-ed.donner@example.com");
  });

  test.each([
    [refusal(400, "current_password_invalid"), "current", "Current password is wrong"],
    [refusal(422, "same_password"), "new", "Choose a password you aren't using now"],
    [refusal(422, "weak_password"), "new", "Choose a longer or less common password"],
    [fails(503), null, "Can't reach the sign-in service. Check your connection and try again."],
    [refusal(403, "bad_jwt"), null, "Couldn't change the password. Please try again."],
  ])("%j is pointed out on its field", async (answer, field, message) => {
    stubApi({ [USER]: answer });
    await expect(changePassword("old-password", "new-password")).rejects.toMatchObject({ field, message });
  });
});
