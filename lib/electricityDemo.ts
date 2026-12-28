/** Illustrative flat-rate projection; values are rounded only when displayed. */
export function electricityDemo(
  reading: string,
  people: number,
  previous = "100",
  days = "4",
  rate = "1",
) {
  const raw = [reading, previous, days, rate];
  if (raw.some((value) => !value.trim() || !Number.isFinite(Number(value)))) return null;
  const [current, baseline, elapsed, unitRate] = raw.map(Number);
  if (
    baseline < 0 ||
    current < baseline ||
    elapsed <= 0 ||
    unitRate < 0 ||
    !Number.isInteger(people) ||
    people < 1 ||
    people > 4
  )
    return null;
  const dailyUnits = (current - baseline) / elapsed;
  const forecastCost = dailyUnits * 30 * unitRate;
  if (!Number.isFinite(dailyUnits) || !Number.isFinite(forecastCost)) return null;
  return { dailyUnits, forecastCost, share: forecastCost / people };
}
