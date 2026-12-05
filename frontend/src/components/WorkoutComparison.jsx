import { X } from "lucide-react";
import { fmtDate, fmtDuration, fmtPace } from "../lib/format";

const number = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 1 });
const button = "rounded-lg border border-[#536671] px-3 py-2 text-sm hover:bg-[#283740]";
const rowHeading = "sticky left-0 border-b border-[#344650] bg-[#202c31] px-3 py-3 text-left text-sm font-semibold";
const cell = "border-b border-[#344650] px-3 py-3 align-top text-sm";
const commonMetrics = [
  ["Время", (activity) => {
    const seconds = activity.moving_duration_seconds || activity.duration_seconds;
    return seconds > 0 ? fmtDuration(seconds) : "—";
  }],
  ["Средний пульс", (activity) => formatMetric(activity.avg_hr_bpm, "уд/мин")],
  ["Пик пульса", (activity) => formatMetric(activity.max_hr_bpm, "уд/мин")],
];

function formatMetric(value, unit, allowZero = false) {
  if (value == null || !Number.isFinite(value) || value < 0 || (!allowZero && value === 0)) return "—";
  return `${number.format(value)} ${unit}`;
}

function getMetrics(category) {
  const description = ["Описание", (activity) => activity.description?.trim() || "—"];
  if (category === "strength") return [...commonMetrics, description];

  const distance = ["Дистанция", ({ distance_meters }) => formatMetric(distance_meters / 1000, "км")];
  const elevation = ["Набор высоты", (activity) => formatMetric(activity.elevation_gain_meters, "м", true)];
  const speed = ["Средняя скорость", ({ avg_speed_mps }) => formatMetric(avg_speed_mps * 3.6, "км/ч")];
  const pace = ["Средний темп", (activity) => {
    const seconds = activity.moving_duration_seconds || activity.duration_seconds;
    const value = fmtPace(seconds / (activity.distance_meters / 1000));
    return value === "—" ? value : `${value} мин/км`;
  }];
  const power = ["Средняя мощность", (activity) => formatMetric(activity.running_power?.average_watts, "Вт")];
  return category === "running"
    ? [distance, commonMetrics[0], pace, ...commonMetrics.slice(1), power, elevation, description]
    : [distance, commonMetrics[0], speed, ...commonMetrics.slice(1), elevation, description];
}

export default function WorkoutComparison({ dialog, workouts, onRemove }) {
  const category = workouts[0]?.category;
  const fallbackName = category === "strength" ? "Силовая" : category === "cycling" ? "Велосипед" : "Пробежка";
  const metrics = category ? getMetrics(category) : [];

  return (
    <dialog ref={dialog} aria-labelledby="workout-comparison-title"
      className="m-auto max-h-[calc(100dvh-1rem)] w-[calc(100%-1rem)] max-w-5xl overflow-y-auto rounded-2xl border border-[#415157] bg-[#202c31] p-0 text-slate-100 backdrop:bg-[#0a1119]/80">
      <header className="sticky top-0 z-20 flex flex-wrap items-center gap-2 border-b border-[#415157] bg-[#202c31] p-3 sm:px-4">
        <h2 id="workout-comparison-title" className="mr-auto text-base font-bold sm:text-lg">Сравнение тренировок</h2>
        {workouts.length < 4 && <button type="button" className={button} onClick={() => dialog.current.close()}>Добавить</button>}
        <button type="button" aria-label="Закрыть сравнение" autoFocus className={button}
          onClick={() => dialog.current.close()}><X size={18} aria-hidden="true" /></button>
      </header>
      {workouts.length < 2 && <p role="status" className="px-3 py-2 text-sm text-slate-300">Добавь ещё тренировку для сравнения.</p>}
      {!!workouts.length && <div tabIndex={0} role="region" aria-label="Таблица сравнения"
        className="overflow-x-auto focus-visible:outline focus-visible:outline-[#ffc988]">
        <table className="w-full table-fixed border-separate border-spacing-0" style={{ minWidth: `${9 + workouts.length * 9.5}rem` }}>
          <thead>
            <tr>
              <th scope="col" className={`${rowHeading} w-[6.5rem] sm:w-36`}>Показатель</th>
              {workouts.map((row) => (
                <th scope="col" key={row.key} className={`${cell} bg-[#26373f] text-left`}>
                  <div className="flex items-start gap-1">
                    <span className="mr-auto min-w-0 break-words">{row.activity.name || fallbackName}</span>
                    <button type="button" className="shrink-0 rounded p-1 hover:bg-[#3b4d56]"
                      aria-label={`Убрать из сравнения: ${row.activity.name || fallbackName}, ${fmtDate(row.date)}`}
                      onClick={() => onRemove(row)}><X size={16} aria-hidden="true" /></button>
                  </div>
                  <span className="font-normal text-slate-300">{fmtDate(row.date, { day: "numeric", month: "short", year: "numeric" })}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {metrics.map(([label, value]) => (
              <tr key={label}>
                <th scope="row" className={rowHeading}>{label}</th>
                {workouts.map(({ key, activity }) => (
                  <td key={key} className={`${cell} whitespace-pre-wrap break-words bg-[#1b282e] tabular-nums`}>{value(activity)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>}
    </dialog>
  );
}
