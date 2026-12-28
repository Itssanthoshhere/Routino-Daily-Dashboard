import { auth } from "@/lib/auth";
import { financeConfig, loadFinance } from "@/lib/financeSource";
const json = (body: unknown, status = 200) =>
  Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store", Vary: "Cookie" },
  });
/** GET only. This adapter never edits the sheet or requests extra OAuth permissions. */
export async function GET(request: Request) {
  const account = (await auth())?.user?.email?.trim().toLowerCase();
  if (!account) return json({ error: "Sign in to view Finance." }, 401);
  const { sheetId, owner } = financeConfig();
  if (!owner || account !== owner)
    return json({ error: "Finance access is not configured for this account." }, 403);
  if (!/^[a-zA-Z0-9_-]{20,100}$/.test(sheetId))
    return json({ error: "The Finance spreadsheet is not configured." }, 503);
  try {
    return json({
      data: await loadFinance(
        account,
        sheetId,
        new URL(request.url).searchParams.get("force") === "true",
      ),
    });
  } catch {
    return json(
      {
        error: "Could not refresh the finance spreadsheet. Previously loaded values are unchanged.",
      },
      503,
    );
  }
}
