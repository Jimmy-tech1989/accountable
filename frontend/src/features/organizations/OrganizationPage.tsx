import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import { DeleteDialog } from "../../components/DeleteDialog";
import { Fact, LinkedItem, LinkedList, RecordLayout } from "../../components/RecordLayout";
import { LateTag, StageBadge, StatusTag } from "../../components/Tags";
import { money, moneyUsd } from "../../lib/format";
import { isMissing, RecordFallback } from "../../NotFound";
import { Timeline } from "../activities/Timeline";
import { OrganizationForm } from "./OrganizationForm";
import { useOrganization } from "./queries";
import styles from "./OrganizationPage.module.css";

export function websiteHref(website: string): string {
  return /^https?:\/\//i.test(website) ? website : `https://${website}`;
}

export function OrganizationPage() {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const org = useOrganization(id);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // An open form stays, to say itself that the record was deleted (R67).
  if (!org.data || (isMissing(org.error) && !editing)) return <RecordFallback what="organization" error={org.error} />;
  const o = org.data;

  return (
    <>
      <RecordLayout
        kind="Organization"
        name={o.name}
        record={o}
        back={{ to: "/organizations", label: "Organizations" }}
        onEdit={() => setEditing(true)}
        onDelete={() => setDeleting(true)}
        facts={
          <>
            <Fact label="Industry">{o.industry || <span className="muted">Not set</span>}</Fact>
            <Fact label="Website">
              {o.website ? (
                <a href={websiteHref(o.website)} target="_blank" rel="noreferrer">
                  {o.website}
                </a>
              ) : (
                <span className="muted">Not set</span>
              )}
            </Fact>
            <Fact label="Open deals">
              <span className="num">{o.open_deal_count}</span>
            </Fact>
            <Fact label="Open value">
              <span className="num">{moneyUsd(o.open_value_cents)}</span>
            </Fact>
          </>
        }
        left={
          <>
            {o.notes && (
              <section className="panel">
                <h2 className="panel-title">Notes</h2>
                <p className={styles.notes}>{o.notes}</p>
              </section>
            )}
            <LinkedList title="Contacts" count={o.contacts.length} empty="No contacts yet. Add one from Contacts.">
              {o.contacts.map((c) => (
                <LinkedItem
                  key={c.id}
                  to={`/contacts/${c.id}`}
                  name={c.name}
                  meta={c.job_title}
                  end={<StatusTag status={c.status} />}
                />
              ))}
            </LinkedList>
            <LinkedList title="Deals" count={o.deals.length} empty="No deals yet. Add one from the Pipeline.">
              {o.deals.map((d) => (
                <LinkedItem
                  key={d.id}
                  to={`/deals/${d.id}`}
                  name={d.name}
                  meta={<span className="num">{money(d.value_cents)} USD</span>}
                  end={
                    <>
                      {d.late && <LateTag />}
                      <StageBadge stage={d.stage} />
                    </>
                  }
                />
              ))}
            </LinkedList>
          </>
        }
        right={
          <section className="panel">
            <h2 className="panel-title">Timeline</h2>
            <p className="panel-sub">Activities on its contacts and deals, newest first</p>
            <Timeline entries={o.timeline} on={{}} empty="No activities yet. Log one from a contact or deal." />
          </section>
        }
      />
      <OrganizationForm open={editing} onOpenChange={setEditing} organization={o} />
      <DeleteDialog
        kind="organization"
        id={o.id}
        name={o.name}
        open={deleting}
        onOpenChange={setDeleting}
        onDeleted={() => navigate("/organizations")}
      />
    </>
  );
}
