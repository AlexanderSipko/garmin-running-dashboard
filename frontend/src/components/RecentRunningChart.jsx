import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { rollingActivityWindow } from "../lib/calendarAnalytics";
import { localDateKey } from "../lib/wellnessDates";

const distance = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 1 });
const signedDistance = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 1, signDisplay: "exceptZero" });
const dateFormat = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short" });
const barSeries = [
  { key: "runKm", label: "Бег", unit: "км", color: "#ce9258" },
  { key: "strengthCount", label: "Зал", unit: "зан.", color: "#91a6ff" },
  { key: "cyclingKm", label: "Велосипед", unit: "км", color: "#8de0cc" },
];
const sleepSeries = { key: "sleep", label: "Сон", unit: "ч", color: "#b9a4ff" };

function sum(days, key) {
  return days.reduce((total, day) => total + day[key], 0);
}

function averageSleep(days) {
  const nights = days.filter(({ sleep }) => sleep != null);
  return nights.length ? distance.format(sum(nights, "sleep") / nights.length) + " ч" : "—";
}

function SleepLine({ days }) {
  const peak = Math.max(12, ...days.map(({ sleep }) => sleep ?? 0));
  const points = days.map(({ sleep }, index) => sleep == null ? null : [index * 30 + 15, 112 - 104 * sleep / peak]);
  const path = points.map((point, index) => point ? (points[index - 1] ? "L" : "M") + point.join(",") : "").join(" ");
  return (
    <svg aria-hidden="true" viewBox="0 0 900 112" preserveAspectRatio="none"
      className="pointer-events-none absolute inset-x-0 top-0 h-28 w-full overflow-visible">
      <path d={path} fill="none" stroke={sleepSeries.color} strokeWidth="2" vectorEffect="non-scaling-stroke" />
      {points.map((point, index) => point && <circle key={localDateKey(days[index].date)} cx={point[0]} cy={point[1]} r="2" fill={sleepSeries.color} />)}
    </svg>
  );
}

