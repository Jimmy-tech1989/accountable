"""R55: nothing under /api is served without a good token."""

import re
import time

import pytest
from cryptography.hazmat.primitives.asymmetric import ec, rsa
from fastapi.routing import iter_route_contexts
from fastapi.testclient import TestClient
from jwt.algorithms import RSAAlgorithm

from app import people
from app.main import app
from app.people import KEYS_MAX_AGE, KEYS_MIN_GAP, KeysUnavailable, SigningKeys, person_from_token
from tests.conftest import ED, ISSUER, KEY_ID, SIGNING_KEYS, ZONE, person_id, public_keys, signed_in_headers, token_for

OTHER_KEY = ec.generate_private_key(ec.SECP256R1())
A_SECRET = "a-shared-secret-that-is-long-enough-to-sign-with"

API_ROUTES = [
    (method, re.sub(r"{\w+}", "1", route.path))
    for route in iter_route_contexts(app.routes)
    if route.path and route.path.startswith("/api")
    for method in sorted(route.methods or [])
]

BAD_TOKENS = {
    "expired": token_for(exp=int(time.time()) - 60),
    "signed with another key": token_for(key=OTHER_KEY),
    "signed with an unknown key": token_for(key_id="unknown"),
    "signed with a shared secret": token_for(key=A_SECRET, algorithm="HS256"),
    "not signed": token_for(key=None, algorithm="none"),
    "another issuer": token_for(iss="http://elsewhere.invalid/auth/v1"),
    "another audience": token_for(aud="anon"),
    "no expiry": token_for(exp=None),
    "no issuer": token_for(iss=None),
    "no audience": token_for(aud=None),
    "no user": token_for(sub=None),
    "an empty user": token_for(sub=""),
    "no email": token_for(email=None),
    "an empty email": token_for(email=""),
    "not a token": "nonsense",
}


@pytest.fixture
def stranger(client):
    """Not signed in, on an app that otherwise works."""
    return TestClient(app, raise_server_exceptions=False, headers={"X-Time-Zone": ZONE})


def test_the_list_of_routes_is_the_whole_api():
    assert len(API_ROUTES) > 20


@pytest.mark.parametrize("method, path", API_ROUTES)
def test_every_route_refuses_a_missing_or_bad_token(stranger, method, path):
    assert stranger.request(method, path).status_code == 401
    for problem, token in BAD_TOKENS.items():
        response = stranger.request(method, path, headers={"Authorization": f"Bearer {token}"})
        assert response.status_code == 401, problem
        assert isinstance(response.json()["detail"], str)


@pytest.mark.parametrize("authorization", ["", "Bearer", "Bearer ", "Basic abc", token_for()])
def test_anything_but_a_bearer_token_is_refused(stranger, authorization):
    assert stranger.get("/api/me", headers={"Authorization": authorization}).status_code == 401


def test_signing_in_comes_before_anything_else_in_the_request(stranger):
    """A body that can't be read, an unknown address and a missing time zone are all 401 to a stranger."""
    broken = {"Content-Type": "application/json"}
    assert stranger.post("/api/deals", content="{", headers=broken).status_code == 401
    assert stranger.get("/api/nothing").status_code == 401
    assert TestClient(app).get("/api/deals").status_code == 401


def test_a_good_token_is_accepted(client):
    assert client.get("/api/deals").status_code == 200


def test_a_user_named_in_the_request_is_ignored(client):
    sofia = {"user": "sofia@example.com", "email": "sofia@example.com", "sub": person_id("sofia@example.com")}
    named = client.get("/api/me", params=sofia, headers={"X-User": "sofia@example.com"})
    assert named.json()["email"] == ED


@pytest.mark.parametrize("address", ["/docs", "/redoc", "/openapi.json"])
def test_the_documentation_pages_are_off(address):
    assert TestClient(app).get(address).status_code == 404


def test_an_outage_at_supabase_signs_nobody_out(monkeypatch, client):
    def unreachable(_url):
        raise OSError("No route to host")

    monkeypatch.setattr(people, "signing_keys", lambda: SigningKeys(ISSUER, fetch=unreachable))
    response = client.get("/api/me")
    assert response.status_code == 503
    assert isinstance(response.json()["detail"], str)


