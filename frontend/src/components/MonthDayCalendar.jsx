import { planDistance } from "../lib/planDistance";
import { demoWeekHeartRateZones } from "../data/demoDashboard";
import WeekRunningZones from "./WeekHeartRateZones";
import DayWeather, { weatherLabel } from "./DayWeather";
import { Fragment, useState } from "react";
import { Bike, CalendarDays, Dumbbell, Flag, Gauge, HeartPulse } from "lucide-react";
import { averageRunningPace, averageRunningPower, dayKey, demoWeeklyVolumeReference, weeklyVolumeComparison } from "../lib/calendarAnalytics";
import { fmtPace } from "../lib/format";
import { localDateKey } from "../lib/wellnessDates";

const percent = new Intl.NumberFormat("ru-RU", { style: "percent", signDisplay: "exceptZero", maximumFractionDigits: 1 });
const distance = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 1 });

const weekdays = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

function buildWeeks(year, month) {
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  return Array.from({ length: Math.ceil((offset + daysInMonth) / 7) }, (_, week) => ({
    days: weekdays.map((_, day) => new Date(year, month, 1 - offset + week * 7 + day)),
  }));
}

function ComparisonItem({ label, km, change, markedDeload, title, className = "" }) {
  return (
    <div className={`flex min-w-0 flex-col gap-x-1.5 gap-y-0.5 @min-[535px]:flex-row @min-[535px]:items-baseline ${className}`} title={title}>
      <dt className="shrink-0 whitespace-nowrap text-[#adbbc0]">{label}</dt>
      <dd className="flex flex-wrap items-baseline gap-x-1 gap-y-0.5">
        {change != null && <b className="whitespace-nowrap text-[#f3bc7f]">{percent.format(change)}</b>}
        <span className={`whitespace-nowrap ${change == null ? "font-semibold text-[#e5ebee]" : "text-[#adbbc0]"}`}>
          {change == null ? `${distance.format(km)} км` : `(${distance.format(km)} км)`}
        </span>
        {markedDeload && <span className="text-[#9fcfc2]">разгрузка</span>}
      </dd>
    </div>
  );
}

function weeklyRunMetrics(days) {
  const totals = days.reduce((sum, day) => ({
    timedKm: sum.timedKm + day.timedKm,
    timedSeconds: sum.timedSeconds + day.timedSeconds,
    hrWeight: sum.hrWeight + day.hrWeight,
    hrSeconds: sum.hrSeconds + day.hrSeconds,
  }), { timedKm: 0, timedSeconds: 0, hrWeight: 0, hrSeconds: 0 });
  return {
    pace: averageRunningPace(totals),
    heartRate: totals.hrWeight ? Math.round(totals.hrSeconds / totals.hrWeight) : null,
  };
}

function WeekMetricTrend({ value, previous, lower, higher, metric }) {
  if (value == null || previous == null) return null;
  const delta = Math.round(value) - Math.round(previous);
  const label = `${metric} ${delta > 0 ? higher : delta < 0 ? lower : "без изменений"} к прошлой неделе`;
  return (
    <span role="img" aria-label={label} title={label}
      className={`text-[10px] leading-none ${delta > 0 ? "text-[#f3bc7f]" : delta < 0 ? "text-[#9fcfc2]" : "text-slate-400"}`}>
      {delta > 0 ? "↑" : delta < 0 ? "↓" : "–"}
    </span>
  );
}

function WeekVolumeComparison({ comparison, previousDeload }) {
  const { previousKm, previousChange, typicalKm, typicalChange, weeks } = comparison;
  if (previousKm == null) return null;

  return (
    <dl className="flex min-w-0 flex-wrap justify-end gap-x-4 gap-y-1 border-t border-white/10 pt-2 text-right text-[11px] leading-tight @min-[900px]:items-center @min-[900px]:border-t-0 @min-[900px]:pt-0 [&_dd]:justify-end">
      <ComparisonItem
        label={previousChange == null ? "Прошлая неделя" : "К прошлой"}
        km={previousKm} change={previousChange} markedDeload={previousDeload}
        title="Изменение объёма к предыдущей неделе"
      />
      {typicalKm != null && (
        <ComparisonItem
          label={typicalChange == null ? "Типичная неделя" : "К типичной"}
          km={typicalKm} change={typicalChange}
          title={`Медиана километража. Завершённых недель в расчёте: ${weeks}`}
        />
      )}
    </dl>
  );
}

