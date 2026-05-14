import { useState, useEffect } from "react";
import Card from "../components/Card";
import Timer from "../components/Timer";
import { socket } from "../socket";

export default function Voting({ room, votingData, mySocketId, isTiebreak }) {
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    setSelected(null);
  }, [votingData?.timerEndsAt]);

  function vote(sub) {
    if (selected) return;
    if (sub.ownerId === mySocketId) return;
    setSelected(sub.submissionId);
    socket.emit(isTiebreak ? "tiebreak_vote" : "submit_vote", {
      roomId: room.roomId,
      submissionId: sub.submissionId,
    });
  }

  const submissions = votingData?.submissions || [];
  const onlyMine =
    submissions.length > 0 && submissions.every((s) => s.ownerId === mySocketId);

  return (
    <div className="min-h-screen p-6">
      <div className="max-w-6xl mx-auto">
        <header className="flex items-center justify-between mb-6">
          <div>
            {isTiebreak ? (
              <h1 className="font-display text-4xl text-rose-400">
                ⚔️ Duelo de Desempate
              </h1>
            ) : (
              <h1 className="font-display text-4xl text-amber-300">
                Vote na melhor cena
              </h1>
            )}
            <p className="text-slate-400 text-sm mt-1">
              {isTiebreak
                ? "Vote na cena que merece a coroa do desempate."
                : "Clique na cena que merece entrar pro filme oficial."}
            </p>
          </div>
          <Timer endsAt={votingData?.timerEndsAt} label="Tempo p/ votar" />
        </header>

        {onlyMine && (
          <p className="bg-fuchsia-900/30 border border-fuchsia-700 text-fuchsia-200 text-sm rounded-lg p-3 mb-4">
            Só sua cena está disponível neste modo de teste — ela será a vencedora automaticamente.
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5">
          {submissions.map((s) => {
            const mine = s.ownerId === mySocketId;
            return (
              <Card
                key={s.submissionId}
                imageUrl={s.imageUrl}
                promptText={s.promptText}
                onClick={() => vote(s)}
                disabled={mine || Boolean(selected)}
                dimmed={selected && selected !== s.submissionId}
                highlighted={selected === s.submissionId}
              />
            );
          })}
        </div>

        {selected && (
          <p className="text-center text-emerald-300 mt-6 animate-fade-in">
            Voto registrado ✓ Aguardando os outros jogadores...
          </p>
        )}
      </div>
    </div>
  );
}
