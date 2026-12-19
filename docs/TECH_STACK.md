This project will use the following high level technical stack:

1. Node.js 26, the current LTS (24 or later works) / TypeScript for the frontend, using React and Vite, in `frontend/`
2. Python 3.12 for the backend using uv, with FastAPI, in `backend/`, with `pyproject.toml` and `uv.lock` at the repo root

The frontend gets its data from the backend's JSON API. The backend keeps the data in Postgres on Supabase, or in a SQLite file for the tests, using SQLAlchemy Core with no raw SQL and Alembic for migrations, and fills it with the sample data when the database is new.

Prefer popular, well-supported libraries to custom code, such as for the data tables, the charts and the drag-and-drop pipeline. Don't hand-roll what a mature library does well.

Supabase provides sign-in and the database. The app runs locally, and is set up to be deployed to Render (`render.yaml`).

Commands are npm scripts in a `package.json` at the repo root, with `frontend/` as an npm workspace, so they work the same on Mac, Linux and Windows:

- `npm run dev` starts the backend and the frontend together
- `npm test` runs all the tests and fails if any test fails, or if the backend's or frontend's unit tests cover less than 80%
- `npm run check` runs the formatters, linters, type checkers, gitleaks and `npm test`. `npm run check:quick` leaves out the end-to-end tests
- `npm run format` fixes the formatting
- `npm run seed` resets the database to the sample data

The checks use Prettier, ESLint, ruff, ty and gitleaks, which is installed separately. gitleaks allows the publishable key in the built frontend, because it's public. The root has TypeScript 6 because typescript-eslint doesn't support 7 yet; the frontend is type-checked with its own TypeScript 7.

`docs/STATUS.md` says how to run the app. `README.md` is the course's own guide, so leave it as it is.

Testing will cover:

1. Unit tests for the frontend, using Vitest
2. Unit tests for the backend, using pytest
3. End-to-end tests of the whole app in a browser, in `e2e/`, using Playwright Test (`@playwright/test`) with the installed Google Chrome. They start the app themselves, so `npm test` needs nothing else running.

The tests use a database of their own, so running them never changes your data.
