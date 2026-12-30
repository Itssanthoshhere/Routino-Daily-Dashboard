import { expect, test, type Page } from "@playwright/test";
import { SEED_TRACKERS_DATA } from "../../lib/trackersSeed";
import { mergeCollection } from "../../lib/collectionChanges";

test.use({ timezoneId: "Asia/Kolkata" });
const accountA = "share-a@example.test",
  accountB = "share-b@example.test";
const first = {
  url: "https://example.test/first",
  title: "First shared draft",
  notes: "First incoming notes",
};
const second = {
  url: "https://example.test/second",
  title: "Second shared draft",
  notes: "Second incoming notes",
};
function shareUrl(draft = first) {
  return "/dashboard?tab=saved#" + new URLSearchParams({ share: "1", ...draft });
}
function barrier() {
  let release!: () => void;
  const promise = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { promise, release };
}
async function setup(
  page: Page,
  {
    holdCore = false,
    holdDashboard = false,
    dashboardAccount = accountA,
  }: { holdCore?: boolean; holdDashboard?: boolean; dashboardAccount?: string } = {},
) {
  await page.clock.setFixedTime(new Date("2026-12-10T12:00:00+05:30"));
  const core = barrier(),
    dashboard = barrier(),
    coreSeen = barrier();
  if (!holdCore) core.release();
  if (!holdDashboard) dashboard.release();
  let coreAccount = accountA,
    reads = 0;
  let coreWait = core.promise;
  const remote: any = {
    tasks: [],
    notes: [],
    habits: [],
    customEvents: [],
    quickLinks: [
      {
        id: "original",
        url: "https://example.test/original",
        title: "Original saved record",
        subtitle: "Keep unchanged",
        readLater: true,
        readingStatus: "unread",
        available: true,
      },
    ],
    workspacePreferences: [],
    taskTemplates: [],
    focusRecords: [],
    coreRevision: 1,
  };
  const saves: any[] = [];
  // Observe actual subtree removals without changing application scheduling.
  await page.addInitScript(() => {
    (window as any).shareMainRemovals = 0;
    new MutationObserver((records) => {
      for (const record of records)
        for (const node of Array.from(record.removedNodes))
          if (node instanceof Element && (node.matches("main") || node.querySelector("main")))
            (window as any).shareMainRemovals++;
    }).observe(document, { subtree: true, childList: true });
  });
  await page.route("**/*", async (route) => {
    const req = route.request(),
      url = new URL(req.url());
    if (url.origin !== "http://127.0.0.1:3198") return route.abort();
    if (url.pathname === "/api/user-data") {
      if (req.method() === "POST") {
        const body = req.postDataJSON();
        saves.push(body);
        expect(body.expectedAccount).toBe(dashboardAccount);
        expect(body.expectedAccount).toBe(coreAccount);
        if (body.quickLinks)
          remote.quickLinks = body.collectionChanges?.quickLinks
            ? mergeCollection(remote.quickLinks, body.quickLinks, body.collectionChanges.quickLinks)
            : body.quickLinks;
        return route.fulfill({
          json: {
            success: true,
            revision: ++remote.coreRevision,
            savedAt: new Date().toISOString(),
          },
        });
      }
      reads++;
      coreSeen.release();
      await coreWait;
      return route.fulfill({
        json: {
          authenticated: true,
          email: coreAccount,
          exists: true,
          dbStatus: { configured: true },
          data: remote,
        },
      });
    }
    if (url.pathname === "/api/dashboard") {
      await dashboard.promise;
      return route.fulfill({
        json: {
          connected: true,
          user: { email: dashboardAccount, name: "Synthetic share account" },
          events: [],
          unread: [],
        },
      });
    }
    if (url.pathname === "/api/tracker-workspace")
      return route.fulfill({
        json: {
          email: dashboardAccount,
          revision: 1,
          data: {
            subscriptions: [],
            airtel: { records: [], plan: null, deletedIds: [] },
            subscriptionJournalImported: true,
          },
        },
      });
    if (url.pathname === "/api/trackers/sync")
      return route.fulfill({
        json: {
          success: true,
          data: { ...SEED_TRACKERS_DATA, isLive: true, syncAccount: dashboardAccount },
        },
      });
    if (url.pathname === "/api/outlook/data") return route.fulfill({ json: { connected: false } });
    if (url.pathname.startsWith("/api/"))
      return route.fulfill({ status: 503, json: { error: "Synthetic unused service" } });
    return route.continue();
  });
  return {
    remote,
    saves,
    core,
    dashboard,
    coreSeen,
    getReads: () => reads,
    setCoreAccount: (value: string) => {
      coreAccount = value;
    },
    pauseCore: () => {
      const next = barrier();
      coreWait = next.promise;
      return next;
    },
  };
}
function dialog(page: Page) {
  return page.getByRole("dialog", { name: "Save for later", exact: true });
}
async function draftIs(page: Page, draft = first) {
  await expect(dialog(page)).toBeVisible();
  await expect(dialog(page).getByLabel("Link", { exact: true })).toHaveValue(draft.url);
  await expect(dialog(page).getByLabel("Title (optional)", { exact: true })).toHaveValue(
    draft.title,
  );
  await expect(dialog(page).getByPlaceholder("A reminder for later…", { exact: true })).toHaveValue(
    draft.notes,
  );
}
async function receive(page: Page, draft = second) {
  await page.evaluate((url) => {
    history.pushState(history.state, "", url);
    window.dispatchEvent(new PopStateEvent("popstate", { state: history.state }));
  }, shareUrl(draft));
}

