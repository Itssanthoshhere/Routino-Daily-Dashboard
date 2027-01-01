const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const m = { exports: {} };
new Function(
  "require",
  "module",
  "exports",
  ts.transpileModule(fs.readFileSync("lib/cinemaTracker.ts", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText,
)(require, m, m.exports);
const {
  isCinemaEvent,
  isCinemaExpense,
  cinemaExpenseDate,
  cinemaEventDate,
  cinemaEventTitle,
  cinemaReviewMatches,
  matchingCinemaVisit,
  matchingCinemaExpense,
  cinemaTitleKey,
} = m.exports;
assert.equal(isCinemaEvent({ summary: "Cinema - Dune" }), true);
assert.equal(isCinemaEvent({ summary: "Theatre: Interstellar" }), true);
assert.equal(isCinemaEvent({ summary: "Movie night - Netflix" }), false);
assert.equal(isCinemaEvent({ summary: "Dune" }), false);
assert.equal(isCinemaEvent({ summary: "Cinema", status: "cancelled" }), false);
assert.equal(isCinemaExpense({ item: "Netflix movie", category: "OTT" }), false);
assert.equal(isCinemaExpense({ item: "Cinema tickets", category: "Entertainment" }), true);
assert.equal(cinemaEventTitle({ summary: "Cinema - Dune" }), "Dune");
assert.equal(cinemaEventTitle({ summary: "Theatre" }), "");
assert.equal(cinemaExpenseDate({ dateStr: "29-Feb-2024" }), "2024-02-29");
assert.equal(cinemaExpenseDate({ dateStr: "29-Feb-2025" }), null);
assert.equal(cinemaExpenseDate({ dateStr: "2026" }), null);
assert.equal(cinemaEventDate({ start: { date: "2026-12-25" } }), "2026-12-25");
const review = { dateStr: "2026-12-25", item: "Cinema", amount: 500 };
assert.equal(cinemaReviewMatches(review, { ...review }), true);
assert.equal(cinemaReviewMatches(review, { ...review, amount: 600 }), false);
const order = {
  title: "Example (3D)",
  showDate: "2026-01-02",
  bookingDate: "2026-01-01",
  paid: 123.4,
};
const visit = { title: "Example", date: order.showDate };
assert.equal(matchingCinemaVisit(order, [visit]), visit);
assert.equal(matchingCinemaVisit(order, [visit, visit]), null);
assert.notEqual(cinemaTitleKey("தமிழ்"), "");
const expense = { key: "a", expense: { item: "Cinema", dateStr: order.bookingDate, amount: 123 } };
assert.equal(matchingCinemaExpense(order, [expense]), expense);
assert.equal(matchingCinemaExpense(order, [expense, { ...expense, key: "b" }]), null);
assert.equal(
  matchingCinemaExpense(order, [{ ...expense, expense: { ...expense.expense, amount: 100 } }]),
  null,
);
console.log("Passed cinema-only matching, calendar dates and changed-expense review checks.");
