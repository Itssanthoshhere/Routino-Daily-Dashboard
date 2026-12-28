import type { TrackerInvestmentJournal } from "@/types/trackers";
type Cell = { v?: unknown; f?: string | null } | null;
const text = (cell: Cell | undefined) => String(cell?.f ?? cell?.v ?? "").trim();
const number = (cell: Cell | undefined): number | undefined => {
  const value = cell?.v ?? cell?.f;
  if (value === null || value === undefined || value === "") return undefined;
  const n = typeof value === "number" ? value : Number(String(value).replace(/[₹,\s]/g, ""));
  return Number.isFinite(n) && n >= 0 ? n : undefined;
};
const embedded = (value: string) => {
  const matches = Array.from(value.matchAll(/₹\s*([\d,]+(?:\.\d+)?)/g));
  return matches.length ? Number(matches[matches.length - 1][1].replace(/,/g, "")) : 0;
};
/** Parse actual education ledger rows; never fill live gaps with sample records. */
export function parseInvestmentJournal(
  rows: { c: Cell[] }[] | undefined,
): TrackerInvestmentJournal {
  const result: TrackerInvestmentJournal = {
    grandTotal: 0,
    grandTotalFormatted: "₹0",
    universityTotal: 0,
    schoolTotal: 0,
    scholarshipEarned: 0,
    depositFee: 0,
    alumniFee: 0,
    levels: [],
    universityYears: [],
    contributors: [],
    calculations: [],
    schoolYears: [],
    issues: [],
    sourceStatus: rows ? "loaded" : "unavailable",
  };
  if (!rows) {
    result.issues!.push("Investment Journal could not be loaded. Refresh to retry.");
    return result;
  }
  let calculation: { title: string; lines: string[] } | undefined;
  let summary = false,
    contributors = false;
  let lastYearEnd = "";
  let schoolPhase = "Pre-School";
  for (const { c } of rows) {
    const label = text(c[0]),
      grade = text(c[1]),
      amount = number(c[1]);
    if (
      /^(For (?:Pre-School|Primary School|Secondary School|Higher Secondary School)|University Breakdown|Total for 4 Years \(Including|Other Charges|Grand Total \(Including)/i.test(
        label,
      )
    ) {
      calculation = { title: label.replace(/:$/, ""), lines: [] };
      result.calculations!.push(calculation);
    } else if (/^(Updated University Fee Breakdown|Updated Overall Summary)/i.test(label)) {
      calculation = undefined;
    } else if (
      calculation &&
      label &&
      /(₹|Number of Terms)/.test(label) &&
      !/^Here.s the tabular/i.test(label) &&
      !/^\d{4}-\d{4}$/.test(label)
    )
      calculation.lines.push(label);
    if (/^For Primary School/i.test(label)) schoolPhase = "Primary";
    if (/^For Secondary School/i.test(label)) schoolPhase = "Secondary";
    if (/^For Higher Secondary School/i.test(label)) schoolPhase = "Higher Secondary";
    if (/^\d{4}-\d{4}$/.test(label) && grade && !/^\d+(?:st|nd|rd|th) year$/i.test(grade)) {
      const annual = number(c[schoolPhase === "Pre-School" ? 2 : 3]);
      const cumulative = number(c[schoolPhase === "Pre-School" ? 3 : 4]);
      if (annual !== undefined && cumulative !== undefined)
        result.schoolYears!.push({
          year: label,
          grade,
          level: schoolPhase,
          annualExpense: annual,
          cumulativeExpense: cumulative,
        });
    }
    if (/^Updated Overall Summary/i.test(label)) {
      summary = true;
      continue;
    }
    if (/^One-Time Deposit:/i.test(label)) result.depositFee = embedded(label);
    if (/^Alumni Contribution:/i.test(label)) result.alumniFee = embedded(label);
    if (/^\d{4}-\d{4}$/.test(label) && /^\d+(?:st|nd|rd|th) year$/i.test(grade)) {
      const values = [2, 4, 5, 6, 7, 8].map((i) => number(c[i]));
      if (values.some((v) => v === undefined)) {
        result.issues!.push(`Incomplete university fee row: ${label}.`);
        continue;
      }
      const [tuitionFee, netTuition, hostelFee, examCharges, totalAnnualFee, cumulativeExpense] =
        values as number[];
      const explicit = number(c[3]);
      const scholarship = explicit ?? Math.max(0, tuitionFee - netTuition);
      result.universityYears.push({
        year: label,
        grade,
        tuitionFee,
        scholarship,
        netTuition,
        hostelFee,
        examCharges,
        totalAnnualFee,
        cumulativeExpense,
      });
      if (explicit === undefined && scholarship > 0)
        result.issues!.push(
          `Scholarship for ${label} is derived from base tuition minus net tuition because its scholarship cell is blank.`,
        );
      result.scholarshipEarned += scholarship;
      lastYearEnd = label.slice(5);
      if (Math.abs(netTuition + hostelFee + examCharges - totalAnnualFee) > 0.01)
        result.issues!.push(`Annual fee components do not match the total for ${label}.`);
    }
    if (!summary) continue;
    if (/^Grand Total \(School \+ University/i.test(label) && amount !== undefined) {
      result.grandTotal = amount;
      contributors = true;
      continue;
    }
    if (
      !contributors &&
      amount !== undefined &&
      /^(Pre-School|Primary \(|Secondary \(|Higher Secondary|University \()/i.test(label)
    ) {
      result.levels.push({
        level: label,
        totalExpense: amount,
        years:
          /University/.test(label) && result.universityYears.length
            ? `${result.universityYears[0].year.slice(0, 4)}–${lastYearEnd}`
            : (() => {
                const matching = result.schoolYears!.filter((row) => label.startsWith(row.level));
                return matching.length
                  ? `${matching[0].year.slice(0, 4)}–${matching[matching.length - 1].year.slice(5)}`
                  : "Recorded school summary";
              })(),
      });
      if (/^University/i.test(label)) result.universityTotal = amount;
      else result.schoolTotal += amount;
    }
  }
  result.calculations = result.calculations!.filter((section) => section.lines.length);
  result.grandTotalFormatted = `₹${result.grandTotal.toLocaleString("en-IN")}`;
  if (!result.levels.length)
    result.issues!.push("No education summary rows were found in the loaded journal.");
  if (result.universityYears.length) {
    result.detailedUniversityTotal =
      result.universityYears.reduce((sum, row) => sum + row.totalAnnualFee, 0) +
      result.depositFee +
      result.alumniFee;
    if (Math.abs(result.detailedUniversityTotal - result.universityTotal) > 0.01)
      result.issues!.push(
        `University detail total ₹${result.detailedUniversityTotal.toLocaleString("en-IN")} differs from the sheet summary ₹${result.universityTotal.toLocaleString("en-IN")}. Summary totals are shown as recorded.`,
      );
  }
  if (
    result.levels.length &&
    Math.abs(result.schoolTotal + result.universityTotal - result.grandTotal) > 0.01
  )
    result.issues!.push(
      "The school and university summary amounts do not match the recorded grand total.",
    );
  return result;
}
