import { useRef, useState } from "react";
import { ScanLine, X } from "lucide-react";
import { getActivityCategory } from "../lib/calendarAnalytics";
import { localDateKey } from "../lib/wellnessDates";

const dayFormat = new Intl.DateTimeFormat("ru-RU", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const distance = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 1 });
const replies = [
  ["Как идёт подготовка?", "Сравни полные недели на графике тренировок. Следующая веха в этом примере — несколько недель регулярного лёгкого бега и комфортная длительная."],
  ["Что в плане дальше?", "В подтверждённом примере есть лёгкий бег, дни отдыха и длительная. Открой план ниже, чтобы увидеть, где занятия уже записаны Garmin, а где они только запланированы."],
  ["Как учесть восстановление?", "Сверь фактическую нагрузку со сном и ощущениями. Если лёгкий бег перестал ощущаться лёгким, отметь это в заметке и обсуди небольшую корректировку."],
];

export function DemoActivityReview({ activity }) {
  const running = getActivityCategory(activity) === "running";
  const power = activity.running_power?.average_watts;
  return (
    <details className="rounded-xl border border-[#465962] bg-[#172229] p-3">
      <summary className="cursor-pointer font-semibold text-[#ffc988]">Пример разбора</summary>
      <div className="mt-2 grid gap-2 text-sm text-slate-300">
        {running ? (
          <>
            <p>Garmin записал {distance.format(activity.distance_meters / 1000)} км.
              {activity.avg_hr_bpm ? ` Средний пульс — ${activity.avg_hr_bpm} уд/мин.` : ""}
              {power ? ` Мощность — ${power} Вт в среднем, ${activity.running_power.max_watts} Вт в пике.` : ""}
            </p>
            <p>ЧТО УЧЕСТЬ В СЛЕДУЮЩИЙ РАЗ. Сверь ощущения с похожей пробежкой. По одному среднему пульсу время в зонах определить нельзя.</p>
          </>
        ) : <p>Для разбора этой активности полезно знать, какие упражнения или отрезки были выполнены и как ты себя чувствовал после занятия.</p>}
      </div>
    </details>
  );
}

export function DemoDayPlan({ session, hasRun }) {
  if (!session) return hasRun ? <p className="px-3 py-2 text-sm text-slate-300">Пробежка вне плана</p> : null;
  const rest = session.kind === "rest";
  const name = rest ? "Отдых" : session.kind === "long" ? "Длительная" : "Лёгкий бег";
  const today = localDateKey(new Date());
  const status = session.date >= today && !hasRun ? "Впереди" : hasRun
    ? (rest ? "Есть активность в день отдыха" : "Есть запись Garmin")
    : (rest ? "День отдыха" : "Нет записи Garmin");
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 rounded-lg bg-[#26353e] px-3 py-2 text-sm">
      <span><b>{name}</b>{rest ? "" : ` · ${distance.format(session.distance_km)} км`}</span>
      <span className="text-xs text-slate-300">{status}</span>
    </div>
  );
}

export default function DemoConsultation({ activities, plannedSessions }) {
  const dialog = useRef(null);
  const [selected, setSelected] = useState(0);
  const runsByDate = new Set(activities.filter((activity) => getActivityCategory(activity) === "running")
    .map(({ start_time }) => start_time.slice(0, 10)));
  return (
    <>
      <button type="button" aria-haspopup="dialog" onClick={() => dialog.current.showModal()}
        className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#806044] bg-[#3a3025] px-3 py-2 text-sm font-semibold text-[#ffc988]">
        <ScanLine size={16} aria-hidden="true" /> Пример диалога
      </button>
      <dialog ref={dialog} aria-labelledby="demo-coach-title"
        className="m-auto max-h-[calc(100dvh-1rem)] w-[calc(100%-1rem)] max-w-2xl overflow-y-auto rounded-2xl border border-[#415157] bg-[#202c31] p-0 text-slate-100 backdrop:bg-[#0a1119]/80">
        <header className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-slate-700 bg-[#202c31] px-4 py-3">
          <h2 id="demo-coach-title" className="text-lg font-bold">Консультант</h2>
          <button type="button" autoFocus aria-label="Закрыть пример диалога" onClick={() => dialog.current.close()}
            className="grid size-10 place-items-center rounded-lg hover:bg-slate-700"><X size={20} aria-hidden="true" /></button>
        </header>
        <div className="grid gap-4 p-3 sm:p-4">
          <section className="grid gap-2" aria-label="Пример подсказок консультанта">
            <p className="text-sm text-slate-300">Выбери вопрос, чтобы увидеть пример ответа.</p>
            <div className="flex flex-wrap gap-2">
              {replies.map(([question], index) => (
                <button key={question} type="button" aria-pressed={selected === index} onClick={() => setSelected(index)}
                  className="rounded-lg border border-slate-600 px-3 py-2 text-left text-sm aria-pressed:border-[#ffc988] aria-pressed:text-[#ffc988]">
                  {question}
                </button>
              ))}
            </div>
            <p aria-live="polite" className="rounded-xl bg-[#172229] p-3 text-sm leading-relaxed">{replies[selected][1]}</p>
          </section>
          <details open className="rounded-xl border border-slate-600 p-3">
            <summary className="cursor-pointer font-semibold">Пример подтверждённого плана</summary>
            <ul className="mt-3 grid gap-2">
              {plannedSessions.map((session) => (
                <li key={session.date}>
                  <time dateTime={session.date} className="mb-1 block text-xs text-slate-300">{dayFormat.format(new Date(session.date))}</time>
                  <DemoDayPlan session={session} hasRun={runsByDate.has(session.date)} />
                </li>
              ))}
            </ul>
          </details>
        </div>
      </dialog>
    </>
  );
}
