// Input is ordered by distance by normalizeTrackPoints.
export function paceCandles(points) {
  const end = points.at(-1)?.distance_meters;
  if (!end) return [];
  const step = [50, 100, 200, 250, 500, 1000, 2000, 5000].find(m => end <= 40 * m)
    ?? Math.ceil(end / 40000) * 1000;
  const rows = Array.from({ length: Math.ceil(end / step) }, (_, i) => ({
    start: i * step, end: Math.min(end, (i + 1) * step), count: 0, pulseSum: 0, pulseCount: 0,
  }));
  for (const { distance_meters: meters, pace_seconds_per_km: pace, heart_rate_bpm: pulse } of points) {
    const row = rows[Math.min(Math.floor(meters / step), rows.length - 1)];
    if (pulse > 0) {
      row.pulseSum += pulse;
      row.pulseCount++;
    }
    if (!(pace > 0)) continue;
    const value = Math.round(pace);
    row.open ??= value;
    row.close = value;
    row.fast = Math.min(row.fast ?? value, value);
    row.slow = Math.max(row.slow ?? value, value);
    row.count++;
  }
  for (const row of rows) {
    row.pulse = row.pulseCount ? Math.round(row.pulseSum / row.pulseCount) : null;
    row.range = row.count >= 2 ? [row.fast, row.slow] : null;
  }
  return rows.some(row => row.range) ? rows : [];
}

// Focus on candle bodies so a brief stop doesn't flatten the whole chart.
export function paceDomain(rows, full) {
  const valid = rows.filter(row => row.range);
  const bodies = valid.flatMap(row => [row.open, row.close]).sort((a, b) => a - b);
  const trim = full ? 0 : Math.floor(bodies.length * 0.05);
  const fast = full ? Math.min(...valid.map(row => row.fast)) : bodies[trim];
  const slow = full ? Math.max(...valid.map(row => row.slow)) : bodies[bodies.length - 1 - trim];
  const pad = full ? 5 : Math.max(15, (slow - fast) * 0.2);
  return [Math.max(1, Math.floor((fast - pad) / 5) * 5), Math.ceil((slow + pad) / 5) * 5];
}
