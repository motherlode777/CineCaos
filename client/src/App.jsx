import { useEffect, useState } from "react";
import { socket } from "./socket";
import { useSocket, useSocketEvent } from "./hooks/useSocket";

import Home from "./screens/Home";
import Lobby from "./screens/Lobby";
import PromptScreen from "./screens/PromptScreen";
import Generation from "./screens/Generation";
import Voting from "./screens/Voting";
import Reveal from "./screens/Reveal";
import Transition from "./screens/Transition";
import Slideshow from "./screens/Slideshow";

function getInitialRoomFromURL() {
  const params = new URLSearchParams(window.location.search);
  return params.get("room") || "";
}

export default function App() {
  const { connected } = useSocket();
  const [room, setRoom] = useState(null);
  const [me, setMe] = useState({ playerName: "" });
  const [roundData, setRoundData] = useState(null);
  const [genCount, setGenCount] = useState(0);
  const [votingData, setVotingData] = useState(null);
  const [tiebreakData, setTiebreakData] = useState(null);
  const [revealData, setRevealData] = useState(null);
  const [transitionData, setTransitionData] = useState(null);
  const [finishedData, setFinishedData] = useState(null);
  const [errorBanner, setErrorBanner] = useState("");
  const initialRoomId = getInitialRoomFromURL();

  useSocketEvent("room_updated", (state) => {
    setRoom(state);
    // limpa estados de fase quando voltamos pro lobby
    if (state.status === "lobby") {
      setRoundData(null);
      setVotingData(null);
      setTiebreakData(null);
      setRevealData(null);
      setTransitionData(null);
      setFinishedData(null);
    }
  });

  useSocketEvent("round_started", (data) => {
    setRoundData(data);
    setVotingData(null);
    setTiebreakData(null);
    setRevealData(null);
    setTransitionData(null);
  });

  useSocketEvent("player_submitted", (data) => {
    setRoundData((prev) =>
      prev ? { ...prev, submittedPlayerIds: data.submittedPlayerIds } : prev
    );
  });

  useSocketEvent("generating_images", (data) => {
    setGenCount(data?.count || 0);
  });

  useSocketEvent("voting_started", (data) => {
    setVotingData(data);
    setTiebreakData(null);
  });

  useSocketEvent("tiebreak_started", (data) => {
    setTiebreakData(data);
  });

  useSocketEvent("reveal_started", (data) => {
    setRevealData(data);
    setTiebreakData(null);
    setVotingData(null);
  });

  useSocketEvent("round_ended", (data) => {
    setTransitionData(data);
    setRevealData(null);
  });

  useSocketEvent("game_finished", (data) => {
    setFinishedData(data);
  });

  useSocketEvent("error", (err) => {
    setErrorBanner(err?.message || "Erro desconhecido.");
    setTimeout(() => setErrorBanner(""), 4000);
  });

  useEffect(() => {
    // ao reconectar, se temos uma sala salva localmente, tenta voltar
    const onConnect = () => {
      const saved = sessionStorage.getItem("cinecaos:roomId");
      const savedName = sessionStorage.getItem("cinecaos:name");
      if (saved && savedName && !room) {
        socket.emit("join_room", { roomId: saved, playerName: savedName }, (resp) => {
          if (resp?.ok) {
            setMe({ playerName: savedName });
          }
        });
      }
    };
    socket.on("connect", onConnect);
    return () => socket.off("connect", onConnect);
  }, [room]);

  function handleJoined({ roomId, playerName }) {
    setMe({ playerName });
    sessionStorage.setItem("cinecaos:roomId", roomId);
    sessionStorage.setItem("cinecaos:name", playerName);
  }

  function leaveRoom() {
    socket.emit("leave_room");
    sessionStorage.removeItem("cinecaos:roomId");
    setRoom(null);
    setRoundData(null);
    setVotingData(null);
    setTiebreakData(null);
    setRevealData(null);
    setTransitionData(null);
    setFinishedData(null);
    window.history.replaceState({}, "", window.location.pathname);
  }

  const mySocketId = socket.id;
  const isHost = room && room.hostId === mySocketId;

  let screen;
  if (!room) {
    screen = <Home onJoined={handleJoined} initialRoomId={initialRoomId} />;
  } else if (room.status === "lobby") {
    screen = <Lobby room={room} isHost={isHost} onLeave={leaveRoom} />;
  } else if (room.status === "prompt") {
    screen = <PromptScreen room={room} roundData={roundData} />;
  } else if (room.status === "generating") {
    screen = <Generation count={genCount} />;
  } else if (room.status === "voting") {
    screen = (
      <Voting room={room} votingData={votingData} mySocketId={mySocketId} />
    );
  } else if (room.status === "tiebreak") {
    screen = (
      <Voting
        room={room}
        votingData={tiebreakData}
        mySocketId={mySocketId}
        isTiebreak
      />
    );
  } else if (room.status === "reveal") {
    screen = <Reveal revealData={revealData} room={room} />;
  } else if (room.status === "transition") {
    screen = (
      <Transition room={room} transitionData={transitionData} isHost={isHost} />
    );
  } else if (room.status === "finished") {
    screen = (
      <Slideshow finishedData={finishedData} onPlayAgain={leaveRoom} />
    );
  } else {
    screen = (
      <div className="min-h-screen flex items-center justify-center text-slate-400">
        Estado desconhecido: {room.status}
      </div>
    );
  }

  return (
    <>
      {!connected && (
        <div className="fixed top-2 left-1/2 -translate-x-1/2 z-50 bg-rose-900/80 border border-rose-700 text-rose-100 text-xs px-3 py-1 rounded-full animate-pulse">
          Desconectado, tentando reconectar...
        </div>
      )}
      {errorBanner && (
        <div className="fixed top-2 left-1/2 -translate-x-1/2 z-50 bg-rose-900/80 border border-rose-700 text-rose-100 text-sm px-4 py-2 rounded-lg animate-fade-in">
          {errorBanner}
        </div>
      )}
      {screen}
      <footer className="text-center text-xs text-slate-600 py-4">
        CineCaos · {me?.playerName ? `como ${me.playerName}` : "anônimo"} ·{" "}
        feito com IA & caos
      </footer>
    </>
  );
}
