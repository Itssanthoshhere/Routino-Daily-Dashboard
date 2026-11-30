/** Illustrative landing-page estimate: 100 units four days ago, ₹1 per unit. */
export function electricityDemo(reading: string, people: number) {
  const value = Number(reading);
  if (!reading.trim() || !Number.isFinite(value) || value < 100 || !Number.isInteger(people) || people < 1 || people > 4) return null;
  const dailyUnits = (value - 100) / 4;
  const forecastCost = dailyUnits * 30;
  return { dailyUnits, forecastCost, share: forecastCost / people };
}