# The keys


class Supabase:
    """Answers for its key address, counts the visits, and can be out of reach."""

    def __init__(self):
        self.visits = 0
        self.answer = public_keys()
        self.reachable = True
        self.time = 1000.0
        self.keys = SigningKeys(ISSUER, fetch=self.fetch, clock=lambda: self.time)

    def fetch(self, url: str) -> dict:
        assert url == f"{ISSUER}/.well-known/jwks.json"
        self.visits += 1
        if not self.reachable:
            raise TimeoutError("timed out")
        return self.answer


@pytest.fixture
def supabase() -> Supabase:
    return Supabase()


def test_keys_are_fetched_once(supabase):
    for _ in range(5):
        assert supabase.keys.find(KEY_ID)
    assert supabase.visits == 1


def test_unknown_keys_do_not_cause_a_fetch_each(supabase):
    for i in range(20):
        assert supabase.keys.find(f"made-up-{i}") is None
    assert supabase.visits == 1


def test_a_new_key_is_found_after_a_moment(supabase):
    assert supabase.keys.find("new") is None
    supabase.answer["keys"].append({**supabase.answer["keys"][0], "kid": "new"})
    supabase.time += KEYS_MIN_GAP
    assert supabase.keys.find("new")


def test_a_removed_key_stops_working(supabase):
    assert supabase.keys.find(KEY_ID)
    supabase.answer = {"keys": []}
    supabase.time += KEYS_MAX_AGE
    assert supabase.keys.find(KEY_ID) is None


def test_known_keys_keep_working_during_an_outage(supabase):
    supabase.keys.find(KEY_ID)
    supabase.reachable = False
    supabase.time += KEYS_MAX_AGE
    assert supabase.keys.find(KEY_ID)
    with pytest.raises(KeysUnavailable):
        supabase.keys.find("unknown")


def test_an_outage_is_not_made_worse_and_ends_by_itself(supabase):
    supabase.reachable = False
    for _ in range(5):
        with pytest.raises(KeysUnavailable):
            supabase.keys.find(KEY_ID)
    assert supabase.visits == 1
    supabase.reachable = True
    supabase.time += KEYS_MIN_GAP
    assert supabase.keys.find(KEY_ID)


@pytest.mark.parametrize("answer", [{}, [], {"keys": None}, {"keys": ["nonsense"]}])
def test_an_answer_that_is_not_keys_counts_as_an_outage(supabase, answer):
    supabase.answer = answer
    with pytest.raises(KeysUnavailable):
        supabase.keys.find(KEY_ID)


def test_a_shared_secret_among_the_keys_is_never_used(supabase):
    """Were it used, anyone who can read the keys could sign a token."""
    secret = {"kty": "oct", "kid": "secret", "alg": "HS256", "k": "YS1zaGFyZWQtc2VjcmV0"}
    supabase.answer["keys"] += [secret, {"kty": "unheard-of", "kid": "odd"}]
    assert supabase.keys.find("secret") is None
    assert supabase.keys.find("odd") is None
    assert supabase.keys.find(KEY_ID)


def test_rsa_keys_work_too():
    private = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    public = RSAAlgorithm.to_jwk(private.public_key(), as_dict=True)
    keys = SigningKeys(ISSUER, fetch=lambda _url: {"keys": [{**public, "kid": "rsa", "alg": "RS256"}]})
    token = token_for(key=private, key_id="rsa", algorithm="RS256")
    assert person_from_token(token, keys).email == ED


def test_a_clock_a_little_behind_supabase_accepts_a_new_token():
    assert person_from_token(token_for(iat=int(time.time()) + 5), SIGNING_KEYS).id == person_id(ED)


def test_sign_in_is_checked_for_each_person(sign_in):
    sofia = sign_in("sofia.reyes@example.com")
    assert sofia.get("/api/me").json()["name"] == "Sofia Reyes"
    assert sofia.get("/api/me", headers=signed_in_headers()).json()["name"] == "Ed Donner"
