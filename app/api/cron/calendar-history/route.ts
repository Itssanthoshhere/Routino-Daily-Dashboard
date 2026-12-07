import { timingSafeEqual } from "node:crypto";
import {
  calendarHistoryStore,
  historyAccounts,
} from "@/lib/calendarHistoryStore";
import { historyGoogleFetch } from "@/lib/calendarHistoryCredentials";
import { syncHistoryPage } from "@/lib/calendarHistory";
export const maxDuration = 60;
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret)
    return Response.json(
      { error: "Calendar schedule is not configured." },
      { status: 503 },
    );
  const got = Buffer.from(request.headers.get("authorization") || ""),
    expected = Buffer.from(`Bearer ${secret}`);
  if (got.length !== expected.length || !timingSafeEqual(got, expected))
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  const deadline = Date.now() + 40000;
  let pages = 0,
    failed = 0;
  try {
    for (const row of await historyAccounts()) {
      if (Date.now() >= deadline) break;
      try {
        const store = calendarHistoryStore(row.email);
        for (let i = 0; i < 3 && Date.now() < deadline; i++) {
          const step = await syncHistoryPage(store, (url) =>
            historyGoogleFetch(row.email, row.credential, url),
          );
          if (!step.worked) break;
          pages++;
        }
      } catch {
        failed++;
      }
    }
    return Response.json({ pages, failed }, { status: failed ? 503 : 200 });
  } catch {
    return Response.json(
      { error: "Calendar history schedule is unavailable." },
      { status: 503 },
    );
  }
}
