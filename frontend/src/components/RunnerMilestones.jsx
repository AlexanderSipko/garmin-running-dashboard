import { useEffect, useState } from "react";
import postJson from "../lib/coachRequest";

export const milestonesPath = "/api/runner-plan/milestones";
const limit = 4800;
const button = "w-fit rounded-lg border border-slate-600 px-3 py-2 text-sm disabled:opacity-50";
const example = `## Декабрь–февраль · База
- Ориентир: стабильные недели. В декабре — 30–35 км/нед и длительная 10–12 км при хорошем восстановлении.
- Готовность: лёгкий бег разговорный, после длительной восстанавливаюсь к следующему занятию.

## Март · Пробный полумарафон (предварительно)
- Ориентир: проверить ровное усилие, питание и ощущения на второй половине.
- Готовность: длительные идут устойчиво, восстановление не проседает.

## Апрель–середина июня · Специальная подготовка
- Ориентир: выбрать акцент по итогам пробного старта.
- Готовность: целевые отрезки идут ровно, есть запас к следующему занятию.

## Последние 10–14 дней · Подводка
- Ориентир: отсчитать от подтверждённой даты старта, снизить объём и прийти свежим.
- Факты: добавлять по дате с источником или пометкой «по ощущениям».`;

const targetGroups = [
  ["Период", [["start_date", "С даты", "date"], ["end_date", "По дату", "date"]]],
  ["Объём за неделю, км", [["weekly_min_km", "От", "number", 500], ["weekly_max_km", "До", "number", 500]]],
  ["Длительная, км", [["long_min_km", "От", "number", 200], ["long_max_km", "До", "number", 200]]],
];
const targetFields = targetGroups.flatMap(([, fields]) => fields);

export function runningTargetText(target) {
  const date = (value) => value.split("-").reverse().join(".");
  return `${date(target.start_date)} — ${date(target.end_date)} · неделя ${target.weekly_min_km}–${target.weekly_max_km} км · длительная ${target.long_min_km}–${target.long_max_km} км`;
}

function TargetSummary({ target }) {
  return <p className="rounded-lg bg-slate-950/40 p-2 text-sm text-slate-200">{runningTargetText(target)}</p>;
}

async function requestMilestones(update, signal) {
  const response = await fetch(milestonesPath, update ? {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(update),
  } : { signal });
  const result = await response.json();
  if (!response.ok) {
    throw Object.assign(new Error(typeof result.detail === "string" ? result.detail : "Не удалось загрузить или сохранить этапы."), {
      status: response.status,
    });
  }
  return result;
}

