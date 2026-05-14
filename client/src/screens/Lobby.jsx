import { useState } from "react";
import Button from "../components/Button";
import { socket } from "../socket";

export default function Lobby({ room, isHost, onLeave }) {
  const [copied, setCopied] = useState(false);
  const minPlayers = room.testMode ? 1 : 2;
  const canStart = room.players.filter((p) => p.connected).length >= minPlayers;

  const shareUrl = `${window.location.origin}/?room=${room.roomId}`;

  function copyLink() {
    navigator.clipboard.writeText(shareUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  }

  function startGame() {
    socket.emit("start_game", { roomId: room.roomId });
  }

  return (
    <div className="min-h-screen p-6">
      <div className="max-w-3xl mx-auto">
        <header className="flex items-center justify-between mb-8">
          <h1 className="font-display text-4xl text-transparent bg-clip-text bg-gradient-to-br from-amber-300 to-fuchsia-400">
            CineCaos · Lobby
          </h1>
          <Button variant="ghost" onClick={onLeave}>
            Sair
          </Button>
        </header>

        <section className="bg-slate-900/70 border border-slate-800 rounded-2xl p-6 mb-6 animate-fade-in">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <p className="text-xs uppercase tracking-widest text-slate-400">Código da sala</p>
              <p className="font-display text-5xl tracking-widest text-amber-300 mt-1">
                {room.roomId}
              </p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-widest text-slate-400">Link compartilhável</p>
              <div className="mt-1 flex gap-2">
                <input
                  readOnly
                  value={shareUrl}
                  className="flex-1 px-2 py-1 rounded bg-slate-800 border border-slate-700 text-xs text-slate-300"
                />
                <Button variant="secondary" onClick={copyLink} className="px-3 py-1 text-sm">
                  {copied ? "Copiado ✓" : "Copiar"}
                </Button>
              </div>
            </div>
          </div>
          {room.testMode && (
            <div className="mt-4 inline-block px-3 py-1 rounded-full bg-fuchsia-900/40 border border-fuchsia-700 text-fuchsia-200 text-xs uppercase tracking-wider">
              Modo teste ativo
            </div>
          )}
        </section>

        <section className="bg-slate-900/70 border border-slate-800 rounded-2xl p-6 mb-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-lg">
              Jogadores ({room.players.filter((p) => p.connected).length})
            </h2>
            <p className="text-xs text-slate-400">Mínimo: {minPlayers}</p>
          </div>
          <ul className="space-y-2">
            {room.players.map((p) => (
              <li
                key={p.id + p.name}
                className={`flex items-center justify-between px-4 py-2 rounded-lg border ${
                  p.connected
                    ? "bg-slate-800/60 border-slate-700"
                    : "bg-slate-900/60 border-slate-800 opacity-50"
                }`}
              >
                <span className="flex items-center gap-2">
                  <span
                    className={`inline-block h-2 w-2 rounded-full ${
                      p.connected ? "bg-emerald-400" : "bg-slate-500"
                    }`}
                  />
                  <span className="font-medium">{p.name}</span>
                  {p.isHost && (
                    <span className="text-[10px] uppercase tracking-widest bg-amber-500/20 text-amber-300 px-1.5 py-0.5 rounded">
                      host
                    </span>
                  )}
                </span>
                {!p.connected && (
                  <span className="text-xs text-slate-500">desconectado</span>
                )}
              </li>
            ))}
          </ul>
        </section>

        {isHost ? (
          <div className="text-center">
            <Button onClick={startGame} disabled={!canStart} className="px-10 py-3 text-lg">
              🎬 Iniciar partida
            </Button>
            {!canStart && (
              <p className="text-slate-400 text-sm mt-2">
                Aguardando mais jogadores...
              </p>
            )}
          </div>
        ) : (
          <p className="text-center text-slate-400 animate-pulse">
            Aguardando o host iniciar a partida...
          </p>
        )}
      </div>
    </div>
  );
}
