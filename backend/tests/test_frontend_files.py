"""R63: the backend serves the built frontend, and any page address opens the app."""

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.main import app, serve_frontend

BROWSER_OPENS_A_PAGE = {"Accept": "text/html,application/xhtml+xml,*/*;q=0.8"}


@pytest.fixture
def built_app(tmp_path, client):
    """The real app's routes with a built frontend of the test's own, so it doesn't matter if there's a real one."""
    (tmp_path / "secret.txt").write_text("outside")
    folder = tmp_path / "dist"
    (folder / "assets").mkdir(parents=True)
    (folder / "index.html").write_text("<title>Accountable</title>")
    (folder / "favicon.svg").write_text("<svg/>")
    (folder / "assets" / "index-abc.js").write_text("start()")
    (folder / "assets" / "leak.txt").symlink_to(tmp_path / "secret.txt")
    built = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
    built.user_middleware = app.user_middleware
    built.include_router(app.router)
    serve_frontend(built, folder)
    return TestClient(built, headers=client.headers)


@pytest.mark.parametrize("address", ["/", "/deals", "/deals/12", "/no/such/page"])
def test_a_page_address_opens_the_app(built_app, address):
    page = built_app.get(address, headers=BROWSER_OPENS_A_PAGE)
    assert page.status_code == 200
    assert "Accountable" in page.text
    # Or a browser could keep a page that asks for scripts a deploy has removed.
    assert page.headers["cache-control"] == "no-cache"


def test_files_are_served(built_app):
    assert built_app.get("/assets/index-abc.js").text == "start()"
    assert built_app.get("/favicon.svg").text == "<svg/>"


@pytest.mark.parametrize("address", ["/api/nothing", "/api/deals/1/nothing", "/assets/index-old.js", "/nothing.js"])
def test_an_unknown_api_address_or_missing_script_is_not_the_app(built_app, address):
    assert built_app.get(address).status_code == 404


@pytest.mark.parametrize(
    "address",
    ["/%2e%2e/secret.txt", "/assets/%2e%2e/%2e%2e/secret.txt", "/..%2fsecret.txt", "/assets/leak.txt", "/%00"],
)
@pytest.mark.parametrize("headers", [{}, BROWSER_OPENS_A_PAGE])
def test_nothing_outside_the_built_folder_is_served(built_app, address, headers):
    assert "outside" not in built_app.get(address, headers=headers).text


def test_the_app_works_without_a_built_frontend(tmp_path):
    bare = FastAPI()
    serve_frontend(bare, tmp_path / "dist")
    assert TestClient(bare).get("/deals", headers=BROWSER_OPENS_A_PAGE).status_code == 404