test("share waits for account initialization, cancel never saves and confirmation saves once", async ({
  page,
}) => {
  const state = await setup(page, { holdCore: true });
  const before = JSON.stringify(state.remote.quickLinks);
  await page.goto(shareUrl());
  await state.coreSeen.promise;
  await expect(
    page.getByRole("heading", { name: "Saved for Later", exact: true }).first(),
  ).toBeVisible();
  await expect(dialog(page)).toHaveCount(0);
  expect(state.saves).toHaveLength(0);
  state.core.release();
  await draftIs(page);
  await expect.poll(() => new URL(page.url()).hash).toBe("");
  await dialog(page).getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(dialog(page)).toHaveCount(0);
  expect(state.saves).toHaveLength(0);
  expect(JSON.stringify(state.remote.quickLinks)).toBe(before);
  await receive(page, first);
  await draftIs(page);
  await dialog(page).getByRole("button", { name: "Save for later", exact: true }).click();
  await expect.poll(() => state.saves.length).toBe(1);
  expect(state.remote.quickLinks.filter((link: any) => link.url === first.url)).toHaveLength(1);
  await page.reload();
  await expect(page.getByRole("link", { name: first.title, exact: true })).toBeVisible();
  expect(state.saves).toHaveLength(1);
});

test("account-driven presentation remount retains the pending share", async ({ page }) => {
  const state = await setup(page, { holdDashboard: true });
  await page.goto(shareUrl());
  // The dashboard identifies the signed-in account. Until it responds there
  // is no safe account to initialize the workspace against.
  state.dashboard.release();
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("routino_verified_workspace_account")))
    .toBe(accountA);
  await draftIs(page);
  await expect
    .poll(() => page.evaluate(() => (window as any).shareMainRemovals))
    .toBeGreaterThan(0);
  expect(state.saves).toHaveLength(0);
});

test("successive shares initialize the new draft without saving the previous draft", async ({
  page,
}) => {
  const state = await setup(page);
  await page.goto(shareUrl());
  await draftIs(page);
  await receive(page, second);
  await draftIs(page, second);
  expect(state.saves).toHaveLength(0);
  await dialog(page).getByRole("button", { name: "Save for later", exact: true }).click();
  await expect.poll(() => state.saves.length).toBe(1);
  expect(state.remote.quickLinks.some((link: any) => link.url === first.url)).toBe(false);
  expect(state.remote.quickLinks.filter((link: any) => link.url === second.url)).toHaveLength(1);
});

test("earlier dialog close cannot discard a newer share pending initialization", async ({
  page,
}) => {
  const state = await setup(page);
  await page.goto(shareUrl());
  await draftIs(page);
  // Deliver the new navigation and the old native close in one event turn.
  // This explicitly exercises a late close before React commits the replacement.
  await dialog(page).evaluate((element, url) => {
    history.pushState(history.state, "", url);
    window.dispatchEvent(new PopStateEvent("popstate", { state: history.state }));
    (element as HTMLDialogElement).close();
    element.dispatchEvent(new Event("close"));
  }, shareUrl(second));
  await draftIs(page, second);
  expect(state.saves).toHaveLength(0);
  await dialog(page).getByRole("button", { name: "Cancel", exact: true }).click();
  expect(state.saves).toHaveLength(0);
});

test("reload while account loading retains the incoming share", async ({ page }) => {
  const state = await setup(page, { holdCore: true });
  await page.goto(shareUrl());
  await state.coreSeen.promise;
  await expect(
    page.getByRole("heading", { name: "Saved for Later", exact: true }).first(),
  ).toBeVisible();
  await page.reload();
  await expect.poll(() => state.getReads()).toBeGreaterThan(1);
  state.core.release();
  await draftIs(page);
  expect(state.saves).toHaveLength(0);
});

