"""Sample data (R43), written relative to the day the seed runs (concern 9).

`python -m app.seed` (or `npm run seed`) deletes all data and fills the database
again. It drops and recreates the tables in one transaction.
"""

import random
import sys
from datetime import date, datetime, time, timedelta, tzinfo
from itertools import pairwise

from sqlalchemy import Connection, Engine, Table

from app.crm.deals import USUAL_PROBABILITY
from app.crm.tables import STAGES, activities, added, contacts, deals, organizations
from app.db import get_engine, metadata, migrate_from_nothing, writing
from app.people import people
from app.settings import SettingsError, describe_database

# Invented teammates (concern 19). They're names only, so their ids belong to nobody in Supabase.
TEAM = [
    ("00000000-0000-4000-8000-000000000001", "sofia.reyes@example.com"),
    ("00000000-0000-4000-8000-000000000002", "james.okoro@example.com"),
    ("00000000-0000-4000-8000-000000000003", "nina.hartley@example.com"),
]

# Organizations and contacts were added before anything in the sample happened to them.
FIRST_ADDED_DAYS_AGO = 480

ORGANIZATIONS = [
    ("Harbor Freightways", "Logistics", "harborfreightways.com", "Regional haulier, 140 trucks. Runs its own depots."),
    ("Northgate Supply", "Wholesale", "northgatesupply.com", "Building supplies wholesaler with six branches."),
    ("Brightmill Bakeries", "Food and drink", "brightmill.co", "Family bakery chain, 22 stores and growing."),
    ("Larkspur Dental Group", "Healthcare", "larkspurdental.com", "Eight practices. Head office decides on IT."),
    ("Oakridge Clinics", "Healthcare", "oakridgeclinics.org", "Private clinics, strong on telehealth."),
    ("Kestrel Legal", "Legal services", "kestrellegal.com", "Mid-size law firm. Careful buyers, slow sign-off."),
    ("Summit Plastics", "Manufacturing", "summitplastics.com", "Injection moulding, two plants."),
    ("Tidewater Credit Union", "Financial services", "tidewatercu.org", "Member-owned, 30 branches."),
    ("Fernhill Hotels", "Hospitality", "fernhillhotels.com", "Five boutique hotels."),
    ("Copperline Engineering", "Manufacturing", "copperline.engineering", "Precision parts for aerospace."),
    ("Bluewater Schools Trust", "Education", "bluewaterschools.org", "Seven schools, one central IT team."),
    ("Pinecrest Realty", "Real estate", "pinecrestrealty.com", None),
]

# (name, job title, organization index or None, status)
CONTACTS = [
    ("Dana Whitfield", "Operations Director", 0, "customer"),
    ("Tom Okafor", "IT Manager", 0, "qualified"),
    ("Lena Brooks", "Fleet Manager", 0, "lead"),
    ("Marcus Lee", "Procurement Lead", 1, "customer"),
    ("Sofia Marin", "Branch Manager", 1, "lead"),
    ("Ravi Patel", "Finance Director", 1, "qualified"),
    ("Hannah Cole", "Head of Retail", 2, "customer"),
    ("Owen Fraser", "Owner", 2, "customer"),
    ("Mia Novak", "Store Systems Lead", 2, "qualified"),
    ("Ana Ruiz", "Practice Manager", 3, "qualified"),
    ("Daniel Kim", "Clinical Director", 3, "lead"),
    ("Grace Muller", "Head of Digital", 4, "qualified"),
    ("Samuel Adeyemi", "Medical Director", 4, "customer"),
    ("Ellie Shaw", "Office Manager", 4, "lead"),
    ("Priya Shah", "Managing Partner", 5, "qualified"),
    ("Jonas Berg", "IT Lead", 5, "lead"),
    ("Clara Jensen", "Operations Manager", 5, "customer"),
    ("Victor Hale", "Plant Manager", 6, "customer"),
    ("Nora Quinn", "Supply Chain Lead", 6, "qualified"),
    ("Felix Wagner", "CFO", 6, "lead"),
    ("Isabel Torres", "Head of Branches", 7, "customer"),
    ("Ben Archer", "CIO", 7, "qualified"),
    ("Lucy Park", "Compliance Officer", 7, "lead"),
    ("Jack Moreau", "General Manager", 8, "lead"),
    ("Amara Osei", "Revenue Manager", 8, "qualified"),
    ("Peter Lindqvist", "Group Operations", 8, "customer"),
    ("Chloe Bennett", "Engineering Director", 9, "qualified"),
    ("Arjun Mehta", "Purchasing Manager", 9, "lead"),
    ("Rosa Delgado", "Quality Manager", 9, "customer"),
    ("Simon Grant", "Business Manager", 10, "qualified"),
    ("Helen Ward", "Head of IT", 10, "lead"),
    ("Yusuf Rahman", "Data Lead", 10, "lead"),
    ("Kate Morgan", "Director", 11, "lead"),
    ("Leo Fischer", "Office Manager", 11, "qualified"),
    ("Zoe Carter", "Lettings Manager", 11, "lead"),
    ("Ethan Doyle", "Consultant", None, "lead"),
    ("Maya Lindgren", "Freelance Buyer", None, "qualified"),
    ("Noah Ellis", "Independent Advisor", None, "lead"),
    ("Iris Novak", "Founder", None, "lead"),
    ("Paul Bianchi", "Facilities Manager", 3, "customer"),
]

