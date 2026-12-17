import { Link } from "react-router";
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
