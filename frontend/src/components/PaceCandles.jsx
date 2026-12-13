import { useId, useState } from "react";
import { paceDomain } from "../lib/paceCandles";
import "./PaceCandles.css";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { fmtPace } from "../lib/format";

const km = meters => (meters / 1000).toLocaleString("ru-RU", { maximumFractionDigits: 2 });

function Candle({ x, y, width, height, payload, index }) {
  if (!payload?.range) return null;
  const { fast, slow, open, close } = payload;
  const top = Math.min(y, y + height);
  const scale = Math.abs(height) / (slow - fast || 1);
  const color = close < open ? "#66dfbd" : close > open ? "#ff8795" : "#a7b8ff";
  const center = x + width / 2;
  return (
    <g className="pace-candle" style={{ animationDelay: `${index * 12}ms` }}>
      <line x1={center} x2={center} y1={top} y2={top + Math.abs(height)} stroke={color} strokeWidth={1.4} />
      <rect x={x} width={width} y={top + (Math.min(open, close) - fast) * scale}
        height={Math.max(2, Math.abs(open - close) * scale)} rx={1} fill={color} />
    </g>
  );
}

function CandleTip({ active, payload }) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  return (
    <div className="grid gap-1 rounded-lg border border-[#46545b] bg-[#202a30] p-2 text-xs tabular-nums">
      <b>{km(row.start)}–{km(row.end)} км</b>
      {row.range && <>
      <span>Начало → конец</span>
      <b>{fmtPace(row.open)} → {fmtPace(row.close)} /км</b>
      <span>Быстрее всего · {fmtPace(row.fast)}</span>
      <span>Медленнее всего · {fmtPace(row.slow)}</span>
      </>}
      {row.pulse != null && <span className="text-[#ff9da8]">♥ Средний пульс · {row.pulse} уд/мин</span>}
    </div>
  );
}

export default function PaceCandles({ rows }) {
  const syncId = useId();
  const [full, setFull] = useState(false);
  const domain = paceDomain(rows, full);
  const clipped = rows.some(row => row.range && (row.fast < domain[0] || row.slow > domain[1]));
  const hasPulse = rows.some(row => row.pulse != null);
  const axis = { dataKey: "start", tickFormatter: km, tick: { fill: "#aebbc0", fontSize: 11 }, minTickGap: 18 };
  return <>
    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-300">
      <span>Свеча · {rows[0].end} м</span>
      <span className="text-[#66dfbd]">↗ Ускорение</span>
      <span className="text-[#ff8795]">↘ Замедление</span>
      <span className="text-[#a7b8ff]">→ Ровно</span>
      <div className="ml-auto flex rounded-lg bg-black/20 p-0.5" role="group" aria-label="Масштаб темпа">
        {["Крупно", "Полный"].map((name, i) => (
          <button type="button" key={name} aria-pressed={full === Boolean(i)} onClick={() => setFull(Boolean(i))}
            className="min-h-8 rounded-md px-2 aria-pressed:bg-[#344850] aria-pressed:text-white">{name}</button>
        ))}
      </div>
    </div>
    <div className="mt-2 h-[220px] w-full sm:h-[250px]">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart syncId={syncId} data={rows} margin={{ top: 10, right: 12 }} barCategoryGap="18%">
          <CartesianGrid vertical={false} stroke="#ffffff12" />
          <XAxis {...axis} hide={hasPulse} />
          <YAxis reversed domain={domain} allowDataOverflow
            width={44} tickFormatter={fmtPace} tick={{ fill: "#a7b8ff", fontSize: 11 }} />
          <Tooltip filterNull={false} isAnimationActive={false} content={<CandleTip />} cursor={{ fill: "#ffffff0d" }} />
          <Bar dataKey="range" shape={<Candle />} maxBarSize={24} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
    {hasPulse && <>
      <p className="mt-1 text-xs text-[#ff9da8]">♥ Средний пульс по отрезкам, уд/мин</p>
      <div className="h-[108px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart syncId={syncId} data={rows} margin={{ top: 8, right: 12 }} barCategoryGap="18%">
            <CartesianGrid vertical={false} stroke="#ffffff12" />
            <XAxis {...axis} />
            <YAxis width={44} domain={["dataMin - 5", "dataMax + 5"]} tickCount={3}
              tick={{ fill: "#ff9da8", fontSize: 10 }} />
            <Tooltip content={() => null} cursor={{ fill: "#ffffff0d" }} />
            <Bar dataKey="pulse" fill="#f18491" fillOpacity={0.72} radius={[2, 2, 0, 0]}
              maxBarSize={24} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </>}
    <p className="text-[11px] text-slate-400">
      Темп, мин/км · Выше — быстрее.
      {clipped && " Часть значений за шкалой. Выбери «Полный», чтобы увидеть все тени."}
    </p>
  </>;
}
