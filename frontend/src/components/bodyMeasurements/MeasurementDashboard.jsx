import { useState } from "react";
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { localDateKey } from "../../lib/wellnessDates";
import { measurements } from "./measurements";

const shortDate = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short", timeZone: "UTC" });
const fullDate = new Intl.DateTimeFormat("ru-RU", { dateStyle: "medium", timeZone: "UTC" });
const groupings = {
  day: ["По дням", shortDate, fullDate],
  month: ["По месяцам", new Intl.DateTimeFormat("ru-RU", { month: "short", year: "2-digit", timeZone: "UTC" }),
    new Intl.DateTimeFormat("ru-RU", { month: "long", year: "numeric", timeZone: "UTC" })],
  year: ["По годам", new Intl.DateTimeFormat("ru-RU", { year: "numeric", timeZone: "UTC" })],
};
const inputClass = "min-h-11 w-full min-w-0 rounded-lg border border-[#344852] bg-[#202f38] px-2 text-sm text-slate-100 [color-scheme:dark]";

function yearPeriod() {
  const end = new Date();
  const first = new Date(end.getFullYear() - 1, end.getMonth(), 1);
  const lastDay = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  first.setDate(Math.min(end.getDate(), lastDay));
  return { start: localDateKey(first), end: localDateKey(end) };
}

function groupPoints(points, grouping) {
  if (grouping === "day") return points;
  const buckets = new Map();
  for (const point of points) {
    const day = grouping === "month" ? `${point.day.slice(0, 7)}-01` : `${point.day.slice(0, 4)}-01-01`;
    const bucket = buckets.get(day) ?? { date: Date.parse(day) };
    for (const [key] of measurements) {
      if (Number.isFinite(point[key])) bucket[key] = point[key];
    }
    buckets.set(day, bucket);
  }
  return [...buckets.values()];
}

const number = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 1 });
const signedNumber = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 1, signDisplay: "exceptZero" });

const colors = ["#ffc988", "#c4b5fd", "#93c5fd", "#6ee7b7", "#67e8f9", "#f9a8d4", "#fdba74", "#bef264", "#fca5a5"];
const overviewKeys = ["weight", "waist"];

