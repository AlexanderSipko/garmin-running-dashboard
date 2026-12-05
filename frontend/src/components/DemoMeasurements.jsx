import { useState } from "react";
import { buildDemoMeasurements } from "../data/demoDashboard";
import MeasurementDashboard from "./bodyMeasurements/MeasurementDashboard";
import MeasurementForm from "./bodyMeasurements/MeasurementForm";
import MeasurementJournal from "./bodyMeasurements/MeasurementJournal";

const button = "w-fit rounded-lg border border-slate-600 px-3 py-2 text-sm font-semibold hover:bg-slate-700";

export default function DemoMeasurements() {
  const [entries] = useState(buildDemoMeasurements);
  const [showForm, setShowForm] = useState(false);
  return (
    <main className="mx-auto grid max-w-5xl gap-4 px-3 py-5 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Замеры тела</h1>
          <p className="mt-1 text-sm text-slate-300">Пример журнала и графика на вымышленных данных.</p>
        </div>
        <button type="button" className={button} onClick={() => setShowForm((open) => !open)}
          aria-expanded={showForm}>{showForm ? "Закрыть форму" : "Посмотреть форму замеров"}</button>
      </header>
      {showForm ? (
        <>
          <p className="text-sm text-slate-300">Форма доступна для просмотра.</p>
          <MeasurementForm form={entries[0]} disabled editing save={(event) => event.preventDefault()} />
        </>
      ) : (
        <>
          <MeasurementDashboard entries={entries} targetWeight={72} />
          <MeasurementJournal entries={entries} readOnly />
        </>
      )}
    </main>
  );
}