# (name, organization index, contact index, stage, value in dollars, close date as a rule)
# Close-date rules: ("ahead", days) from today, ("late", days) before today,
# ("won", months ago, day of month) for Won and Lost.
DEALS = [
    ("Fleet telematics pilot", 0, 2, "new", 32_000, ("ahead", 65)),
    ("Website rebuild", 3, 10, "new", 18_500, ("ahead", 45)),
    ("POS rollout, 12 stores", 2, 8, "new", 54_000, ("ahead", 90)),
    ("Annual support plan", 5, 15, "new", 12_000, ("late", 12)),
    ("Warehouse scanners", 1, 4, "new", 27_500, ("ahead", 55)),
    ("Staff training days", 4, 13, "new", 9_800, ("ahead", 36)),
    ("Cloud backup migration", 5, 14, "qualified", 41_000, ("ahead", 44)),
    ("Route planning licences", 0, 1, "qualified", 36_000, ("ahead", 58)),
    ("Patient portal", 4, 11, "qualified", 68_000, ("late", 16)),
    ("Loyalty app", 2, 6, "qualified", 29_500, ("ahead", 32)),
    ("Energy monitoring", 6, 18, "qualified", 44_000, ("ahead", 75)),
    ("ERP integration", 6, 17, "proposal", 96_000, ("ahead", 29)),
    ("Inventory sync", 1, 3, "proposal", 58_000, ("ahead", 14)),
    ("Practice management suite", 3, 9, "proposal", 47_500, ("late", 4)),
    ("Data warehouse", 7, 21, "proposal", 72_000, ("ahead", 50)),
    ("Guest wifi refresh", 8, 24, "proposal", 23_000, ("ahead", 21)),
    ("Branch kiosks", 7, 20, "negotiation", 84_000, ("ahead", 6)),
    ("Three-year service contract", 6, 19, "negotiation", 61_000, ("late", 19)),
    ("Compliance reporting", 5, 16, "negotiation", 39_000, ("ahead", 17)),
    ("Classroom devices", 10, 29, "negotiation", 52_000, ("ahead", 25)),
    ("Store wifi upgrade", 2, 7, "won", 38_000, ("won", 0, 9)),
    ("Telehealth add-on", 4, 12, "won", 26_000, ("won", 0, 3)),
    ("Driver app", 0, 0, "won", 52_000, ("won", 1, 21)),
    ("Records scanning", 7, 20, "won", 64_000, ("won", 2, 14)),
    ("Tooling database", 9, 28, "won", 47_000, ("won", 3, 8)),
    ("Check-in kiosks", 8, 25, "won", 33_500, ("won", 4, 19)),
    ("Depot cameras", 1, 3, "won", 71_000, ("won", 5, 11)),
    ("Matter management", 5, 16, "won", 58_000, ("won", 7, 23)),
    ("Clinic scheduling", 3, 39, "won", 42_000, ("won", 9, 6)),
    ("Shop-floor tablets", 6, 17, "won", 49_000, ("won", 11, 16)),
    ("Records digitisation", 7, 22, "lost", 45_000, ("won", 1, 28)),
    ("Kiosk hardware", 1, 5, "lost", 22_000, ("won", 2, 12)),
    ("Booking engine", 8, 23, "lost", 37_000, ("won", 4, 7)),
    ("Lettings portal", 11, 32, "lost", 19_500, ("won", 6, 18)),
    ("Quality dashboards", 9, 27, "lost", 31_000, ("won", 8, 25)),
    ("Payroll export", 9, 26, "won", 21_000, ("won", 10, 12)),
    ("Menu boards", 2, 7, "won", 17_500, ("won", 6, 9)),
    ("Visitor sign-in", 10, 29, "won", 14_000, ("won", 4, 26)),
    ("Plant sensors", 6, 18, "won", 36_000, ("won", 2, 20)),
    ("Branch printers", 7, 21, "won", 12_500, ("won", 1, 6)),
]

