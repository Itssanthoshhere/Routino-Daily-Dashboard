import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { SEED_TRACKERS_DATA } from "../../lib/trackersSeed";
const expenses = [
  {
    id: "csv-one",
    year: 2026,
    dateStr: "2026-12-02",
    month: 12,
    day: 2,
    item: "Example #tag தமிழ்",
    category: "Demo category",
    amount: 12,
    notes: "=1+1",
  },
  {
    id: "csv-two",
    year: 2026,
    dateStr: "2026-12-03",
    month: 12,
    day: 3,
    item: "Last exported row",
    category: "Demo category",
    amount: 5,
    notes: "Text after hashtag",
  },
];
const data = {
  ...SEED_TRACKERS_DATA,
  expenses,
  journals: { "2026": { ...SEED_TRACKERS_DATA.journals["2026"], expenses, totalSpent: 17 } },
};
test("journal export downloads complete literal CSV and keeps filtered records unchanged", async ({
  page,
}) => {
  let writes = 0;
  await page.route("**/*", (route) => {
    const req = route.request(),
      url = new URL(req.url());
    if (url.origin !== "http://127.0.0.1:3198") return route.abort();
    if (!["GET", "HEAD"].includes(req.method())) {
      writes++;
      return route.abort();
    }
    if (url.pathname === "/api/trackers/sync")
      return route.fulfill({ json: { success: true, source: "demo-sample", data } });
    return route.continue();
  });
  await page.goto("/dashboard?tab=trackers&sub=expenses");
  const search = page.getByRole("textbox", { name: "Search journal transactions", exact: true });
  await expect(search).toBeVisible();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export CSV", exact: true }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("2026-expenses.csv");
  const path = await download.path();
  const csv = await readFile(path!, "utf8");
  expect(csv).toContain("Example #tag தமிழ்");
  expect(csv).toContain("Last exported row");
  expect(csv).toContain('"\'=1+1"');
  await search.fill("#tag");
  const filteredPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export CSV", exact: true }).click();
  const filtered = await filteredPromise;
  const filteredCsv = await readFile((await filtered.path())!, "utf8");
  expect(filteredCsv).toContain("Example #tag தமிழ்");
  expect(filteredCsv).not.toContain("Last exported row");
  await search.clear();
  await expect(
    page.getByText("Last exported row", { exact: true }).filter({ visible: true }),
  ).toBeVisible();
  expect(writes).toBe(0);
});
