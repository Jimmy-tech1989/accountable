import type { ReactNode } from "react";
import { CircleDollarSign, LayoutDashboard, Users } from "lucide-react";
import { NavLink, Outlet } from "react-router";
import { ModeToggle } from "./ModeToggle";
import { OrgsIcon, PipelineIcon } from "./RailIcons";
import styles from "./Layout.module.css";

const SECTIONS = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/pipeline", label: "Pipeline", icon: PipelineIcon, end: false },
  { to: "/deals", label: "Deals", icon: CircleDollarSign, end: false },
  { to: "/contacts", label: "Contacts", icon: Users, end: false },
  { to: "/organizations", label: "Orgs", icon: OrgsIcon, end: false },
];

/** The icon rail and the page area every section shares. */
export function Layout() {
  return (
    <div className={styles.app}>
      <nav className={styles.rail} aria-label="Sections">
        <div className={styles.logo} aria-label="Accountable">
          A
        </div>
        {SECTIONS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) => (isActive ? `${styles.link} ${styles.active}` : styles.link)}
          >
            <Icon size={22} strokeWidth={1.8} aria-hidden />
            {label}
          </NavLink>
        ))}
        <ModeToggle />
      </nav>
      <main className={styles.main}>
        <Outlet />
      </main>
    </div>
  );
}

/** A page's title row, with actions on the right. */
export function PageHeader({ title, sub, children }: { title: string; sub?: ReactNode; children?: ReactNode }) {
  return (
    <header className={styles.header}>
      <div>
        <h1 className={styles.title}>{title}</h1>
        {sub && <p className={styles.sub}>{sub}</p>}
      </div>
      {children && <div className={styles.actions}>{children}</div>}
    </header>
  );
}