function RunningChart({ activities, sleep = [], enabled, onToggle }) {
  const { days, previousKm } = rollingActivityWindow(activities, new Date());
  const sleepByDay = new Map(sleep.filter(({ value }) => value != null && Number.isFinite(Number(value)) && Number(value) > 0)
    .map(({ date, value }) => [date, Number(value)]));
  const chartDays = days.map((day) => ({ ...day, sleep: sleepByDay.get(localDateKey(day.date)) ?? null }));
  const week = chartDays.slice(-7);
  const visibleBars = barSeries.filter(({ key }) => enabled.includes(key));
  const sleepVisible = enabled.includes("sleep");
  const totalKm = sum(days, "runKm");
  const change = Math.round((totalKm - previousKm) * 10) / 10;
  const scales = Object.fromEntries(visibleBars.map(({ key }) => [key, Math.max(1, ...days.map((day) => day[key]))]));
  const chart = useRef(null);
  const [pointedDate, setPointedDate] = useState(null);
  const pointedDay = chartDays.find(({ date }) => localDateKey(date) === pointedDate);

  useEffect(() => {
    chart.current.scrollLeft = chart.current.scrollWidth;
  }, [visibleBars.length]);

  return (
    <div className="grid gap-3 border-t border-[#344650] p-3 sm:p-4">
      <div className="flex flex-wrap items-center gap-2" aria-label="Показатели графика">
        {[...barSeries, sleepSeries].map(({ key, label, color }) => (
          <button key={key} type="button" aria-pressed={enabled.includes(key)} onClick={() => onToggle(key)}
            className="flex items-center gap-1.5 rounded-lg border border-[#42535b] px-2.5 py-2 text-xs text-slate-400 aria-pressed:bg-[#283740] aria-pressed:text-slate-100">
            <span className={key === "sleep" ? "h-0.5 w-3" : "size-2 rounded-sm"} style={{ backgroundColor: color }} aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>
      {enabled.includes("runKm") && (
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <strong className="text-xl tabular-nums text-[#ffc988]">{distance.format(totalKm)} км</strong>
          <span className="text-xs text-slate-300">{signedDistance.format(change)} км к предыдущим 30 дням</span>
        </div>
      )}
      {sleepVisible && (
        <p className="min-h-4 text-xs text-[#b9a4ff]" aria-live="polite">
          {pointedDay ? <>
            {dateFormat.format(pointedDay.date)} · {pointedDay.sleep == null
              ? "нет записи сна"
              : <>сон <b>{distance.format(pointedDay.sleep)} ч</b></>}
          </> : "Сон · наведи на день или коснись его"}
        </p>
      )}
      <div ref={chart} tabIndex={enabled.length ? 0 : -1} role="region" aria-label="Тренировки и сон по дням"
        className="min-w-0 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        onPointerLeave={(event) => { if (event.pointerType === "mouse") setPointedDate(null); }}
        hidden={!enabled.length}>
        <div className="relative" style={{ minWidth: 30 * Math.max(29, visibleBars.length * 24) }}>
          <ol className="grid" style={{ gridTemplateColumns: "repeat(30, minmax(0, 1fr))" }}>
            {chartDays.map((day, index) => {
              const { date } = day;
              const key = localDateKey(date);
              const weekend = date.getDay() === 0 || date.getDay() === 6;
              const values = visibleBars.map(({ key, label, unit }) => label + " " + distance.format(day[key]) + " " + unit);
              if (sleepVisible) values.push(day.sleep == null ? "сон без данных" : "сон " + distance.format(day.sleep) + " ч");
              const label = [dateFormat.format(date), ...values].join(" · ");
              return (
                <li key={key} aria-label={label} title={label}
                  onPointerEnter={(event) => {
                    if (sleepVisible && event.pointerType === "mouse") setPointedDate(key);
                  }}
                  onClick={() => { if (sleepVisible) setPointedDate(key); }}
                  className={`grid text-center text-[10px] tabular-nums ${weekend ? "bg-[#382e24] text-[#ffc988]" : "text-slate-300"}`}>
                  <div className="flex h-28 justify-center gap-px border-b border-[#42535b]" aria-hidden="true">
                    {visibleBars.map(({ key, color }) => (
                      <div key={key} className="flex w-full max-w-7 flex-col items-center justify-end gap-0.5">
                        {day[key] > 0 && <span className="relative z-10" style={{ color }}>{distance.format(day[key])}</span>}
                        <span className="w-2/3 rounded-t-sm"
                          style={{ backgroundColor: color, height: day[key] > 0 ? Math.max(2, 88 * day[key] / scales[key]) : 0 }} />
                      </div>
                    ))}
                  </div>
                  <time dateTime={key} className="grid min-h-8 content-start leading-tight" aria-hidden="true">
                    {date.getDate()}
                    {(index === 0 || date.getDate() === 1) && <span>{date.toLocaleDateString("ru-RU", { month: "short" }).replace(".", "")}</span>}
                  </time>
                </li>
              );
            })}
          </ol>
          {sleepVisible && <SleepLine days={chartDays} />}
        </div>
      </div>
      {!!enabled.length && (
        <table className="w-full text-left text-xs text-slate-300">
          <thead>
            <tr><th scope="col">Показатель</th><th scope="col">30 дней</th><th scope="col">7 дней</th></tr>
          </thead>
          <tbody>
            {visibleBars.map(({ key, label, unit, color }) => (
              <tr key={key} className="border-t border-[#344650]">
                <th scope="row" className="py-1.5" style={{ color }}>{label}</th>
                <td>{distance.format(sum(days, key))} {unit}</td>
                <td>{distance.format(sum(week, key))} {unit}</td>
              </tr>
            ))}
            {sleepVisible && (
              <tr className="border-t border-[#344650]">
                <th scope="row" className="py-1.5 text-[#b9a4ff]">Сон в среднем</th>
                <td>{averageSleep(chartDays)}</td><td>{averageSleep(week)}</td>
              </tr>
            )}
          </tbody>
        </table>
      )}
      {enabled.includes("runKm") && <p className="text-xs text-slate-300">Бег в среднем за неделю <b>{distance.format(totalKm * 7 / days.length)} км</b> · по последним 30 дням</p>}
      {visibleBars.length > 1 && <p className="text-xs text-slate-400">Высота столбиков показана по шкале каждого вида активности.</p>}
      {!enabled.length && <p className="text-xs text-slate-300">Выбери показатели для графика.</p>}
    </div>
  );
}

export default function RecentRunningChart({ activities, sleep, loading, error }) {
  const [open, setOpen] = useState(false);
  const [enabled, setEnabled] = useState(["runKm"]);

  function toggle(key) {
    setEnabled((current) => current.includes(key) ? current.filter((item) => item !== key) : [...current, key]);
  }

  return (
    <section className="min-w-0 rounded-xl border border-[#344650] bg-[#1b282e]">
      <h2>
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}
          className="flex w-full items-center justify-between gap-2 rounded-xl px-4 py-3 text-left text-sm font-semibold hover:bg-[#23343c]">
          Нагрузка за последние 30 дней
          <ChevronDown size={17} className={open ? "rotate-180" : ""} aria-hidden="true" />
        </button>
      </h2>
      {open && (loading || error
        ? <p className="border-t border-[#344650] px-4 py-3 text-sm text-slate-300">
          {loading ? "Загружаю тренировки…" : "Не удалось загрузить данные для графика."}
        </p>
        : <RunningChart activities={activities} sleep={sleep} enabled={enabled} onToggle={toggle} />)}
    </section>
  );
}
