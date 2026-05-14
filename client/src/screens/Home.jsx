import { useState, useEffect } from "react";
import Button from "../components/Button";
import { socket } from "../socket";

export default function Home({ onJoined, initialRoomId }) {
  const [mode, setMode] = useState(initialRoomId ? "join" : "create");
  const [playerName, setPlayerName] = useState(
    localStorage.getItem("cinecaos:name") || ""
  );
  const [roomId, setRoomId] = useState(initialRoomId || "");
  const [testMode, setTestMode] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (initialRoomId) {
      setMode("join");
      setRoomId(initialRoomId);
    }
  }, [initialRoomId]);

  function submit(e) {
    e.preventDefault();
    setError("");
    if (!playerName.trim()) {
      setError("Digite seu nome.");
      return;
    }
    localStorage.setItem("cinecaos:name", playerName.trim());
    setSubmitting(true);

    const ev = mode === "create" ? "create_room" : "join_room";
    const payload =
      mode === "create"
        ? { playerName: playerName.trim(), testMode }
        : { roomId: roomId.trim().toUpperCase(), playerName: playerName.trim() };

    socket.emit(ev, payload, (resp) => {
      setSubmitting(false);
      if (!resp || !resp.ok) {
        setError(resp?.error || "Não foi possível entrar na sala.");
        return;
      }
      onJoined({ roomId: resp.roomId, playerName: playerName.trim() });
    });
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="max-w-md w-full">
        <div className="text-center mb-8 animate-fade-in">
          <h1 className="font-display text-7xl text-transparent bg-clip-text bg-gradient-to-br from-amber-300 via-fuchsia-400 to-indigo-400">
            CineCaos
          </h1>
          <p className="text-slate-400 mt-2">
            Criem juntos o filme mais absurdo de todos os tempos 🎬
          </p>
        </div>

        <div className="bg-slate-900/70 backdrop-blur border border-slate-800 rounded-2xl p-6 shadow-2xl animate-fade-in">
          <div className="flex gap-2 mb-5">
            <button
              type="button"
              onClick={() => setMode("create")}
              className={`flex-1 py-2 rounded-lg font-semibold transition ${
                mode === "create"
                  ? "bg-fuchsia-600 text-white"
                  : "bg-slate-800 text-slate-300 hover:bg-slate-700"
              }`}
            >
              Criar sala
            </button>
            <button
              type="button"
              onClick={() => setMode("join")}
              className={`flex-1 py-2 rounded-lg font-semibold transition ${
                mode === "join"
                  ? "bg-fuchsia-600 text-white"
                  : "bg-slate-800 text-slate-300 hover:bg-slate-700"
              }`}
            >
              Entrar em sala
            </button>
          </div>

          <form onSubmit={submit} className="space-y-4">
            <div>
              <label className="block text-xs uppercase tracking-wider text-slate-400 mb-1">
                Seu nome
              </label>
              <input
                type="text"
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                maxLength={24}
                className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 focus:outline-none focus:ring-2 focus:ring-fuchsia-500"
                placeholder="Spielberg Jr."
              />
            </div>

            {mode === "join" && (
              <div>
                <label className="block text-xs uppercase tracking-wider text-slate-400 mb-1">
                  Código da sala
                </label>
                <input
                  type="text"
                  value={roomId}
                  onChange={(e) => setRoomId(e.target.value.toUpperCase())}
                  maxLength={6}
                  className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 uppercase font-mono tracking-widest focus:outline-none focus:ring-2 focus:ring-fuchsia-500"
                  placeholder="ABC123"
                />
              </div>
            )}

            {mode === "create" && (
              <label className="flex items-center gap-3 cursor-pointer bg-slate-800/50 border border-slate-700 rounded-lg p-3 hover:bg-slate-800">
                <input
                  type="checkbox"
                  checked={testMode}
                  onChange={(e) => setTestMode(e.target.checked)}
                  className="h-4 w-4 accent-fuchsia-500"
                />
                <div>
                  <p className="text-sm font-semibold">Modo teste</p>
                  <p className="text-xs text-slate-400">
                    Permite jogar com 1 jogador, pulando voto se necessário.
                  </p>
                </div>
              </label>
            )}

            {error && (
              <p className="text-rose-400 text-sm bg-rose-900/30 border border-rose-800 rounded-lg p-2">
                {error}
              </p>
            )}

            <Button type="submit" disabled={submitting} className="w-full">
              {submitting
                ? "Aguarde..."
                : mode === "create"
                ? "Criar sala"
                : "Entrar"}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
