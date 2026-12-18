import { dashboardDate, money, monthLong } from "../../lib/format";
import { Funnel } from "./Funnel";
import { DealsWonChart } from "./DealsWonChart";
import { FollowUps } from "./FollowUps";
import { PipelineBars } from "./PipelineBars";
import { useDashboard } from "./queries";
import { RecentActivity } from "./RecentActivity";
import { RevenueChart } from "./RevenueChart";
import styles from "./DashboardPage.module.css";

function Figure({
  label,
  cents,
  count,
  alert,
  testId,
}: {
  label: string;
  cents?: number;
  count?: number;
  alert?: boolean;
  testId: string;
}) {
  return (
    <div className={alert ? `${styles.figure} ${styles.alert}` : styles.figure}>
      <div className={styles.figureLabel}>{label}</div>
      <div className={`num ${styles.figureValue}`} data-testid={testId}>
        {cents !== undefined ? (
          <>
            {money(cents)}
            <span className={styles.currency}> USD</span>
          </>
        ) : (
          count
        )}
      </div>
    </div>
  );
}

export function DashboardPage() {
  const dashboard = useDashboard();
  if (!dashboard.data) {
    return <p className="muted">{dashboard.isError ? "Couldn't load the dashboard." : "Loading the dashboard"}</p>;
  }
  const d = dashboard.data;
  const h = d.headline;
  const month = monthLong(d.months[d.months.length - 1].month);
  const overdue = d.follow_ups.overdue.length;
  const upcoming = d.follow_ups.upcoming.length;

  return (
    <div className={styles.page}>
      <section className={styles.hero} aria-label="How sales are going">
        <div>
          <h1 className={styles.greet}>{dashboardDate(d.today)}</h1>
          <p className={styles.tagline}>How sales are going</p>
          <div className={styles.figures}>
            <Figure label="Open pipeline" cents={h.open_value_cents} testId="fig-open-value" />
            <Figure label="Expected revenue" cents={h.open_expected_cents} testId="fig-open-expected" />
            <Figure label={`Won in ${month}`} cents={h.won_this_month_cents} testId="fig-won-month" />
            <Figure label={`Deals won in ${month}`} count={h.won_this_month_count} testId="fig-won-count" />
            <Figure
              label="Overdue follow-ups"
              count={h.overdue_count}
              alert={h.overdue_count > 0}
              testId="fig-overdue"
            />
            <Figure label="Won in 12 months" cents={h.won_12_months_cents} testId="fig-won-12" />
          </div>
        </div>
        <div className={styles.chart}>
          <h2 className={styles.heroTitle}>
            Revenue won <span>Per month, last 12 months, USD</span>
          </h2>
          <RevenueChart months={d.months} />
        </div>
      </section>

      <div className={styles.row3}>
        <section className="panel" aria-labelledby="won-title">
          <h2 id="won-title" className="panel-title">
            Deals won
          </h2>
          <p className={`panel-sub ${styles.sub}`}>Per month, last 12 months</p>
          <DealsWonChart months={d.months} />
        </section>
        <section className="panel" aria-labelledby="pipe-title">
          <h2 id="pipe-title" className="panel-title">
            Open pipeline by stage
          </h2>
          <p className={`panel-sub ${styles.sub}`}>Value, and expected revenue in the darker part, USD</p>
          <PipelineBars stages={d.pipeline} />
        </section>
        <section className="panel" aria-labelledby="funnel-title">
          <h2 id="funnel-title" className="panel-title">
            Sales funnel
          </h2>
          <p className={`panel-sub ${styles.sub}`}>Value reaching each stage, USD</p>
          <Funnel stages={d.funnel} />
        </section>
      </div>

      <div className={styles.row2}>
        <section className={`panel ${styles.followUps}`} aria-labelledby="fu-title">
          <h2 id="fu-title" className="panel-title">
            Follow-ups
          </h2>
          <p className={`panel-sub ${styles.sub}`}>
            {overdue} overdue, {upcoming} coming up
          </p>
          <FollowUps overdue={d.follow_ups.overdue} upcoming={d.follow_ups.upcoming} />
        </section>
        <section className="panel" aria-labelledby="recent-title">
          <h2 id="recent-title" className="panel-title">
            Recent activity
          </h2>
          <p className={`panel-sub ${styles.sub}`}>Across all contacts and deals</p>
          <RecentActivity entries={d.recent} />
        </section>
      </div>
    </div>
  );
}
