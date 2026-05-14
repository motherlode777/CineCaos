import { useEffect, useState } from "react";
import Card from "../components/Card";

export default function Reveal({ revealData, room }) {
  const submissions = revealData?.submissions || [];
  const winnerId = revealData?.winnerSubmissionId;
  const sorted = [...submissions].sort((a, b) => b.votes.length - a.votes.length);

  // animação progressiva: revela votos um a um
  const [revealedCount, setRevealedCount] = useState(0);
  const [winnerOpen, setWinnerOpen] = useState(false);

  useEffect(() => {
    setRevealedCount(0);
    setWinnerOpen(false);
    if (sorted.length === 0) return;
    let i = 0;
    const id = setInterval(() => {
      i += 1;
      setRevealedCount(i);
      if (i >= sorted.length) {
        clearInterval(id);
        setTimeout(() => setWinnerOpen(true), 700);
      }
    }, 900);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revealData?.winnerSubmissionId, sorted.length]);

  return (
    <div className="min-h-screen p-6">
      <div className="max-w-6xl mx-auto">
        <header className="text-center mb-8 animate-fade-in">
          <p className="text-xs uppercase tracking-widest text-slate-400">
            Reveal — Rodada {room.round} / {room.totalRounds}
          </p>
          <h1 className="font-display text-5xl text-amber-300 mt-1">
            Quem fez o quê?
          </h1>
        </header>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5">
          {sorted.map((s, idx) => {
            const visible = idx < revealedCount;
            const isWinner = s.submissionId === winnerId && winnerOpen;
            return (
              <div
                key={s.submissionId}
                className={`${visible ? "animate-pop-in" : "opacity-30"} ${
                  isWinner ? "scale-105" : ""
                }`}
              >
                <Card
                  imageUrl={s.imageUrl}
                  promptText={s.promptText}
                  author={visible ? s.author : null}
                  votes={visible ? s.votes.length : undefined}
                  highlighted={isWinner}
                  badge={isWinner ? "👑 vencedora" : null}
                />
              </div>
            );
          })}
        </div>

        {winnerOpen && (
          <div className="mt-10 animate-fade-in">
            <p className="text-center text-xs uppercase tracking-widest text-slate-400 mb-3">
              Placar atual
            </p>
            <ul className="max-w-md mx-auto space-y-2">
              {[...(revealData.scoreboard || [])]
                .sort((a, b) => b.score - a.score)
                .map((p, i) => (
                  <li
                    key={p.id}
                    className="flex justify-between bg-slate-900/70 border border-slate-700 px-4 py-2 rounded-lg"
                  >
                    <span>
                      <span className="text-amber-300 font-bold mr-2">#{i + 1}</span>
                      {p.name}
                    </span>
                    <span className="font-mono font-bold text-fuchsia-300">{p.score} pts</span>
                  </li>
                ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
