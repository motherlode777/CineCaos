import Button from "../components/Button";
import Card from "../components/Card";
import { socket } from "../socket";

export default function Transition({ room, transitionData, isHost }) {
  const winner = transitionData?.winner;
  const isFinaleNext = transitionData?.isFinaleNext;
  const nextRound = (transitionData?.round || 0) + 1;

  function advance() {
    socket.emit("next_round", { roomId: room.roomId });
  }

  return (
    <div className="min-h-screen p-6">
      <div className="max-w-3xl mx-auto text-center animate-fade-in">
        <p className="text-xs uppercase tracking-widest text-slate-400">
          Fim da rodada {transitionData?.round}
        </p>
        <h1 className="font-display text-5xl text-amber-300 mt-1 mb-6">
          Cena consolidada no filme!
        </h1>

        {winner && (
          <div className="max-w-md mx-auto">
            <Card
              imageUrl={winner.imageUrl}
              promptText={winner.promptText}
              author={winner.playerName ? { name: winner.playerName } : null}
              badge="👑 vencedora"
              highlighted
            />
          </div>
        )}

        <div className="mt-10">
          {isFinaleNext ? (
            <div className="animate-pop-in">
              <p className="font-display text-6xl text-transparent bg-clip-text bg-gradient-to-br from-amber-300 via-rose-400 to-fuchsia-500">
                GRAND FINALE
              </p>
              <p className="text-slate-300 mt-2">
                Capricha na cena final — é hora do clímax 🎬
              </p>
            </div>
          ) : (
            <p className="text-slate-300 text-lg">
              Preparando rodada{" "}
              <span className="font-bold text-fuchsia-300">{nextRound}</span> de{" "}
              {room.totalRounds}...
            </p>
          )}
        </div>

        {isHost && (
          <div className="mt-6">
            <Button onClick={advance}>Avançar agora →</Button>
          </div>
        )}
      </div>
    </div>
  );
}
