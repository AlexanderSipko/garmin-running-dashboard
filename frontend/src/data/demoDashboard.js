import { localDateKey } from "../lib/wellnessDates";

function demoDate(offset) {
  const day = new Date();
  day.setDate(day.getDate() + offset);
  return localDateKey(day);
}

export function buildDemoPlan() {
  const schedule = [
    [-5, "easy", 6], [-4, "rest", null], [-3, "easy", 7], [-1, "rest", null],
    [0, "easy", 6.5], [1, "rest", null], [2, "long", 10], [4, "easy", 7],
  ];
  return schedule.map(([offset, kind, distance_km]) => ({
    date: demoDate(offset), kind, distance_km, current_plan: true,
    plan_id: "demo-plan", revision: 0,
  }));
}

export function buildDemoWeather() {
  return {
    location: { name: "Санкт-Петербург" },
    days: Object.fromEntries(Array.from({ length: 14 }, (_, index) => {
      const min = [-3, -5, -2, 0][index % 4];
      return [demoDate(index), { code: [2, 3, 71, 61][index % 4], min, max: min + 4,
        precipitation: [10, 25, 65, 80][index % 4] }];
    })),
  };
}

export function buildDemoMeasurements() {
  return [0, 1, 2, 3, 4, 5].map((index) => ({
    day: demoDate(-14 * index), weight: [72.8, 73.1, 72.9, 73.6, 73.9, 74.1][index],
    waist: [80, 80.5, 80, 81.5, 82, 82.5][index],
    chest: [95, 94.5, 95, 94, 94.5, 94][index], glutes: [97, 97.5, 98, 98, 99, 99][index],
    arm: [31, 30.5, 31, 30.5, 30, 30][index], thigh: [54, 54, 54.5, 55, 54.5, 55][index],
    note: index === 0 ? "Утренний замер перед завтраком." : "",
  }));
}

export function buildPublicDemoDashboard() {
  const currentYear = new Date().getFullYear();
  const offsets = [...Array.from({ length: 16 }, (_, index) => 1 + index * 2)];
  for (let offset = 39; offset <= 730 && Number(demoDate(-offset).slice(0, 4)) >= currentYear - 1; offset += 8) {
    offsets.push(offset);
  }
  // Keep the previous calendar year available even in the first days of January.
  const activities = offsets.filter((offset) => Number(demoDate(-offset).slice(0, 4)) >= currentYear - 1)
    .map((offset, index) => {
    const day = new Date();
    day.setDate(day.getDate() - offset);
    const distance = 4200 + ((index * 1379) % 8200);
    return {
      id: `demo-${index + 1}`,
      name: index % 4 === 0 ? "Лёгкий восстановительный бег" : "Беговая тренировка",
      type: "running",
      start_time: `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}T07:30:00`,
      distance_meters: distance,
      moving_duration_seconds: Math.round(distance / 1000 * (345 + index % 35)),
      avg_hr_bpm: 138 + index % 19,
      ...(index < 8 ? { running_power: { average_watts: 226 + index * 3, max_watts: 282 + index * 4 } } : {}),
    };
  });
  if (!activities.some((activity) => Number(activity.start_time.slice(0, 4)) === currentYear - 1)) {
    activities.push({ id: "demo-previous-year", name: "Лёгкий бег", type: "running",
      start_time: `${currentYear - 1}-12-15T07:30:00`, distance_meters: 6300,
      moving_duration_seconds: 2310, avg_hr_bpm: 141 });
  }
  const sampleRuns = activities.slice(0, 16);
  for (const [index, run] of sampleRuns.entries()) {
    if (index % 4 === 0) activities.push({
      id: `demo-bike-${index}`, name: "Велопрогулка", type: "cycling",
      start_time: run.start_time.replace("07:30", "16:00"),
      distance_meters: 15000 + index * 900, moving_duration_seconds: 3000 + index * 120,
    });
    if (index % 3 === 0) activities.push({
      id: `demo-strength-${index}`, name: "Силовая тренировка", type: "strength_training",
      start_time: run.start_time.replace("07:30", "18:00"), duration_seconds: 2700,
    });
  }
  activities.sort((first, second) => second.start_time.localeCompare(first.start_time));
  const metrics = Object.fromEntries(["sleep", "hrv", "resting_hr", "stress", "weight", "vo2_max"].map((key) => [
    key,
    Array.from({ length: 28 }, (_, index) => {
      const day = new Date();
      day.setDate(day.getDate() - index - 1);
      const base = { sleep: 7.2, hrv: 48, resting_hr: 53, stress: 28, weight: 72.4, vo2_max: 49 }[key];
      const variation = { sleep: 1.1, hrv: 13, resting_hr: 7, stress: 18, weight: 0.8, vo2_max: 1.4 }[key];
      return { date: `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`, value: Number((base + Math.sin(index * 1.7) * variation / 2).toFixed(1)) };
    }),
  ]));
  return { connection: { configured: false, synced_at: null }, activities, planned_sessions: buildDemoPlan(), wellness: { years: [], metrics, synced_at: null, errors: {} } };
}


export function demoWeekHeartRateZones(runCount, seconds) {
  return {
    configured: true,
    runs: runCount,
    recorded_runs: runCount,
    covered_seconds: seconds,
    seconds_by_zone: Object.fromEntries([0.15, 0.56, 0.22, 0.06, 0.01].map(
      (share, index) => [`Z${index + 1}`, seconds * share],
    )),
    outside_seconds: 0,
    approximate: false,
    missing_activity_ids: [],
  };
}