# How far a Lost deal got before it was lost.
LOST_FROM = {
    "Records digitisation": "negotiation",
    "Kiosk hardware": "proposal",
    "Booking engine": "qualified",
    "Lettings portal": "new",
    "Quality dashboards": "proposal",
}

# (type, contact index, deal index or None, description, days ago, follow-up rule)
# Follow-up rules: None, ("overdue", days ago), ("upcoming", days ahead), ("done", days ago).
ENTRIES = [
    ("call", 0, 22, "Call about driver app rollout to second depot", 40, None),
    ("call", 20, 16, "Wants 14 kiosks, not 12. Sending new figures.", 0, ("upcoming", 2)),
    ("email", 7, 20, "Signed order form received", 5, None),
    ("note", 11, 8, "IT lead is away until the 13th", 6, ("overdue", 3)),
    ("call", 14, 6, "Asked for two ERP references", 7, ("overdue", 6)),
    ("call", 20, 16, "Call about kiosk pricing", 12, ("overdue", 8)),
    ("email", 9, 13, "Send revised proposal", 14, ("overdue", 5)),
    ("call", 3, 12, "Check budget sign-off", 9, ("overdue", 4)),
    ("email", 17, 11, "Email the ERP case study", 11, ("overdue", 2)),
    ("note", 19, 17, "Legal reviewing the liability clause", 10, ("overdue", 1)),
    ("call", 11, 8, "Confirm demo date", 3, ("upcoming", 1)),
    ("email", 17, 11, "Book on-site visit", 2, ("upcoming", 0)),
    ("call", 1, 7, "Agree backup scope", 4, ("upcoming", 3)),
    ("email", 6, 9, "Send loyalty app wireframes", 1, ("upcoming", 5)),
    ("call", 29, 19, "Walk through device pricing tiers", 2, ("upcoming", 6)),
    ("note", 24, 15, "Prefers a phased install across the five hotels", 6, ("upcoming", 12)),
    ("email", 21, 14, "Share data warehouse sizing", 8, ("upcoming", 20)),
    ("call", 16, 18, "Quarterly check-in", 30, ("done", 20)),
    ("email", 3, 26, "Sent depot camera invoice", 160, ("done", 150)),
    ("call", 12, 21, "Kick-off for telehealth add-on", 12, ("done", 8)),
    ("note", 25, 25, "Check-in kiosks live in all hotels", 100, ("done", 90)),
    ("call", 28, 24, "Training plan agreed", 85, ("done", 80)),
    ("call", 2, 0, "First call. Interested in a 10-truck pilot.", 9, None),
    ("email", 10, 1, "Sent website rebuild overview", 8, None),
    ("note", 8, 2, "POS rollout depends on new store openings", 6, None),
    ("call", 15, 3, "Support plan renewal is overdue on their side", 20, None),
    ("email", 4, 4, "Sent scanner spec sheet", 5, None),
    ("note", 13, 5, "Needs training before the summer", 4, None),
    ("call", 14, 6, "Discussed backup retention rules", 16, None),
    ("email", 1, 7, "Sent route planning licence prices", 18, None),
    ("call", 6, 9, "Loyalty app call with marketing", 12, None),
    ("note", 18, 10, "Energy monitoring pilot on one line first", 15, None),
    ("call", 17, 11, "ERP integration workshop", 22, None),
    ("email", 3, 12, "Inventory sync proposal sent", 19, None),
    ("call", 9, 13, "Walkthrough of practice suite", 25, None),
    ("note", 21, 14, "Data warehouse needs board approval", 13, None),
    ("call", 24, 15, "Site survey booked for wifi", 10, None),
    ("email", 19, 17, "Sent contract draft", 26, None),
    ("call", 16, 18, "Compliance reporting demo went well", 21, None),
    ("note", 29, 19, "Budget comes from the trust, not the schools", 17, None),
    ("note", 22, 30, "Went with an incumbent supplier", 35, None),
    ("call", 5, 31, "Price too high for this year", 75, None),
    ("email", 23, 32, "Booking engine paused, new owners", 125, None),
    ("note", 30, None, "Met at the schools IT conference", 45, None),
    ("call", 31, None, "Wants a data training session", 28, None),
    ("email", 33, None, "Sent intro pack", 33, None),
    ("note", 35, None, "Referral from Dana Whitfield", 50, None),
    ("call", 36, None, "Buys for three small retailers", 24, None),
    ("email", 38, None, "Asked for a price list", 3, None),
    ("note", 26, None, "Expanding to a third site next year", 60, None),
    ("call", 34, None, "Lettings team of six", 40, None),
    ("note", 37, None, "Advises two of our customers", 70, None),
]


