import { NotebookPen } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { DeleteDialog } from "../../components/DeleteDialog";
import { Fact, RecordLayout } from "../../components/RecordLayout";
import { LateTag, StageBadge } from "../../components/Tags";
import { formatDate, moneyRounded, moneyUsd, percent } from "../../lib/format";
import { isMissing, RecordFallback } from "../../NotFound";
import { ActivityForm } from "../activities/ActivityForm";
import { Timeline } from "../activities/Timeline";
import { DealForm } from "./DealForm";
import styles from "./DealPage.module.css";
import { useDeal } from "./queries";

export function DealPage() {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const deal = useDeal(id);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [logging, setLogging] = useState(false);

  // An open form stays, to say itself that the record was deleted (R67).
  if (!deal.data || (isMissing(deal.error) && !editing)) return <RecordFallback what="deal" error={deal.error} />;
  const d = deal.data;
  const notSet = <span className="muted">Not set</span>;

  return (
    <>
      <RecordLayout
        kind="Deal"
        name={d.name}
        record={d}
        tags={
          <>
            <StageBadge stage={d.stage} />
            {d.late && <LateTag />}
          </>
        }
        back={{ to: "/deals", label: "Deals" }}
        onEdit={() => setEditing(true)}
        onDelete={() => setDeleting(true)}
        actions={
          <button type="button" className="btn" onClick={() => setLogging(true)}>
            <NotebookPen size={16} aria-hidden /> Log activity
          </button>
        }
        facts={
          <>
            <Fact label="Value">
              <span className="num">{moneyUsd(d.value_cents)}</span>
            </Fact>
            <Fact label="Probability">
              <span className="num">{percent(d.probability)}</span>
            </Fact>
            <Fact label="Expected revenue">
              <span className="num">{moneyRounded(d.expected_cents)} USD</span>
            </Fact>
            <Fact label="Close date">
              {d.close_date ? <span className="num">{formatDate(d.close_date)}</span> : notSet}
            </Fact>
          </>
        }
        left={
          <section className="panel">
            <h2 className="panel-title">Details</h2>
            <dl className={styles.details}>
              <Detail label="Organization">
                {d.organization_id ? (
                  <Link to={`/organizations/${d.organization_id}`}>{d.organization_name}</Link>
                ) : (
                  notSet
                )}
              </Detail>
              <Detail label="Main contact">
                {d.contact_id ? <Link to={`/contacts/${d.contact_id}`}>{d.contact_name}</Link> : notSet}
              </Detail>
              <Detail label="Stage">
                <StageBadge stage={d.stage} />
              </Detail>
              <Detail label="Expected revenue">
                <span className="num">{moneyRounded(d.expected_cents)} USD</span>
                <span className="muted"> (value times probability)</span>
              </Detail>
            </dl>
          </section>
        }
        right={
          <section className="panel">
            <h2 className="panel-title">Timeline</h2>
            <p className="panel-sub">Newest first, with each change of stage</p>
            <Timeline
              entries={d.timeline}
              on={{ dealId: d.id }}
              empty="Nothing logged yet. Use Log activity to add a call, email or note."
            />
          </section>
        }
      />
      <DealForm open={editing} onOpenChange={setEditing} deal={d} />
      <ActivityForm open={logging} onOpenChange={setLogging} preset={{ dealId: d.id }} />
      <DeleteDialog
        kind="deal"
        id={d.id}
        name={d.name}
        open={deleting}
        onOpenChange={setDeleting}
        onDeleted={() => navigate("/deals")}
      />
    </>
  );
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={styles.detail}>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}
