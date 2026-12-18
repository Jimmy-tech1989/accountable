import { apiGet, expect, reseed, test } from "./helpers";

test.beforeEach(reseed);

type Org = { id: number; name: string; contact_count: number };
type Contact = { id: number; name: string; organization_id: number | null };
type Deal = { id: number; name: string; organization_id: number | null; contact_id: number | null };
type Activity = { id: number; contact_id: number | null; deal_id: number | null };

test("deleting an organization keeps its contacts and deals with no organization (R18)", async ({ page }) => {
  const org = (await apiGet<Org[]>(page, "/organizations")).find((o) => o.name === "Kestrel Legal")!;
  const impact = await apiGet<{ contacts: number; deals: number }>(page, `/organizations/${org.id}/delete-impact`);
  const contactIds = (await apiGet<Contact[]>(page, "/contacts"))
    .filter((c) => c.organization_id === org.id)
    .map((c) => c.id);
  const dealIds = (await apiGet<Deal[]>(page, "/deals")).filter((d) => d.organization_id === org.id).map((d) => d.id);

  await page.goto("/organizations");
  await page.getByRole("button", { name: "Delete Kestrel Legal" }).click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toContainText(
    `Delete Kestrel Legal? Its ${impact.contacts} contacts and ${impact.deals} deals will be kept, with no organization.`,
  );
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("cell", { name: "Kestrel Legal", exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Delete Kestrel Legal" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByRole("cell", { name: "Kestrel Legal", exact: true })).toBeHidden();

  const contacts = await apiGet<Contact[]>(page, "/contacts");
  const deals = await apiGet<Deal[]>(page, "/deals");
  for (const id of contactIds) expect(contacts.find((c) => c.id === id)?.organization_id).toBeNull();
  for (const id of dealIds) expect(deals.find((d) => d.id === id)?.organization_id).toBeNull();
});

test("deleting a contact deletes its activities and clears it as main contact (R19)", async ({ page }) => {
  const contact = (await apiGet<Contact[]>(page, "/contacts")).find((c) => c.name === "Isabel Torres")!;
  const impact = await apiGet<{ activities: number; deals: number }>(page, `/contacts/${contact.id}/delete-impact`);
  const dealIds = (await apiGet<Deal[]>(page, "/deals")).filter((d) => d.contact_id === contact.id).map((d) => d.id);
  expect(impact.activities).toBeGreaterThan(0);

  await page.goto(`/contacts/${contact.id}`);
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toContainText(
    `Delete Isabel Torres? Their ${impact.activities} activities will be deleted too, and ${impact.deals} deals will be left with no main contact.`,
  );
  await dialog.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page).toHaveURL(/\/contacts$/);
  await expect(page.getByRole("cell", { name: "Isabel Torres", exact: true })).toBeHidden();

  const activities = await apiGet<Activity[]>(page, "/activities");
  expect(activities.filter((a) => a.contact_id === contact.id)).toEqual([]);
  const deals = await apiGet<Deal[]>(page, "/deals");
  for (const id of dealIds) expect(deals.find((d) => d.id === id)?.contact_id).toBeNull();
});

test("deleting a deal deletes its activities, stage changes included (R20)", async ({ page }) => {
  const deal = (await apiGet<Deal[]>(page, "/deals")).find((d) => d.name === "Branch kiosks")!;
  const impact = await apiGet<{ activities: number }>(page, `/deals/${deal.id}/delete-impact`);
  const contactsBefore = (await apiGet<Contact[]>(page, "/contacts")).length;

  await page.goto("/deals");
  await page.getByRole("button", { name: "Delete Branch kiosks" }).click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toContainText(
    `Delete Branch kiosks? Its ${impact.activities} activities, including stage changes, will be deleted too.`,
  );
  await dialog.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByRole("cell", { name: "Branch kiosks", exact: true })).toBeHidden();

  const activities = await apiGet<Activity[]>(page, "/activities");
  expect(activities.filter((a) => a.deal_id === deal.id)).toEqual([]);
  expect((await apiGet<Contact[]>(page, "/contacts")).length).toBe(contactsBefore);
});
