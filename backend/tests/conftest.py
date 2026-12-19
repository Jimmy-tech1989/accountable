"""Each test gets a fresh temporary database, a fixed time and people who are signed in.

Nothing here reaches Supabase: tokens are signed with a key of the tests' own.
"""

import time
from datetime import UTC, date, datetime
from uuid import NAMESPACE_DNS, uuid5

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi.testclient import TestClient
from jwt.algorithms import ECAlgorithm

from app import db, people
from app.db import get_engine, make_engine, metadata, now
from app.main import app
from app.settings import database_url

ED = "ed.donner@example.com"
ZONE = "Europe/London"
TODAY = date(2026, 6, 15)
NOW = datetime(2026, 6, 15, 10, 30, tzinfo=UTC)

SUPABASE_URL = "http://supabase.invalid"
ISSUER = f"{SUPABASE_URL}/auth/v1"
KEY_ID = "test-key"
# Made from a fixed number, because pytest loads this file once and a test importing from it loads it again.
PRIVATE_KEY = ec.derive_private_key(20260615, ec.SECP256R1())


def public_keys(_url: str = "") -> dict:
    """What Supabase's key address would answer."""
    key = ECAlgorithm.to_jwk(PRIVATE_KEY.public_key(), as_dict=True)
    return {"keys": [{**key, "kid": KEY_ID, "alg": "ES256", "use": "sig"}]}


SIGNING_KEYS = people.SigningKeys(ISSUER, fetch=public_keys)


def person_id(email: str) -> str:
    return str(uuid5(NAMESPACE_DNS, email))


def token_for(person: str = ED, key=PRIVATE_KEY, key_id: str = KEY_ID, algorithm: str = "ES256", **claims) -> str:
    """A token like Supabase's. A claim given as None is left out."""
    values = {
        "sub": person_id(person),
        "email": person,
        "iss": ISSUER,
        "aud": "authenticated",
        "iat": int(time.time()),
        "exp": int(time.time()) + 3600,
        **claims,
    }
    values = {name: value for name, value in values.items() if value is not None}
    return jwt.encode(values, key, algorithm=algorithm, headers={"kid": key_id})


def signed_in_headers(email: str = ED, zone: str = ZONE) -> dict[str, str]:
    return {"Authorization": f"Bearer {token_for(email)}", "X-Time-Zone": zone}


@pytest.fixture(autouse=True)
def settings(tmp_path, monkeypatch):
    """Settings of the tests' own, whatever the computer has, so no test can reach real data."""
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{tmp_path / 'test.db'}")
    monkeypatch.setenv("SUPABASE_URL", SUPABASE_URL)
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "test-publishable-key")
    monkeypatch.setattr(people, "signing_keys", lambda: SIGNING_KEYS)
    db.reset_engine()
    yield
    db.reset_engine()


@pytest.fixture
def engine():
    engine = make_engine(database_url())
    metadata.create_all(engine)
    yield engine
    engine.dispose()


@pytest.fixture
def sign_in(engine):
    """Gives a client signed in as anyone, for tests with two people: sign_in("sam.lee@example.com")."""
    app.dependency_overrides[get_engine] = lambda: engine
    app.dependency_overrides[now] = lambda: NOW

    def signed_in_client(email: str = ED, zone: str = ZONE) -> TestClient:
        # No `with`, so the startup that migrates and seeds doesn't run.
        return TestClient(app, raise_server_exceptions=False, headers=signed_in_headers(email, zone))

    yield signed_in_client
    app.dependency_overrides.clear()


@pytest.fixture
def client(sign_in) -> TestClient:
    return sign_in()


class Api:
    """Small helpers that create records and fail loudly if the API refuses."""

    def __init__(self, client: TestClient):
        self.client = client

    def _post(self, path: str, body: dict) -> dict:
        response = self.client.post(path, json=body)
        assert response.status_code == 201, response.text
        return response.json()

    def org(self, name="Northwind Ltd", **fields) -> dict:
        return self._post("/api/organizations", {"name": name, **fields})

    def contact(self, name="Ada Lane", **fields) -> dict:
        return self._post("/api/contacts", {"name": name, **fields})

    def deal(self, name="Deal", stage="new", value_cents=100_00, **fields) -> dict:
        return self._post("/api/deals", {"name": name, "stage": stage, "value_cents": value_cents, **fields})

    def activity(self, description="Call", type="call", occurred_at="2026-06-10T09:00:00", **fields) -> dict:
        """`occurred_at` is in UTC, without the offset."""
        return self._post(
            "/api/activities", {"type": type, "description": description, "occurred_at": f"{occurred_at}Z", **fields}
        )

    def board(self) -> dict[str, list[str]]:
        """Deal names per stage, in board order."""
        columns: dict[str, list[str]] = {}
        for d in sorted(self.client.get("/api/deals").json(), key=lambda d: (d["stage"], d["position"])):
            columns.setdefault(d["stage"], []).append(d["name"])
        return columns

    def positions(self) -> dict[str, list[int]]:
        columns: dict[str, list[int]] = {}
        for d in self.client.get("/api/deals").json():
            columns.setdefault(d["stage"], []).append(d["position"])
        return {k: sorted(v) for k, v in columns.items()}


@pytest.fixture
def api(client) -> Api:
    return Api(client)
