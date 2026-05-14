import { useState } from "react";
import Button from "../components/Button";

export default function Slideshow({ finishedData, onPlayAgain }) {
  const story = finishedData?.storyHistory || [];
  const scoreboard = finishedData?.scoreboard || [];
  const [index, setIndex] = useState(0);
  const [showScoreboard, setShowScoreboard] = useState(false);

  if (story.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 text-center">
        <div>
          <p className="text-slate-300 mb-4">Não temos cenas para exibir.</p>
          <Button onClick={onPlayAgain}>Jogar novamente</Button>
        </div>
      </div>
    );
  }

  const slide = story[index];
  const isLast = index === story.length - 1;

  return (
    <div className="min-h-screen p-6">
      <div className="max-w-4xl mx-auto">
        <header className="text-center mb-6 animate-fade-in">
          <p className="text-xs uppercase tracking-widest text-slate-400">
            O filme final
          </p>
          <h1 className="font-display text-5xl text-transparent bg-clip-text bg-gradient-to-br from-amber-300 via-fuchsia-400 to-indigo-400">
            🎬 CineCaos — The Movie
          </h1>
        </header>

        {!showScoreboard ? (
          <div className="bg-slate-900/70 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl animate-fade-in">
            <div className="aspect-video w-full bg-black relative">
              <img
                src={slide.winner.imageUrl}
                alt={slide.winner.promptText}
                className="w-full h-full object-contain"
                key={slide.winner.imageUrl}
              />
              <div className="absolute top-3 left-3 px-3 py-1 rounded-md bg-black/70 border border-slate-700 text-amber-300 text-sm font-semibold">
                Cena {index + 1} / {story.length}
              </div>
            </div>
            <div className="p-5">
              <p className="text-xs uppercase tracking-widest text-fuchsia-300 mb-1">
                Narrativa
              </p>
              <p className="text-slate-200 italic">{slide.narrativePrompt}</p>
              <p className="text-xs uppercase tracking-widest text-fuchsia-300 mt-3 mb-1">
                Prompt vencedor
              </p>
              <p className="text-slate-100">{slide.winner.promptText}</p>
              <p className="text-xs text-slate-400 mt-3">
                por{" "}
                <span className="text-amber-300 font-semibold">
                  {slide.winner.playerName}
                </span>
              </p>
            </div>
          </div>
        ) : (
          <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-6 animate-fade-in">
            <h2 className="font-display text-3xl text-amber-300 mb-4 text-center">
              Placar final
            </h2>
            <ol className="space-y-2 max-w-md mx-auto">
              {scoreboard.map((p, i) => (
                <li
                  key={p.id}
                  className={`flex justify-between items-center px-4 py-3 rounded-lg border ${
                    i === 0
                      ? "bg-amber-500/10 border-amber-400 text-amber-200"
                      : "bg-slate-800/60 border-slate-700"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <span className="text-2xl">
                      {i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : `#${i + 1}`}
                    </span>
                    <span className="font-semibold">{p.name}</span>
                  </span>
                  <span className="font-mono font-bold">{p.score} pts</span>
                </li>
              ))}
            </ol>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-3 mt-6">
          <Button
            variant="secondary"
            onClick={() => setIndex((i) => Math.max(0, i - 1))}
            disabled={index === 0 || showScoreboard}
          >
            ← Anterior
          </Button>
          <Button
            variant="secondary"
            onClick={() => setIndex((i) => Math.min(story.length - 1, i + 1))}
            disabled={isLast || showScoreboard}
          >
            Próxima →
          </Button>
          <Button onClick={() => setShowScoreboard((v) => !v)}>
            {showScoreboard ? "Ver filme" : "Ver placar"}
          </Button>
          <Button variant="danger" onClick={onPlayAgain}>
            🔁 Jogar novamente
          </Button>
        </div>
      </div>
    </div>
  );
}