def _months_ago(on: date, months: int, day: int) -> date:
    year, month = on.year, on.month - months
    while month < 1:
        year, month = year - 1, month + 12
    result = date(year, month, min(day, 28))
    return min(result, on)


def _at(day: date, hour: int, minute: int, zone: tzinfo | None) -> datetime:
    return datetime.combine(day, time(hour, minute), zone)


def _close_date(rule: tuple, on: date) -> date:
    kind = rule[0]
    if kind == "ahead":
        return on + timedelta(days=rule[1])
    if kind == "late":
        return on - timedelta(days=rule[1])
    return _months_ago(on, rule[1], rule[2])


def _path(stage: str, name: str) -> list[str]:
    """The stages a deal went through to reach its stage."""
    order = ["new", "qualified", "proposal", "negotiation"]
    if stage == "won":
        # Small deals often skip straight from a proposal to Won.
        dollars = next(d[4] for d in DEALS if d[0] == name)
        return ["new", "proposal", "won"] if dollars < 30_000 else ["new", "proposal", "negotiation", "won"]
    if stage == "lost":
        return order[: order.index(LOST_FROM[name]) + 1] + ["lost"]
    return order[: order.index(stage) + 1]


def _teammate(index: int) -> str:
    """Spreads the records across the teammates."""
    return TEAM[index % len(TEAM)][0]


def _insert_all(conn: Connection, table: Table, rows: list[dict]) -> list[int]:
    """Add the rows in one go, and return their ids in the same order."""
    query = table.insert().returning(table.c.id, sort_by_parameter_order=True)
    return list(conn.execute(query, rows).scalars())


def fill(conn: Connection, now: datetime | None = None) -> None:
    """Put the sample data into empty tables. "Today" is by the clock of the computer running this."""
    now = now or datetime.now().astimezone().replace(microsecond=0)
    rng = random.Random(7)
    conn.execute(people.insert(), [{"id": person_id, "email": email} for person_id, email in TEAM])
    org_ids = _fill_organizations(conn, now)
    contact_ids = _fill_contacts(conn, now, rng, org_ids)
    deal_ids = _fill_deals(conn, now, rng, org_ids, contact_ids)
    _fill_activities(conn, now, rng, contact_ids, deal_ids)


def _fill_organizations(conn: Connection, now: datetime) -> list[int]:
    first_day = now - timedelta(days=FIRST_ADDED_DAYS_AGO)
    rows = [
        {
            "name": name,
            "industry": industry,
            "website": website,
            "notes": notes,
            **added(_teammate(i), first_day + timedelta(days=i)),
        }
        for i, (name, industry, website, notes) in enumerate(ORGANIZATIONS)
    ]
    return _insert_all(conn, organizations, rows)


