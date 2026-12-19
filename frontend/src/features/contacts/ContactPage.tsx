import { NotebookPen } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { DeleteDialog } from "../../components/DeleteDialog";
import { Fact, LinkedItem, LinkedList, RecordLayout } from "../../components/RecordLayout";
import { LateTag, StageBadge, StatusTag } from "../../components/Tags";
import { money } from "../../lib/format";
import { isMissing, RecordFallback } from "../../NotFound";
import { ActivityForm } from "../activities/ActivityForm";
import { Timeline } from "../activities/Timeline";
import { ContactForm } from "./ContactForm";
import { useContact } from "./queries";

export function ContactPage() {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const contact = useContact(id);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [logging, setLogging] = useState(false);

  // An open form stays, to say itself that the record was deleted (R67).
  if (!contact.data || (isMissing(contact.error) && !editing))
    return <RecordFallback what="contact" error={contact.error} />;
  const c = contact.data;
  const notSet = <span className="muted">Not set</span>;

  return (
    <>
      <RecordLayout
        kind="Contact"
        name={c.name}
        record={c}
        tags={<StatusTag status={c.status} />}
        back={{ to: "/contacts", label: "Contacts" }}
        onEdit={() => setEditing(true)}
        onDelete={() => setDeleting(true)}
        actions={
          <button type="button" className="btn" onClick={() => setLogging(true)}>
            <NotebookPen size={16} aria-hidden /> Log activity
          </button>
        }
        facts={
          <>
            <Fact label="Organization">
              {c.organization_id ? (
                <Link to={`/organizations/${c.organization_id}`}>{c.organization_name}</Link>
              ) : (
                notSet
              )}
            </Fact>
            <Fact label="Job title">{c.job_title || notSet}</Fact>
            <Fact label="Email">{c.email ? <a href={`mailto:${c.email}`}>{c.email}</a> : notSet}</Fact>
            <Fact label="Phone">{c.phone ? <span className="num">{c.phone}</span> : notSet}</Fact>
          </>
        }
        left={
          <LinkedList title="Deals" count={c.deals.length} empty="No deals with this contact as main contact.">
            {c.deals.map((d) => (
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
        }
        right={
          <section className="panel">
            <h2 className="panel-title">Timeline</h2>
            <p className="panel-sub">Newest first</p>
            <Timeline
              entries={c.timeline}
              on={{ contactId: c.id }}
              empty="Nothing logged yet. Use Log activity to add a call, email or note."
            />
          </section>
        }
      />
      <ContactForm open={editing} onOpenChange={setEditing} contact={c} />
      <ActivityForm open={logging} onOpenChange={setLogging} preset={{ contactId: c.id }} />
      <DeleteDialog
        kind="contact"
        id={c.id}
        name={c.name}
        open={deleting}
        onOpenChange={setDeleting}
        onDeleted={() => navigate("/contacts")}
      />
    </>
  );
}