test("same-document navigation during account loading retains the share", async ({ page }) => {
  const state = await setup(page, { holdCore: true });
  await page.goto(shareUrl());
  await state.coreSeen.promise;
  await expect(
    page.getByRole("heading", { name: "Saved for Later", exact: true }).first(),
  ).toBeVisible();
  await page.evaluate(() => {
    history.pushState(history.state, "", "/dashboard?tab=tasks" + location.hash);
    window.dispatchEvent(new PopStateEvent("popstate", { state: history.state }));
  });
  state.core.release();
  await draftIs(page);
  expect(new URL(page.url()).searchParams.get("tab")).toBe("tasks");
  expect(state.saves).toHaveLength(0);
});

test("mismatched account cannot receive or save a pending share", async ({ page }) => {
  const state = await setup(page, { dashboardAccount: accountB });
  await page.goto(shareUrl());
  await expect(
    page.getByRole("heading", { name: "Saved for Later", exact: true }).first(),
  ).toBeVisible();
  // The core response for account A must not be accepted under dashboard
  // account B, and the incoming share must stay pending until identities agree.
  expect(
    await page.evaluate(() => localStorage.getItem("routino_verified_workspace_account")),
  ).toBeNull();
  await expect(dialog(page)).toHaveCount(0);
  expect(state.saves).toHaveLength(0);
  state.setCoreAccount(accountB);
  await page.evaluate(() => window.dispatchEvent(new Event("routino:workspace-restored")));
  await draftIs(page);
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("routino_verified_workspace_account")))
    .toBe(accountB);
  await dialog(page).getByRole("button", { name: "Save for later", exact: true }).click();
  await expect.poll(() => state.saves.length).toBe(1);
  expect(state.saves[0].expectedAccount).toBe(accountB);
});

test("a removed earlier dialog cannot close an initialized newer share", async ({ page }) => {
  const state = await setup(page);
  await page.goto(shareUrl());
  await draftIs(page);
  const earlier = await dialog(page).elementHandle();
  expect(earlier).not.toBeNull();
  await receive(page, second);
  await draftIs(page, second);
  await earlier!.evaluate((element) => element.dispatchEvent(new Event("close")));
  await draftIs(page, second);
  expect(state.saves).toHaveLength(0);
  await dialog(page).getByRole("button", { name: "Cancel", exact: true }).click();
  expect(state.saves).toHaveLength(0);
});

test("background account checks preserve edits in an initialized shared draft", async ({
  page,
}) => {
  const state = await setup(page);
  await page.goto(shareUrl());
  await draftIs(page);
  await expect.poll(() => new URL(page.url()).hash).toBe("");
  await dialog(page).getByLabel("Title (optional)", { exact: true }).fill("My unsaved title");
  await dialog(page)
    .getByPlaceholder("A reminder for later…", { exact: true })
    .fill("My unsaved notes");
  const held = state.pauseCore();
  const request = page.waitForRequest(
    (req) => new URL(req.url()).pathname === "/api/user-data" && req.method() === "GET",
  );
  await page.evaluate(() => window.dispatchEvent(new Event("routino:workspace-restored")));
  await request;
  await expect(page.locator(".workspace-resume-status summary")).toHaveAttribute(
    "aria-label",
    "Sync details: Checking updates…",
  );
  await expect(dialog(page)).toBeVisible();
  held.release();
  await expect(page.locator(".workspace-resume-status summary")).not.toHaveAttribute(
    "aria-label",
    "Sync details: Checking updates…",
  );
  await expect(dialog(page).getByLabel("Title (optional)", { exact: true })).toHaveValue(
    "My unsaved title",
  );
  await expect(dialog(page).getByPlaceholder("A reminder for later…", { exact: true })).toHaveValue(
    "My unsaved notes",
  );
  expect(state.saves).toHaveLength(0);
  await dialog(page).getByRole("button", { name: "Cancel", exact: true }).click();
  expect(state.saves).toHaveLength(0);
});

test("a stale core response cannot change the verified account of an initialized share", async ({
  page,
}) => {
  const state = await setup(page);
  await page.goto(shareUrl());
  await draftIs(page);
  await expect.poll(() => new URL(page.url()).hash).toBe("");
  const reads = state.getReads();
  state.setCoreAccount(accountB);
  await page.evaluate(() => window.dispatchEvent(new Event("routino:workspace-restored")));
  await expect.poll(state.getReads).toBeGreaterThan(reads);
  expect(
    await page.evaluate(() => localStorage.getItem("routino_verified_workspace_account")),
  ).toBe(accountA);
  await draftIs(page);
  expect(state.saves).toHaveLength(0);
});
