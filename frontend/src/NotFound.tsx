import { Link } from "react-router";
import { ApiError } from "./api";
import { PageHeader } from "./components/Layout";

export function NotFound({ what = "page" }: { what?: string }) {
  return (
    <>
      <PageHeader title={`No such ${what}`} />
      <div className="panel">
        <p>
          This {what} doesn't exist, or it has been deleted. <Link to="/">Go to the dashboard</Link>.
        </p>
      </div>
    </>
  );
}

/** The backend says there's no such record: a 404, or a 422 for an address that isn't a record number. */
export function isMissing(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 404 || error.status === 422);
}

/** What a record page shows without its record: loading, no such record, or a failed load. */
export function RecordFallback({ what, error }: { what: string; error: unknown }) {
  if (!error) return <p className="muted">Loading</p>;
  if (isMissing(error)) return <NotFound what={what} />;
  return (
    <p className="muted" role="alert">
      Couldn't load this {what}. Check that Accountable is still running, then refresh the page.
    </p>
  );
}
