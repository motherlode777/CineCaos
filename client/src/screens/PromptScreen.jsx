import { useState, useEffect } from "react";
import Button from "../components/Button";
import Timer from "../components/Timer";
import { socket } from "../socket";

export default function PromptScreen({ room, roundData }) {
  const [promptText, setPromptText] = useState("");
  const [submitted, setSubmitted] = useState(false);

  // Se a rodada mudou, reseta o estado submitted
  useEffect(() => {
    setSubmitted(false);
    setPromptText("");
  }, [roundData?.round]);

  function submit(e) {
    e?.preventDefault();
    const text = promptText.trim();
    if (!text || submitted) return;
    setSubmitted(true);
    socket.emit("submit_prompt", { roomId: room.roomId, promptText: text });
  }

  const activeCount = room.players.filter((p) => p.connected).length;
  const submittedIds = roundData?.submittedPlayerIds || [];
  const isFinale = roundData?.isFinale;

  return (
    <div className="min-h-screen p-6">
      <div className="max-w-3xl mx-auto">
        <header className="flex items-center justify-between mb-6">
          <div>
            <p className="text-xs uppercase tracking-widest text-slate-400">
              Rodada {roundData?.round} / {roundData?.totalRounds}
            </p>
            {isFinale && (
              <p className="font-display text-3xl text-amber-300 animate-pulse-soft">
                GRAND FINALE
              </p>
            )}
          </div>
          <Timer endsAt={roundData?.timerEndsAt} label="Tempo p/ enviar" />
        </header>

        <section className="bg-gradient-to-br from-indigo-900/60 to-fuchsia-900/40 border border-fuchsia-700/40 rounded-2xl p-6 mb-6 shadow-xl animate-fade-in">
          <p className="text-xs uppercase tracking-widest text-fuchsia-300 mb-2">
            A história até agora...
          </p>
          <p className="text-xl leading-relaxed text-slate-100">
            {roundData?.narrativePrompt}
          </p>
        </section>

        <form onSubmit={submit} className="space-y-4 animate-fade-in">
          <label className="block text-sm font-semibold text-slate-200">
            Escreva o prompt da sua cena
          </label>
          <textarea
            value={promptText}
            onChange={(e) => setPromptText(e.target.value)}
            disabled={submitted}
            maxLength={500}
            rows={5}
            placeholder="Descreva a próxima cena do filme com o máximo de detalhes visuais..."
            className="w-full px-4 py-3 rounded-xl bg-slate-900/80 border border-slate-700 text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-fuchsia-500 disabled:opacity-60"
          />
          <div className="flex justify-between items-center text-xs text-slate-400">
            <span>{promptText.length}/500</span>
            <span>
              {submittedIds.length}/{activeCount} jogador(es) enviaram
            </span>
          </div>
          <Button type="submit" disabled={submitted || !promptText.trim()} className="w-full">
            {submitted ? "✅ Enviado — aguardando os outros..." : "Enviar cena"}
          </Button>
        </form>

        <div className="mt-8">
          <p className="text-xs uppercase tracking-widest text-slate-500 mb-2">Status</p>
          <div className="flex flex-wrap gap-2">
            {room.players
              .filter((p) => p.connected)
              .map((p) => {
                const sent = submittedIds.includes(p.id);
                return (
                  <span
                    key={p.id}
                    className={`px-3 py-1 rounded-full text-xs border ${
                      sent
                        ? "bg-emerald-900/40 border-emerald-600 text-emerald-300"
                        : "bg-slate-800 border-slate-700 text-slate-400"
                    }`}
                  >
                    {sent ? "✓" : "✎"} {p.name}
                  </span>
                );
              })}
          </div>
        </div>
      </div>
    </div>
  );
}
