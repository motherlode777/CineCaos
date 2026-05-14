import { useTimer } from "../hooks/useTimer";

export default function Timer({ endsAt, label = "Tempo" }) {
  const remaining = useTimer(endsAt);
  const minutes = Math.floor(remaining / 60);
  const seconds = remaining % 60;
  const danger = remaining <= 10 && remaining > 0;
  return (
    <div
      className={`flex items-baseline gap-2 px-3 py-1.5 rounded-lg border ${
        danger
          ? "border-rose-500 text-rose-300 animate-pulse-soft bg-rose-900/20"
          : "border-slate-700 text-slate-200 bg-slate-900/50"
      }`}
    >
      <span className="text-[10px] uppercase tracking-widest text-slate-400">{label}</span>
      <span className="font-mono text-lg font-bold tabular-nums">
        {String(minutes).padStart(2, "0")}:{String(seconds).padStart(2, "0")}
      </span>
    </div>
  );
}