function MilestonesPreview({ markdown }) {
  return (
    <div className="grid gap-1 break-words text-sm text-slate-200">
      {markdown.split("\n").filter((line) => line.trim()).map((line, index) => {
        const heading = line.match(/^#{1,6}\s+(.+)$/);
        return heading ? <h5 key={index} className="mt-2 font-semibold text-[#ffc988]">{heading[1]}</h5>
          : <p key={index} className="whitespace-pre-wrap">{line.replace(/^[-*]\s+/, "• ")}</p>;
      })}
    </div>
  );
}

export default function RunnerMilestones({ proposal, onClose, hasGoal }) {
  const [saved, setSaved] = useState(null);
  const [target, setTarget] = useState(proposal?.target);
  const [draft, setDraft] = useState(proposal?.markdown ?? "");
  const [revision, setRevision] = useState(proposal?.revision ?? 0);
  const [editing, setEditing] = useState(Boolean(proposal));
  const [busy, setBusy] = useState(!proposal);
  const [error, setError] = useState("");
  const [suggestion, setSuggestion] = useState(null);
  const [latest, setLatest] = useState(null);
  const [requestingAssessment, setRequestingAssessment] = useState(false);
  const [reply, setReply] = useState("");
  const [previousAnswer, setPreviousAnswer] = useState("");
  const [notice, setNotice] = useState("");
  const used = Array.from(draft).length;

  useEffect(() => {
    if (proposal) return;
    const controller = new AbortController();
    requestMilestones(null, controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      setSaved(result);
      setRevision(result.revision);
    }).catch((failure) => {
      if (!controller.signal.aborted) setError(failure.message);
    }).finally(() => {
      if (!controller.signal.aborted) setBusy(false);
    });
    return () => controller.abort();
  }, [proposal]);

  async function generate(message = "") {
    setRequestingAssessment(true);
    setBusy(true);
    setError("");
    try {
      const result = await postJson(`${milestonesPath}/proposal`, message ? {
        reply: message,
        previous_answer: Array.from(previousAnswer).slice(0, limit).join(""),
        draft: editing ? draft : undefined,
        revision: editing ? revision : saved?.revision,
      } : null);
      setReply("");
      setNotice("");
      setSuggestion(null);
      setPreviousAnswer(result.assessment ?? result.suggestion ?? result.proposal?.markdown ?? "");
      if (result.proposal) {
        setDraft(result.proposal.markdown);
        setTarget((current) => result.proposal.target ?? (editing ? current : undefined));
        setRevision(result.proposal.revision);
        setEditing(true);
      } else if (result.suggestion) {
        setSaved(result);
        if (editing) {
          setDraft(result.suggestion);
        } else if (result.markdown) {
          setSuggestion(result.suggestion);
        } else {
          setDraft(result.suggestion);
          setTarget(result.target ?? undefined);
          setRevision(result.revision);
          setEditing(true);
        }
      } else {
        setNotice(result.assessment);
      }
    } catch (failure) {
      setError(failure.message);
    } finally {
      setRequestingAssessment(false);
      setBusy(false);
    }
  }

  async function save() {
    if (target && targetFields.some(([key]) => target[key] == null || target[key] === "")) {
      setError("Заполни все поля ориентира или убери его.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await requestMilestones({ markdown: draft, revision, target });
      setSaved(result);
      setRevision(result.revision);
      setEditing(false);
      setNotice("Этапы сохранены.");
      setPreviousAnswer("");
      setReply("");
      window.dispatchEvent(new Event("runner-milestones-saved"));
      onClose?.(true);
    } catch (failure) {
      setError(failure.message);
      if (failure.status === 409) {
        try {
          setLatest(await requestMilestones());
        } catch (refreshFailure) {
          setError(`${failure.message} ${refreshFailure.message}`);
        }
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <section id={proposal ? undefined : "runner-milestones-settings"} className="scroll-mt-24 grid min-w-0 gap-3 rounded-xl border border-slate-700 bg-[#202b37] p-3">
      <h4 className="text-sm font-semibold">Этапы до цели</h4>
      {editing ? (
        <>
          <textarea aria-label="Этапы до цели в Markdown" rows={9} value={draft} disabled={busy}
            onChange={(event) => setDraft(event.target.value)}
            className="w-full min-w-0 rounded-lg border border-slate-600 bg-slate-950 p-2 text-sm" />
          <p className={used > limit ? "text-xs text-rose-300" : "text-xs text-slate-400"}>{used} / {limit} символов</p>
          {(!proposal || target !== undefined) && (
            <fieldset className="grid gap-2 rounded-lg border border-slate-600 p-2" disabled={busy}>
              <legend className="px-1 text-sm font-semibold">Ориентир прогресса</legend>
              {target ? (
                <>
                  <div className="grid min-w-0 gap-3 lg:grid-cols-3">
                    {targetGroups.map(([group, fields]) => (
                      <fieldset key={group} className="grid min-w-0 grid-cols-2 gap-2">
                        <legend className="mb-1 text-xs font-semibold text-slate-200">{group}</legend>
                        {fields.map(([key, label, type, max]) => (
                          <label key={key} className="grid min-w-0 gap-1 text-xs text-slate-300">
                            {label}
                            <input aria-label={`${group}: ${label}`}
                              className="w-full min-w-0 rounded-lg border border-slate-600 bg-slate-950 px-1.5 py-2 text-xs sm:px-2 sm:text-sm"
                              type={type} min={max ? 0.1 : undefined} max={max} step={max ? 0.1 : undefined}
                              value={target[key] ?? ""} onChange={(event) => {
                                const value = event.target.value;
                                setTarget({ ...target, [key]: max && value !== "" ? Number(value) : value });
                              }} />
                          </label>
                        ))}
                      </fieldset>
                    ))}
                  </div>
                  <button type="button" className={button} onClick={() => setTarget(null)}>Убрать ориентир</button>
                </>
              ) : (
                <button type="button" className={button} onClick={() => setTarget(saved?.target ?? {})}>
                  Задать диапазоны
                </button>
              )}
              <p className="text-xs text-slate-400">Учитывается в новых черновиках, если все семь дней входят в этот период.</p>
            </fieldset>
          )}
          {latest && (
            <div className="grid gap-2 rounded-lg border border-slate-600 p-2">
              <p className="text-sm font-semibold">Сохранённая версия</p>
              {latest.target && <TargetSummary target={latest.target} />}
              {latest.markdown ? <MilestonesPreview markdown={latest.markdown} /> : <p className="text-sm">Блок пуст.</p>}
              <button type="button" className={button} onClick={() => {
                setRevision(latest.revision);
                setSaved(latest);
                setLatest(null);
                setError("");
              }}>Сверил, продолжить с черновиком</button>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <button type="button" className={button} disabled={busy || used > limit || Boolean(latest)}
              onClick={save}>Сохранить этапы</button>
            <button type="button" className={button} disabled={busy} onClick={() => {
              setEditing(false);
              setLatest(null);
              setError("");
              setPreviousAnswer("");
              setReply("");
              onClose?.(false);
            }}>Отмена</button>
            {!proposal && !draft.trim() && !saved?.markdown && (
              <button type="button" className={button} disabled={busy} onClick={() => setDraft(example)}>
                Вставить пример
              </button>
            )}
          </div>
        </>
      ) : saved && (
        <>
          {suggestion && (
            <div className="grid gap-2 rounded-lg border border-slate-600 p-3">
              <p className="text-sm font-semibold">Предложение консультанта</p>
              <MilestonesPreview markdown={suggestion} />
              <button type="button" className={button} disabled={busy} onClick={() => {
                setTarget(saved.target ?? undefined);
                setDraft(`${saved.markdown}\n\n## Предложение консультанта\n${suggestion}`);
                setRevision(saved.revision);
                setSuggestion(null);
                setEditing(true);
              }}>Добавить в черновик и отредактировать</button>
            </div>
          )}
          {saved.target && <TargetSummary target={saved.target} />}
          {saved.markdown ? <MilestonesPreview markdown={saved.markdown} />
            : <p className="text-sm text-slate-300">Добавь ориентиры, признаки готовности и датированные факты.</p>}
          <div className="flex flex-wrap gap-2">
            <button type="button" className={button} disabled={busy} onClick={() => {
              setDraft(saved.markdown);
              setTarget(saved.target ?? undefined);
              setRevision(saved.revision);
              setNotice("");
              setEditing(true);
            }}>Редактировать</button>
            <button type="button" className={button} disabled={busy || !hasGoal} onClick={() => generate()}>
              {busy ? "Консультант смотрит этапы…" : saved.markdown ? "Оценить этапы" : "Предложить этапы"}
            </button>
          </div>
          {!hasGoal && <p className="text-xs text-slate-400">Сначала сохрани цель в плане бегуна.</p>}
        </>
      )}
      {busy && (editing || !saved) && <p role="status" className="text-xs text-slate-300">{requestingAssessment ? "Консультант готовит ответ…" : editing ? "Сохраняю…" : "Загружаю…"}</p>}
      {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
      {notice && <p role="status" className="whitespace-pre-wrap break-words text-sm text-slate-200">{notice}</p>}
      {!proposal && previousAnswer && (
        <div className="grid gap-2">
          <label className="grid gap-1 text-sm">
            Ответить консультанту
            <textarea rows={2} maxLength={1200} value={reply} disabled={busy}
              placeholder="Да, скорректируй. Или уточни, что изменить."
              onChange={(event) => setReply(event.target.value)}
              className="w-full min-w-0 rounded-lg border border-slate-600 bg-slate-950 p-2 text-sm" />
          </label>
          <button type="button" className={button}
            disabled={busy || Boolean(latest) || !reply.trim() || (editing && used > limit)}
            onClick={() => generate(reply.trim())}>Отправить ответ</button>
        </div>
      )}
    </section>
  );
}
