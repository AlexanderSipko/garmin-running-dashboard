import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { rollingRunningWindow } from "../lib/calendarAnalytics";
import { localDateKey } from "../lib/wellnessDates";

const distance = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 1 });
const signedDistance = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 1, signDisplay: "exceptZero" });
const dateFormat = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short" });

function RunningChart({ activities }) {
  const { days, totalKm, previousKm } = rollingRunningWindow(activities, new Date());
  const scale = Math.max(1, ...days.map(({ km }) => km));
  const change = Math.round((totalKm - previousKm) * 10) / 10;

  const chart = useRef(null);

  useEffect(() => {
    chart.current.scrollLeft = chart.current.scrollWidth;
  }, []);

  return (
    <div className="grid gap-3 border-t border-[#344650] p-3 sm:p-4">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <strong className="text-xl tabular-nums text-[#ffc988]">{distance.format(totalKm)} км</strong>
        <span className="text-xs text-slate-300">{signedDistance.format(change)} км к предыдущим 30 дням</span>
      </div>
      <div ref={chart} tabIndex={0} role="region" aria-label="Беговой километраж по дням"
        className="min-w-0 overflow-x-auto pb-1">
        <ol className="grid min-w-[54rem] gap-px" style={{ gridTemplateColumns: "repeat(30, minmax(0, 1fr))" }}>
          {days.map(({ date, km }, index) => {
            const key = localDateKey(date);
            const weekend = date.getDay() === 0 || date.getDay() === 6;
            return (
              <li key={key} aria-label={`${dateFormat.format(date)} · ${distance.format(km)} км`}
                className={`grid text-center text-[10px] tabular-nums ${weekend ? "bg-[#382e24] text-[#ffc988]" : "text-slate-300"}`}>
                <div className="flex h-28 flex-col items-center justify-end gap-0.5 border-b border-[#42535b]" aria-hidden="true">
                  {km > 0 && <span>{distance.format(km)}</span>}
                  <span className="w-2/3 rounded-t-sm bg-[#ce9258]"
                    style={{ height: `${km > 0 ? Math.max(2, 88 * km / scale) : 0}px` }} />
                </div>
                <time dateTime={key} className="grid min-h-8 content-start leading-tight" aria-hidden="true">
                  {date.getDate()}
                  {(index === 0 || date.getDate() === 1) && <span>{date.toLocaleDateString("ru-RU", { month: "short" }).replace(".", "")}</span>}
                </time>
              </li>
            );
          })}
        </ol>
      </div>
      <p className="text-xs text-slate-300">В среднем за неделю <b>{distance.format(totalKm * 7 / days.length)} км</b> · по последним 30 дням</p>
      {totalKm === 0 && <p className="text-sm text-slate-300">За последние 30 дней пробежек нет.</p>}
    </div>
  );
}

export default function RecentRunningChart({ activities, loading, error }) {
  const [open, setOpen] = useState(false);

  return (
    <section className="min-w-0 rounded-xl border border-[#344650] bg-[#1b282e]">
      <h2>
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}
          className="flex w-full items-center justify-between gap-2 rounded-xl px-4 py-3 text-left text-sm font-semibold hover:bg-[#23343c]">
          Бег за последние 30 дней
          <ChevronDown size={17} className={open ? "rotate-180" : ""} aria-hidden="true" />
        </button>
      </h2>
      {open && (loading || error
        ? <p className="border-t border-[#344650] px-4 py-3 text-sm text-slate-300">
          {loading ? "Загружаю тренировки…" : "Не удалось загрузить данные для графика."}
        </p>
        : <RunningChart activities={activities} />)}
    </section>
  );
}