function MeasurementTrend({ title, points, options, selected, toggle, grouping, targetWeight }) {
  if (!options.length) return null;
  const metrics = options.filter(({ key }) => selected.includes(key));
  const showTarget = Number.isFinite(targetWeight) && metrics.some(({ key }) => key === "weight");
  const units = [...new Set(metrics.map(({ unit }) => unit))];
  const [, axisDate, tooltipDate = axisDate] = groupings[grouping];
  const data = points.filter((point) => metrics.some(({ key }) => Number.isFinite(point[key])));

  const singleDate = data.length === 1 ? data[0].date : null;
  const datePadding = 86400000;
  const dateDomain = singleDate === null ? ["dataMin", "dataMax"] : [singleDate - datePadding, singleDate + datePadding];

  return (
    <article className="grid min-w-0 gap-3 rounded-xl border border-[#344852] bg-[#19262e] p-3 sm:p-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <h3 className="font-semibold">{title}</h3>
        {showTarget && <span className="inline-flex items-center gap-2 text-xs text-amber-200">
          <span className="w-5 border-t-2 border-dashed border-amber-200" aria-hidden="true" />
          Цель {number.format(targetWeight)} кг
        </span>}
      </div>
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-[repeat(auto-fit,minmax(7.5rem,9rem))]">
        {options.map(({ key, label, unit, color, values }) => {
          const last = values.at(-1);
          const first = values[0];
          const active = selected.includes(key);
          return (
            <button key={key} type="button" aria-pressed={active} aria-label={label} onClick={() => toggle(key)}
              className="grid min-w-0 content-start gap-0.5 rounded-lg border border-[#344852] bg-[#202f38] px-2.5 py-1.5 text-left tabular-nums hover:bg-slate-700 aria-pressed:border-[var(--metric-color)]"
              style={{ "--metric-color": color }}>
              <span className="flex items-center gap-1.5 text-xs text-slate-300">
                <span className="size-2 shrink-0 rounded-full border border-[var(--metric-color)]"
                  style={{ backgroundColor: active ? color : "transparent" }} aria-hidden="true" />
                {label}
              </span>
              <span className="text-base font-semibold leading-tight">{number.format(last[key])} {unit}</span>
              {values.length > 1 && (
                <span className="text-xs text-slate-400" title={`Изменение с ${fullDate.format(first.date)}`}>
                  {signedNumber.format(last[key] - first[key])} {unit}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {!metrics.length ? <p className="text-sm text-slate-400">Нажми на карточку, чтобы показать линию.</p> : (data.length > 1 || (showTarget && data.length === 1)) ? (
        <div className="h-56 min-w-0 rounded-lg bg-[#172229] pt-1 sm:h-64">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 10, right: 8, bottom: 4, left: 0 }}>
              <CartesianGrid vertical={false} stroke="#344852" strokeDasharray="3 5" />
              <XAxis dataKey="date" type="number" scale="time" domain={dateDomain} allowDataOverflow
                ticks={data.map(({ date }) => date)} tickFormatter={(value) => axisDate.format(value)} minTickGap={24}
                tick={{ fill: "#cbd5e1", fontSize: 11 }} axisLine={false} tickLine={false} tickMargin={7} />
              {units.map((unit) => (
                <YAxis key={unit} yAxisId={unit} orientation={units.length > 1 && unit === "см" ? "right" : "left"}
                  domain={["auto", "auto"]} width={50} axisLine={false} tickLine={false} tick={{ fill: "#cbd5e1", fontSize: 10 }}
                  tickFormatter={(value) => `${number.format(value)} ${unit}`} />
              ))}
              <Tooltip cursor={{ stroke: "#64748b", strokeDasharray: "4 4" }} labelFormatter={(value) => tooltipDate.format(value)}
                formatter={(value, label, item) => [
                  `${number.format(value)} ${metrics.find(({ key }) => key === item.dataKey)?.unit ?? ""}`, label,
                ]}
                contentStyle={{ background: "#202f38", border: "1px solid #344852", borderRadius: 8 }}
                labelStyle={{ color: "#f1f5f9" }} />
              {showTarget && <ReferenceLine yAxisId="кг" y={targetWeight} ifOverflow="extendDomain"
                stroke="#fde68a" strokeWidth={1.5} strokeDasharray="6 4" />}
              {metrics.map(({ key, label, unit, color }) => (
                <Line key={key} dataKey={key} name={label} yAxisId={unit} type="linear"
                  stroke={color} strokeWidth={2} dot={{ r: 2.5, fill: color, stroke: "#172229", strokeWidth: 1 }}
                  activeDot={{ r: 5, fill: color, stroke: "#172229", strokeWidth: 2 }} connectNulls isAnimationActive={false} />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : <p className="text-sm text-slate-400">Для графика нужны хотя бы две точки при выбранной группировке.</p>}
    </article>
  );
}

export default function MeasurementDashboard({ entries, loading, error, targetWeight }) {
  const [selection, setSelection] = useState(null);
  const [period, setPeriod] = useState(yearPeriod);
  const [grouping, setGrouping] = useState("day");
  const { start, end } = period;
  const invalidPeriod = start && end && start > end;
  const points = entries.filter(({ day }) => (!start || day >= start) && (!end || day <= end))
    .map((entry) => ({ ...entry, date: Date.parse(entry.day) }))
    .sort((a, b) => a.date - b.date);
  const options = measurements.map(([key, label, unit], index) => ({
    key, label, unit, color: colors[index], values: points.filter((point) => Number.isFinite(point[key])),
  })).filter(({ values }) => values.length > 0);
  const chartPoints = groupPoints(points, grouping);
  const keys = options.map(({ key }) => key);
  const selected = selection ?? keys;
  const allSelected = keys.every((key) => selected.includes(key));

  function toggle(key) {
    setSelection(selected.includes(key) ? selected.filter((item) => item !== key) : [...selected, key]);
  }

  return (
    <section id="measurement-dashboard" aria-labelledby="measurement-dashboard-heading"
      className="grid min-w-0 gap-4 rounded-2xl border border-[#344852] bg-[#172229] p-3 sm:p-5">
      <h2 id="measurement-dashboard-heading" className="text-lg font-bold">Динамика замеров</h2>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end">
        <label className="grid min-w-0 gap-1 text-xs text-slate-300">
          С даты
          <input type="date" className={inputClass} value={start} aria-invalid={Boolean(invalidPeriod)}
            onChange={(event) => setPeriod({ ...period, start: event.target.value })} />
        </label>
        <label className="grid min-w-0 gap-1 text-xs text-slate-300">
          По дату
          <input type="date" className={inputClass} value={end} aria-invalid={Boolean(invalidPeriod)}
            onChange={(event) => setPeriod({ ...period, end: event.target.value })} />
        </label>
        <label className="grid min-w-0 gap-1 text-xs text-slate-300">
          Группировка графика
          <select className={inputClass} value={grouping} onChange={(event) => setGrouping(event.target.value)}>
            {Object.entries(groupings).map(([key, [label]]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        <div className="flex flex-wrap gap-1">
          <button type="button" className="min-h-11 rounded-lg px-2 text-sm text-[#ffc988] hover:bg-slate-700"
            onClick={() => setPeriod(yearPeriod())}>Последний год</button>
          <button type="button" className="min-h-11 rounded-lg px-2 text-sm text-[#ffc988] hover:bg-slate-700"
            onClick={() => setPeriod({ start: "", end: "" })}>Вся история</button>
        </div>
      </div>
      {invalidPeriod ? <p role="status" className="text-sm text-amber-300">Начальная дата должна быть раньше конечной или совпадать с ней.</p>
        : loading ? <p role="status">Загружаю замеры…</p> : options.length > 0 ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-slate-400">
              На карточках — последний замер и изменение от первого за выбранный период.
              {grouping !== "day" && " На графике — последний замер каждого показателя в группе."}
            </p>
            <button type="button" onClick={() => setSelection(allSelected ? [] : keys)}
              className="min-h-11 rounded-xl border border-[#344852] px-3 py-2 text-sm font-semibold text-[#ffc988] hover:bg-slate-700">
              {allSelected ? "Снять выбор" : "Выбрать все"}
            </button>
          </div>
          <MeasurementTrend title="Вес и талия" targetWeight={targetWeight} points={chartPoints} grouping={grouping} selected={selected} toggle={toggle}
            options={options.filter(({ key }) => overviewKeys.includes(key))} />
          <MeasurementTrend title="Другие обхваты" points={chartPoints} grouping={grouping} selected={selected} toggle={toggle}
            options={options.filter(({ key }) => !overviewKeys.includes(key))} />
        </>
      ) : !error && <p className="text-sm text-slate-400">{entries.length ? "За выбранный период замеров нет." : "Добавь первый замер, чтобы увидеть значения здесь."}</p>}
    </section>
  );
}