export default function MonthDayCalendar({
  expandedYear, calendarMonth, monthNames, daySummaries, selectedTypes, selection, onSelectDay,
  deloadWeeks = {}, plannedSessions = [], onMarkDeload, syncBusy, forecast, weeklyVolume, publicDemo, selectedDayDetails, onActivityUpdated, zonesRevision,
}) {
  const [pendingWeek, setPendingWeek] = useState(null);
  const [labelError, setLabelError] = useState(null);
  const calendarWeeks = buildWeeks(expandedYear, calendarMonth);
  const today = new Date();
  const todayKey = localDateKey(today);
  const showRunning = selectedTypes.includes("running");
  const showCycling = selectedTypes.includes("cycling");
  const showStrength = selectedTypes.includes("strength");
  const planByDate = new Map(plannedSessions.map((session) => [session.date, session]));
  let historyStart = null;
  if (publicDemo) {
    for (const key of daySummaries.keys()) {
      const [year, month, day] = key.split("-").map(Number);
      const date = new Date(year, month, day);
      if (!historyStart || date < historyStart) historyStart = date;
    }
  }

  async function toggleDeload(weekKey, enabled) {
    setPendingWeek(weekKey);
    setLabelError(null);
    try {
      await onMarkDeload(weekKey, enabled);
    } catch (error) {
      setLabelError({ weekKey, message: error.message });
    } finally {
      setPendingWeek(null);
    }
  }

  return (
    <div className="period-month-days mt-3 mx-0 mb-1">
      <div className="period-month-days-heading mb-2 text-[#e0e8eb] text-[16px] font-extrabold capitalize">
        {monthNames[calendarMonth]} {expandedYear}
      </div>
      <div className="period-day-list grid grid-cols-[repeat(7,_minmax(0,_1fr))] gap-1 m-0">
        {weekdays.map((label, index) => (
          <span key={label} className={`text-center text-[11px] font-bold ${index >= 5 ? "rounded-md bg-[#473029] py-0.5 text-[#ffd1a5]" : "text-[color:var(--soft)]"}`}>{label}</span>
        ))}
        {calendarWeeks.map((week) => {
          const weekRuns = week.days.map((day) => daySummaries.get(dayKey(day))).filter(Boolean);
          const weekKm = weekRuns.reduce((sum, item) => sum + item.runKm, 0);
          const { pace: weekPace, heartRate: weekHr } = weeklyRunMetrics(weekRuns);
          const weekStart = week.days[0];
          const nextMonday = new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + 7);
          const weekKey = localDateKey(weekStart);
          const markedDeload = Boolean(deloadWeeks[weekKey]);
          const currentWeek = weekStart <= today && today < nextMonday;
          const reference = publicDemo && showRunning && weekStart <= today
            ? demoWeeklyVolumeReference(daySummaries, weekStart, historyStart)
            : weeklyVolume?.[weekKey];
          const comparison = showRunning ? weeklyVolumeComparison(reference, weekKm) : null;
          const previousMonday = new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() - 7);
          const previousDeload = Boolean(deloadWeeks[localDateKey(previousMonday)]);
          const comparableDays = week.days.filter((day) => !currentWeek || localDateKey(day) <= todayKey);
          const averagePower = averageRunningPower(comparableDays.map((day) => daySummaries.get(dayKey(day))));
          const previousDays = comparableDays.map((day) => {
            const previousDay = new Date(day.getFullYear(), day.getMonth(), day.getDate() - 7);
            return daySummaries.get(dayKey(previousDay));
          }).filter(Boolean);
          const previousPower = averageRunningPower(previousDays);
          const previousMetrics = weeklyRunMetrics(previousDays);
          let plannedKm = 0;
          let plannedMinKm = 0;
          for (const date of week.days) {
            const plan = planByDate.get(localDateKey(date));
            if (!plan?.distance_km || plan.kind === "strength") continue;
            plannedKm += plan.distance_km;
            plannedMinKm += plan.distance_min_km ?? plan.distance_km;
          }
          const deloadLabel = pendingWeek === weekKey
            ? "Сохраняю…" : markedDeload ? "Разгрузочная" : "Отметить разгрузку";
          const deloadAction = markedDeload ? "Снять отметку разгрузки" : "Отметить разгрузку";

          return <Fragment key={weekKey}>
            <div id={`calendar-week-${weekKey}`} className="relative @container col-span-7 mt-2.5 scroll-mt-[calc(var(--app-safe-top,0px)+0.75rem)] min-w-0 rounded-md border border-white/10 bg-[#ffffff06] px-2.5 py-1.5 tabular-nums before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:h-0.5 before:rounded-t-md before:bg-gradient-to-l before:from-[#ce9258]/60 before:to-transparent sm:mt-3">
              {showRunning && weekRuns.some((summary) => summary.runCount > 0) && (
                <WeekRunningZones key={zonesRevision} weekStart={weekKey} averagePower={averagePower} previousPower={previousPower}
                  currentWeek={currentWeek} onActivityUpdated={onActivityUpdated} demoData={publicDemo ? demoWeekHeartRateZones(
                  weekRuns.reduce((sum, item) => sum + item.runCount, 0),
                  weekRuns.reduce((sum, item) => sum + item.runSeconds, 0),
                ) : null} />
              )}
              <div className={comparison ? "grid gap-2 @min-[900px]:grid-cols-2 @min-[900px]:gap-3" : undefined}>
                <div className="min-w-0">
                  <div className="flex min-h-8 items-center justify-between gap-2">
                    <div className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.15fr)] items-baseline gap-1 text-xs font-semibold leading-tight text-[#e5ebee] @min-[535px]:text-sm">
                      <span className="whitespace-nowrap">
                        {distance.format(weekKm)} <small className="text-[10px] text-[color:var(--soft)]">км</small>
                        {currentWeek && (
                          <small className="block text-[10px] font-normal text-[color:var(--soft)] @min-[535px]:ml-1 @min-[535px]:inline">
                            на сегодня
                          </small>
                        )}
                      </span>
                      <span className="inline-flex items-center gap-1 whitespace-nowrap">
                        <Gauge size={12} className="shrink-0 text-[color:var(--soft)]" aria-label="Темп" />
                        {weekPace != null ? <span>{fmtPace(weekPace)}<small className="text-[10px] text-[color:var(--soft)]">/км</small></span> : "—"}
                        <WeekMetricTrend value={weekPace} previous={previousMetrics.pace} metric="Темп" higher="медленнее" lower="быстрее" />
                      </span>
                      <span className="inline-flex items-center gap-1 whitespace-nowrap">
                        <HeartPulse size={12} className="shrink-0 text-[color:var(--soft)]" aria-label="Пульс" />
                        {weekHr != null ? (
                          <span>{weekHr} <small className="text-[10px] text-[color:var(--soft)]">уд/мин</small></span>
                        ) : "—"}
                        <WeekMetricTrend value={weekHr} previous={previousMetrics.heartRate} metric="Пульс" higher="выше" lower="ниже" />
                      </span>
                    </div>
                    {onMarkDeload && weekStart <= today && (
                      <button type="button" aria-pressed={markedDeload} disabled={Boolean(pendingWeek) || syncBusy}
                        aria-label="Разгрузочная неделя" aria-busy={pendingWeek === weekKey} title={deloadAction}
                        onClick={() => toggleDeload(weekKey, !markedDeload)}
                        className={`inline-flex size-9 shrink-0 items-center justify-center gap-1.5 rounded-md border text-[11px] font-semibold disabled:opacity-50 @min-[535px]:h-7 @min-[535px]:w-auto @min-[535px]:px-2 ${markedDeload
                          ? "border-[#5b887c] bg-[#25413b] text-[#b5e6d8]"
                          : "border-[#45565d] text-[#bfcbcf] hover:bg-white/5"}`}>
                        <Flag size={14} fill={markedDeload ? "currentColor" : "none"} fillOpacity={0.28} aria-hidden="true" />
                        <span className="hidden @min-[535px]:inline">{deloadLabel}</span>
                      </button>
                    )}
                  </div>
                  {showRunning && plannedKm > 0 && (
                    <span className="mt-1.5 flex w-fit flex-wrap items-center gap-x-1 gap-y-0.5 text-[11px] font-semibold text-[#b6c5ff]">
                      <CalendarDays size={12} className="shrink-0" aria-hidden="true" />
                      <span>План недели {planDistance(plannedKm, plannedMinKm)} км</span>
                    </span>
                  )}
                </div>
                {comparison && <WeekVolumeComparison comparison={comparison} previousDeload={previousDeload} />}
              </div>
              {labelError?.weekKey === weekKey && <p role="alert" className="text-xs text-rose-300">{labelError.message}</p>}
            </div>
            {week.days.map((date, weekday) => {
              const day = date.getDate();
              const month = date.getMonth();
              const year = date.getFullYear();
              const outsideMonth = month !== calendarMonth;
              const monthName = monthNames[month];
              const daily = daySummaries.get(dayKey(date)) || { runKm: 0, runCount: 0, strengthCount: 0 };
              const hasRun = showRunning && daily.runCount > 0;
              const hasCycling = showCycling && daily.cyclingCount > 0;
              const hasStrength = showStrength && daily.strengthCount > 0;
              const dateKey = localDateKey(date);
              const isToday = dateKey === todayKey;
              const weather = forecast?.[dateKey];
              const forecastLabel = weatherLabel(weather);
              const plan = planByDate.get(dateKey);
              const plannedRun = showRunning && plan && plan.kind !== "strength" && plan.kind !== "rest";
              const plannedStrength = showStrength && plan?.kind === "strength";
              const planLabel = plannedRun
                ? `План: ${plan.distance_km ? `${planDistance(plan.distance_km, plan.distance_min_km)} км` : plan.kind === "race" ? "забег" : "бег"}`
                : plannedStrength ? "План: силовая тренировка" : "";
              const showPlan = (plannedRun && !hasRun) || (plannedStrength && !hasStrength);
              const daySelected = selection.type === "day" && selection.year === year && selection.month === month && selection.day === day;
              return (
                <button
                  className={`period-cube period-day-cube relative isolate flex min-w-0 min-h-[54px] flex-col items-center justify-end px-0.5 pb-2 pt-5 border border-[color:var(--border)] rounded-[9px] bg-[color:var(--panel)] text-[color:var(--text)] text-[14px] font-semibold text-center capitalize shadow-[0_3px_9px_#00000018] [&.has-run]:border-[#e5aa62] [&.has-run]:[background:linear-gradient(145deg,_#362923,_#1d262b_82%)] [&.is-selected]:border-[color:var(--accent)] [&.is-selected]:bg-[color:var(--accent-soft)] ${outsideMonth ? "opacity-35" : ""}${hasRun ? " has-run" : ""}${isToday ? " ring-1 ring-inset ring-[#ffc988]/75 [box-shadow:0_0_12px_#ffc98830]" : ""}${daySelected ? " is-selected" : ""}`}
                  type="button"
                  key={day}
                  aria-current={isToday ? "date" : undefined}
                  title={[planLabel, forecastLabel].filter(Boolean).join(" · ") || undefined}
                  aria-label={`${day} ${monthName} ${year}${hasRun ? `, бег ${daily.runKm.toFixed(1)} км` : ""}${hasCycling ? `, велосипед ${daily.cyclingKm.toFixed(1)} км` : ""}${hasStrength ? `, силовые: ${daily.strengthCount}` : ""}${planLabel ? `, ${planLabel}` : ""}${forecastLabel ? `, ${forecastLabel}` : ""}`}
                  onClick={() => onSelectDay({ year, month, day })}
                >
                  <span aria-hidden="true" className={`pointer-events-none absolute right-1 top-0.5 bg-gradient-to-br bg-clip-text text-[15px] font-bold leading-none text-transparent ${weekday >= 5 ? "from-[#f3bc9a]/85 to-[#f3bc9a]/25" : "from-[#c2cfd4]/75 to-[#c2cfd4]/20"}`}>
                    {isToday ? <span className="text-[#ffc988]">{day}</span> : day}
                  </span>
                  {hasRun && (
                    <span className="whitespace-nowrap text-[clamp(10px,1.35vw,16px)] font-extrabold leading-tight text-[#ffc17f]">
                      {daily.runKm.toFixed(1)}<span className="ml-0.5 text-[8px] font-semibold">км</span>
                    </span>
                  )}
                  {hasCycling && <span className="flex items-center gap-0.5 whitespace-nowrap text-[clamp(9px,1.2vw,12px)] text-[#8de0cc]"><Bike size={11} aria-hidden="true" />{daily.cyclingKm.toFixed(1)}</span>}
                  {hasStrength && (
                    <span className="inline-flex items-center gap-0.5 text-[10px] leading-tight text-[#a7b5ff]">
                      <Dumbbell size={13} aria-hidden="true" />
                      {daily.strengthCount > 1 && daily.strengthCount}
                    </span>
                  )}
                  {showPlan && (
                    <span aria-hidden="true" className="max-w-full break-words rounded-md bg-[#303f5a] px-1 py-0.5 text-[10px] font-semibold leading-tight text-[#c2ceff] normal-case sm:px-1.5 sm:text-xs">
                      {plan.distance_km ? (
                        <>{planDistance(plan.distance_km, plan.distance_min_km).replace("–", "–\u200b")}<span className="max-[420px]:hidden"> км</span></>
                      ) : <CalendarDays size={12} />}
                    </span>
                  )}
                  {weather && <DayWeather day={weather} />}
                </button>
              );
            })}
            {selectedDayDetails && week.days.some((date) =>
              date.getFullYear() === selection.year && date.getMonth() === selection.month && date.getDate() === selection.day
            ) && selectedDayDetails}
          </Fragment>;
        })}
      </div>
      {calendarWeeks.some(({ days }) => days.some((day) => forecast?.[localDateKey(day)])) && (
        <p className="mt-2 text-[11px] text-slate-400">
          % — вероятность осадков · <a href="https://open-meteo.com/" target="_blank" rel="noreferrer" className="underline">Open-Meteo</a>
        </p>
      )}
    </div>
  );
}
