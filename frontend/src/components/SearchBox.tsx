import { useQuery } from "@tanstack/react-query";
import { Command } from "cmdk";
import { Search } from "lucide-react";
import { useEffect, useState, type FocusEvent, type KeyboardEvent } from "react";
import { useNavigate } from "react-router";
import { api } from "../api";
import type { SearchGroup, SearchResult, SearchResults } from "../types";
import styles from "./SearchBox.module.css";
import { StageBadge } from "./Tags";

const PAUSE_MS = 200;
const LABEL = "Search organizations, contacts and deals";

const GROUPS = [
  { kind: "organizations", heading: "Organizations" },
  { kind: "contacts", heading: "Contacts" },
  { kind: "deals", heading: "Deals" },
] as const;

/** `value`, once it has stayed the same for a moment. */
function useSettled(value: string): string {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), PAUSE_MS);
    return () => clearTimeout(timer);
  }, [value]);
  return settled;
}

/** R60 to R62: finds any organization, contact or deal by name. */
export function SearchBox() {
  const [typed, setTyped] = useState("");
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const text = typed.trim();
  const settled = useSettled(text);

  function openRecord(address: string) {
    setTyped("");
    setOpen(false);
    void navigate(address);
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape") setOpen(false);
    if (event.key === "ArrowDown") setOpen(true);
    // In the text these move the cursor. The list would take them for its own.
    if (event.key === "Home" || event.key === "End") event.stopPropagation();
  }

  function closeWhenLeft(event: FocusEvent) {
    if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
  }

  return (
    <Command className={styles.search} label={LABEL} shouldFilter={false} vimBindings={false} onBlur={closeWhenLeft}>
      <div className={styles.box}>
        <Search size={16} aria-hidden />
        <Command.Input
          placeholder={LABEL}
          value={typed}
          onValueChange={(value) => {
            setTyped(value);
            setOpen(true);
          }}
          onClick={() => setOpen(true)}
          onKeyDown={onKeyDown}
        />
      </div>
      {open && text && (
        <div className={styles.popover}>
          {/* Results for an earlier text are never shown, or Enter could open the wrong record. */}
          {settled === text ? <Results text={text} onChoose={openRecord} /> : <Message>Searching</Message>}
        </div>
      )}
    </Command>
  );
}

function Results({ text, onChoose }: { text: string; onChoose: (address: string) => void }) {
  const { data, isError } = useQuery({
    queryKey: ["search", text],
    // Passing the signal on cancels a search once it's out of date.
    queryFn: ({ signal }) => api.get<SearchResults>(`/search?q=${encodeURIComponent(text)}`, signal),
  });

  if (isError) {
    return (
      <p className={styles.message} role="alert">
        Couldn't search. Check your connection and try again.
      </p>
    );
  }
  if (!data) return <Message>Searching</Message>;
  if (GROUPS.every(({ kind }) => data[kind].found === 0)) return <Message>{`Nothing found for "${text}"`}</Message>;

  return (
    // Pressing the mouse here would take the cursor out of the box, which closes the list.
    <Command.List label="Search results" onMouseDown={(event) => event.preventDefault()}>
      {GROUPS.filter(({ kind }) => data[kind].found > 0).map(({ kind, heading }) => (
        <Command.Group key={kind} heading={<Heading name={heading} group={data[kind]} />}>
          {data[kind].results.map((result) => (
            <Command.Item
              key={result.id}
              value={`${kind}-${result.id}`}
              className={styles.result}
              onSelect={() => onChoose(`/${kind}/${result.id}`)}
            >
              <Result {...result} />
            </Command.Item>
          ))}
        </Command.Group>
      ))}
    </Command.List>
  );
}

function Message({ children }: { children: string }) {
  return (
    <p className={styles.message} role="status">
      {children}
    </p>
  );
}

function Heading({ name, group }: { name: string; group: SearchGroup }) {
  const shown = group.results.length;
  return (
    <span className={styles.heading}>
      {name}
      {group.found > shown && (
        <span>
          <span className="num">{shown}</span> of <span className="num">{group.found}</span> shown
        </span>
      )}
    </span>
  );
}

function Result({ name, organization_name: organization, stage }: SearchResult) {
  return (
    <>
      <span className={styles.name}>{name}</span>
      {organization && <span className={styles.organization}>{organization}</span>}
      {stage && (
        <span className={styles.stage}>
          <StageBadge stage={stage} />
        </span>
      )}
    </>
  );
}
