"""R57, R58: people, their names and initials."""

from concurrent.futures import ThreadPoolExecutor

import pytest
from sqlalchemy import select

from app.people import Person, initials_from_email, name_from_email, people, remember
from app.seed import seed
from tests.conftest import ED, person_id


@pytest.mark.parametrize(
    "email, name, initials",
    [
        ("ed.donner@example.com", "Ed Donner", "ED"),
        ("ed@example.com", "Ed", "E"),
        ("mary_ann.lee@example.com", "Mary Ann Lee", "ML"),
        ("ed.donner+crm.test@example.com", "Ed Donner", "ED"),
        ("ed..donner.@example.com", "Ed Donner", "ED"),
        ("élan.vital@example.com", "Élan Vital", "ÉV"),
        ("_@example.com", "_", "_"),
        ("+crm@example.com", "+crm", "+"),
    ],
)
def test_names_and_initials(email, name, initials):
    assert name_from_email(email) == name
    assert initials_from_email(email) == initials


def everyone(engine) -> dict[str, str]:
    with engine.connect() as conn:
        return {row.id: row.email for row in conn.execute(select(people))}


def test_me(client):
    assert client.get("/api/me").json() == {"name": "Ed Donner", "initials": "ED", "email": ED}


def test_a_person_is_added_once(client, engine):
    client.get("/api/me")
    client.get("/api/me")
    assert everyone(engine) == {person_id(ED): ED}


def test_first_requests_together_add_a_person_once(engine):
    ed = Person(id=person_id(ED), email=ED)
    with ThreadPoolExecutor(8) as pool:
        for done in [pool.submit(remember, engine, ed) for _ in range(8)]:
            done.result()
    assert everyone(engine) == {person_id(ED): ED}


def test_a_changed_email_is_updated(engine):
    remember(engine, Person(id="1", email="ed@example.com"))
    remember(engine, Person(id="1", email="edward@example.com"))
    assert everyone(engine) == {"1": "edward@example.com"}


def test_a_person_is_added_again_after_a_reseed(client, engine, api):
    """The seed can empty the table while the app is running."""
    api.org("Before")
    seed(engine)
    assert person_id(ED) not in everyone(engine)
    api.org("After")
    assert everyone(engine)[person_id(ED)] == ED