def _fill_contacts(conn: Connection, now: datetime, rng: random.Random, org_ids: list[int]) -> list[int]:
    first_day = now - timedelta(days=FIRST_ADDED_DAYS_AGO - len(ORGANIZATIONS))
    rows = []
    for i, (name, job_title, org, status) in enumerate(CONTACTS):
        first, last = name.lower().split(" ", 1)
        domain = ORGANIZATIONS[org][2] if org is not None else "mail.com"
        rows.append(
            {
                "name": name,
                "job_title": job_title,
                "organization_id": org_ids[org] if org is not None else None,
                "status": status,
                "email": f"{first}.{last.replace(' ', '')}@{domain}",
                "phone": f"+1 555 {rng.randint(100, 999)} {rng.randint(1000, 9999)}",
                **added(_teammate(i), first_day + timedelta(days=i // 2)),
            }
        )
    return _insert_all(conn, contacts, rows)


def _fill_deals(
    conn: Connection, now: datetime, rng: random.Random, org_ids: list[int], contact_ids: list[int]
) -> list[int]:
    """Add the deals, with the stage-change entries that lead to each one's stage."""
    on = now.date()
    deal_rows, moves = [], []
    positions = {stage: 0 for stage in STAGES}
    for i, (name, org, contact, stage, dollars, rule) in enumerate(DEALS):
        close = _close_date(rule, on)
        path = _path(stage, name)
        # Spread out before the close date for closed deals, and before today for open ones.
        last_day = min(close, on) if stage in ("won", "lost") else on - timedelta(days=rng.randint(1, 20))
        step = rng.randint(6, 12)
        first_day = last_day - timedelta(days=step * (len(path) - 1))
        history = added(_teammate(i), _at(first_day, 9, 0, now.tzinfo))
        for move, (old, new) in enumerate(pairwise(path)):
            day = first_day + timedelta(days=step * (move + 1))
            moment = min(_at(day, 9 + (move * 2) % 8, rng.choice([4, 18, 32, 42, 55]), now.tzinfo), now)
            moves.append((i, f"Moved from {old.capitalize()} to {new.capitalize()}", moment))
            # Each move is a change to the deal (R57).
            history.update(updated_at=moment, version=move + 2)
        deal_rows.append(
            {
                "name": name,
                "organization_id": org_ids[org],
                "contact_id": contact_ids[contact],
                "stage": stage,
                "value_cents": dollars * 100,
                "probability": USUAL_PROBABILITY[stage],
                "close_date": close,
                "position": positions[stage],
                "version": 1,
                **history,
            }
        )
        positions[stage] += 1

    deal_ids = _insert_all(conn, deals, deal_rows)
    entries = [
        {
            "type": "stage_change",
            "deal_id": deal_ids[i],
            "description": description,
            "occurred_at": moment,
            **added(_teammate(i), moment),
        }
        for i, description, moment in moves
    ]
    conn.execute(activities.insert(), entries)
    return deal_ids


def _fill_activities(
    conn: Connection, now: datetime, rng: random.Random, contact_ids: list[int], deal_ids: list[int]
) -> None:
    on = now.date()
    rows = []
    for i, (kind, contact, deal, description, days_ago, follow) in enumerate(ENTRIES):
        day = on - timedelta(days=days_ago)
        moment = _at(day, 9 + rng.randint(0, 7), rng.choice([0, 10, 15, 20, 30, 42, 45, 50]), now.tzinfo)
        if days_ago == 0:
            moment = min(moment, now - timedelta(minutes=5))
        follow_up, done = None, False
        if follow:
            rule, days = follow
            follow_up = on - timedelta(days=days) if rule in ("overdue", "done") else on + timedelta(days=days)
            done = rule == "done"
        rows.append(
            {
                "type": kind,
                "contact_id": contact_ids[contact],
                "deal_id": deal_ids[deal] if deal is not None else None,
                "description": description,
                "occurred_at": moment,
                "follow_up_date": follow_up,
                "done": done,
                **added(_teammate(i), moment),
            }
        )
    conn.execute(activities.insert(), rows)


def seed(engine: Engine, now: datetime | None = None) -> None:
    """R4: replace everything with fresh sample data, all or nothing."""
    with writing(engine) as conn:
        metadata.drop_all(conn)
        migrate_from_nothing(conn)
        fill(conn, now)


def _confirmed() -> bool:
    """Only `wipe`, typed by a person, counts."""
    try:
        return input("Type wipe to go ahead: ") == "wipe"
    except EOFError:
        return False


def main() -> None:
    try:
        engine = get_engine()
    except SettingsError as error:
        sys.exit(str(error))
    database = describe_database(engine.url)
    print(f"This deletes all data in {database}, and loads fresh sample data.", flush=True)
    if engine.dialect.name != "sqlite" and not _confirmed():
        sys.exit("\nNothing was changed.")
    seed(engine)
    print(f"Sample data loaded into {database}. Refresh the browser if Accountable is open.")


if __name__ == "__main__":
    main()
