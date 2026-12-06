import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { PageLink } from "../app/DashboardRouter";
import { rollingRunningWindow } from "../lib/calendarAnalytics";
import { dayPath } from "../lib/dashboardRoutes";
import { localDateKey } from "../lib/wellnessDates";

const distance = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 1 });
const signedDistance = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 1, signDisplay: "exceptZero" });
const dateFormat = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short" });

function RunningChart({ activities }) {
  const { days, totalKm, previousKm } = rollingRunningWindow(activities, new Date());
  const scale = Math.max(1, ...days.map(({ km }) => km));
  const change = Math.round((totalKm - previousKm) * 10) / 10;

  return (
    <div className="grid gap-3 border-t border-[#344650] p-3 sm:p-4">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <strong className="text-xl tabular-nums text-[#ffc988]">{distance.format(totalKm)} км</strong>
        <span className="text-xs text-slate-300">{signedDistance.format(change)} км к предыдущим 30 дням</span>
      </div>
      <div role="group" aria-label="Беговой километраж по дням"
        className="grid h-24 gap-px border-b border-[#42535b] sm:gap-1"
        style={{ gridTemplateColumns: "repeat(30, minmax(0, 1fr))" }}>
        {days.map(({ date, km }) => {
          const key = localDateKey(date);
          if (!km) return <span key={key} aria-hidden="true" className="h-px self-end bg-[#536671]" />;
          const label = `${dateFormat.format(date)} · ${distance.format(km)} км`;
          return (
            <PageLink key={key} to={dayPath(key)} title={label} aria-label={label}
              className="group flex min-w-0 items-end rounded-sm focus-visible:outline focus-visible:outline-[#ffc988]">
              <span className="w-full rounded-t-sm bg-[#ce9258] group-hover:bg-[#ffc988]"
                style={{ height: `${Math.max(2, 88 * km / scale)}px` }} />
            </PageLink>
          );
        })}
      </div>
      <div className="-mt-2 flex justify-between gap-2 text-[11px] text-slate-400" aria-hidden="true">
        <span>{dateFormat.format(days[0].date)}</span>
        <span>{dateFormat.format(days.at(-1).date)}</span>
      </div>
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
