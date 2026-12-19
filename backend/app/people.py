"""Who is signed in. Supabase signs people in, and this checks the tokens it gives them (R55, concern 18)."""

import json
import logging
import re
import threading
import time
import urllib.request
from collections.abc import Callable
from dataclasses import dataclass
from functools import lru_cache
from typing import Annotated

import jwt
from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import Column, Engine, Table, Text, select

from app.db import Db, metadata, writing
from app.settings import supabase_url

router = APIRouter(tags=["people"])
logger = logging.getLogger(__name__)

# `id` is the user's id in Supabase. Names are worked out from the email, not stored (R58).
people = Table(
    "people",
    metadata,
    Column("id", Text, primary_key=True),
    Column("email", Text, nullable=False),
)


# Names


def _name_parts(email: str) -> list[str]:
    before_at = email.split("@")[0]
    parts = [part for part in re.split(r"[._]", before_at.split("+")[0]) if part]
    return parts or [before_at or email]


def name_from_email(email: str) -> str:
    """R58: ed.donner@example.com is "Ed Donner"."""
    return " ".join(part[0].upper() + part[1:] for part in _name_parts(email))


def initials_from_email(email: str) -> str:
    parts = _name_parts(email)
    ends = parts if len(parts) == 1 else [parts[0], parts[-1]]
    return "".join(part[0].upper() for part in ends)


@dataclass(frozen=True)
class Person:
    id: str
    email: str

    @property
    def name(self) -> str:
        return name_from_email(self.email)

    @property
    def initials(self) -> str:
        return initials_from_email(self.email)


# Supabase's public signing keys

# Only kinds where the public key can't sign. With any other, whoever reads the key could forge a token.
ASYMMETRIC = {"ES256", "RS256", "EdDSA"}
KEYS_MAX_AGE = 600
# Also the longest wait for a new key to be noticed, and for a retry after Supabase was out of reach.
KEYS_MIN_GAP = 10
FETCH_TIMEOUT = 5


class KeysUnavailable(Exception):
    """Supabase's keys can't be fetched, so the token can't be judged either way."""


def fetch_json(url: str) -> dict:
    with urllib.request.urlopen(url, timeout=FETCH_TIMEOUT) as response:
        return json.load(response)


class SigningKeys:
    """Supabase's public keys, kept in memory and fetched again now and then.

    Anyone can send a token that names an unknown key, so that alone never causes more than
    one fetch in KEYS_MIN_GAP seconds. Keys already known keep working while Supabase is out of reach.
    """

    def __init__(
        self,
        issuer: str,
        fetch: Callable[[str], dict] = fetch_json,
        clock: Callable[[], float] = time.monotonic,
    ):
        self.issuer = issuer
        self._fetch = fetch
        self._clock = clock
        self._lock = threading.Lock()
        self._keys: dict[str, jwt.PyJWK] = {}
        self._fetched_at: float | None = None
        self._tried_at: float | None = None
        self._last_try_failed = False

    def find(self, key_id: str) -> jwt.PyJWK | None:
        key = self._keys.get(key_id)
        if key is not None and not self._older_than(self._fetched_at, KEYS_MAX_AGE):
            return key
        # A known key is good enough while someone else is fetching. An unknown one has to wait.
        if self._lock.acquire(blocking=key is None):
            try:
                if self._older_than(self._tried_at, KEYS_MIN_GAP):
                    self._refresh()
            finally:
                self._lock.release()
        key = self._keys.get(key_id)
        if key is None and self._last_try_failed:
            raise KeysUnavailable
        return key

    def _older_than(self, moment: float | None, seconds: float) -> bool:
        return moment is None or self._clock() - moment >= seconds

    def _refresh(self) -> None:
        try:
            found = self._fetch(f"{self.issuer}/.well-known/jwks.json")["keys"]
            usable = [key for key in map(_usable_key, found) if key]
        except (OSError, ValueError, LookupError, TypeError, AttributeError) as error:
            self._last_try_failed = True
            logger.warning("Supabase's signing keys could not be fetched: %s", error)
        else:
            self._keys = {key.key_id: key for key in usable if key.key_id}
            self._fetched_at = self._clock()
            self._last_try_failed = False
            if not self._keys:
                logger.warning("Supabase has no asymmetric signing key, so nobody can sign in")
        self._tried_at = self._clock()


def _usable_key(data: dict) -> jwt.PyJWK | None:
    try:
        key = jwt.PyJWK(data)
    except jwt.PyJWTError:
        return None
    return key if key.algorithm_name in ASYMMETRIC else None


@lru_cache
def signing_keys() -> SigningKeys:
    return SigningKeys(f"{supabase_url()}/auth/v1")


# The token check


def person_from_token(token: str, keys: SigningKeys) -> Person:
    """The person a token was given to. Raises jwt.PyJWTError if it isn't a good one."""
    key_id = jwt.get_unverified_header(token).get("kid")
    key = keys.find(key_id) if key_id else None
    if key is None:
        raise jwt.InvalidTokenError("Signed with an unknown key")
    claims = jwt.decode(
        token,
        key,
        algorithms=[key.algorithm_name],
        issuer=keys.issuer,
        audience="authenticated",
        # Supabase's clock and ours can differ a little, and a new token would look like one from the future.
        leeway=30,
        options={"require": ["exp", "iss", "aud", "sub", "email"]},
    )
    if not claims["sub"] or not isinstance(claims["email"], str) or not claims["email"]:
        raise jwt.InvalidTokenError("Names nobody")
    return Person(id=claims["sub"], email=claims["email"])


def check_sign_in(authorization: str | None) -> Person:
    """R55: the person whose token is in the Authorization header, or a 401."""
    scheme, _, token = (authorization or "").partition(" ")
    refused = HTTPException(401, detail="Sign in to continue", headers={"WWW-Authenticate": "Bearer"})
    if scheme.lower() != "bearer" or not token:
        raise refused
    try:
        return person_from_token(token.strip(), signing_keys())
    except jwt.PyJWTError:
        raise refused from None
    except KeysUnavailable:
        # Not a 401, which would sign everyone out because of an outage.
        raise HTTPException(503, detail="Signing in can't be checked right now. Try again in a moment") from None


# The signed-in person, for routes


def remember(engine: Engine, person: Person) -> None:
    """Add the person on first use, and keep their email up to date."""
    known = select(people.c.email).where(people.c.id == person.id)
    with engine.connect() as conn:
        if conn.execute(known).scalar() == person.email:
            return
    with writing(engine) as conn:
        # Looked up again, because another of the person's first requests may have just added them.
        if conn.execute(known).first() is None:
            conn.execute(people.insert().values(id=person.id, email=person.email))
        else:
            conn.execute(people.update().where(people.c.id == person.id).values(email=person.email))


def signed_in_person(request: Request, engine: Db) -> Person:
    """main.py has already checked the token and left the person on the request."""
    person: Person = request.state.person
    remember(engine, person)
    return person


Me = Annotated[Person, Depends(signed_in_person)]


@router.get("/me")
def read_me(me: Me) -> dict:
    return {"name": me.name, "initials": me.initials, "email": me.email}
