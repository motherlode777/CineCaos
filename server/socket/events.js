const {
  createRoom,
  getRoom,
  addPlayer,
  removePlayer,
  publicRoomState,
  deleteRoom,
} = require("../game/state");
const {
  startRound,
  recordSubmission,
  allActivePlayersSubmitted,
  finalizePromptPhase,
  recordVote,
  allVotersVoted,
  finalizeVoting,
  recordTiebreakVote,
  allTiebreakVotersVoted,
  finalizeTiebreak,
  hostAdvance,
} = require("../game/rounds");

function safeName(name) {
  return String(name || "").trim().slice(0, 24) || "Jogador";
}

function registerSocketEvents(io) {
  io.on("connection", (socket) => {
    let joinedRoomId = null;

    socket.on("create_room", ({ playerName, testMode } = {}, ack) => {
      const room = createRoom({
        hostId: socket.id,
        playerName: safeName(playerName),
        testMode: Boolean(testMode),
      });
      socket.join(room.roomId);
      joinedRoomId = room.roomId;
      const state = publicRoomState(room);
      if (typeof ack === "function") ack({ ok: true, roomId: room.roomId, room: state });
      socket.emit("room_updated", state);
    });

    socket.on("join_room", ({ roomId, playerName } = {}, ack) => {
      const room = getRoom(roomId);
      if (!room) {
        const err = { message: "Sala não encontrada." };
        socket.emit("error", err);
        if (typeof ack === "function") ack({ ok: false, error: err.message });
        return;
      }
      if (room.status !== "lobby") {
        const existing = room.players.find(
          (p) => p.name.toLowerCase() === safeName(playerName).toLowerCase() && !p.connected
        );
        if (!existing) {
          const err = { message: "Partida em andamento. Aguarde acabar." };
          socket.emit("error", err);
          if (typeof ack === "function") ack({ ok: false, error: err.message });
          return;
        }
      }
      const player = addPlayer(room, { socketId: socket.id, playerName: safeName(playerName) });
      socket.join(room.roomId);
      joinedRoomId = room.roomId;
      const state = publicRoomState(room);
      io.to(room.roomId).emit("room_updated", state);
      if (typeof ack === "function") ack({ ok: true, roomId: room.roomId, playerId: player.id, room: state });

      // Reconexão durante uma fase ativa: reenvia o evento atual
      if (room.status === "prompt" && room.currentRound) {
        const submittedPlayerIds = room.currentRound.submissions.map((s) => s.playerId);
        socket.emit("round_started", {
          round: room.round,
          totalRounds: room.totalRounds,
          isFinale: room.currentRound.isFinale,
          narrativePrompt: room.currentRound.narrativePrompt,
          timerEndsAt: room.currentRound.timerEndsAt,
          submittedPlayerIds,
        });
      } else if (room.status === "generating") {
        socket.emit("generating_images", {
          count: room.currentRound ? room.currentRound.submissions.length : 0,
        });
      } else if (room.status === "voting" && room.currentRound) {
        socket.emit("voting_started", {
          submissions: room.currentRound.submissions.map((s) => ({
            submissionId: s.submissionId,
            promptText: s.promptText,
            imageUrl: s.imageUrl,
            ownerId: s.playerId,
          })),
          timerEndsAt: room.currentRound.votingEndsAt,
          testMode: room.testMode,
        });
      } else if (room.status === "tiebreak" && room.currentRound) {
        const tied = room.currentRound.submissions.filter((s) =>
          room.currentRound.tiebreakIds.includes(s.submissionId)
        );
        socket.emit("tiebreak_started", {
          submissions: tied.map((s) => ({
            submissionId: s.submissionId,
            promptText: s.promptText,
            imageUrl: s.imageUrl,
            ownerId: s.playerId,
          })),
          timerEndsAt: room.currentRound.tiebreakEndsAt,
          testMode: room.testMode,
        });
      }
    });

    socket.on("start_game", ({ roomId } = {}) => {
      const room = getRoom(roomId);
      if (!room) return socket.emit("error", { message: "Sala não encontrada." });
      if (room.hostId !== socket.id) {
        return socket.emit("error", { message: "Só o host pode iniciar." });
      }
      const active = room.players.filter((p) => p.connected);
      const minPlayers = room.testMode ? 1 : 2;
      if (active.length < minPlayers) {
        return socket.emit("error", {
          message: `Mínimo de ${minPlayers} jogador(es) para começar.`,
        });
      }
      if (room.status !== "lobby") {
        return socket.emit("error", { message: "A partida já começou." });
      }
      startRound(room, io).catch((e) => {
        console.error("[events] startRound failed", e);
        socket.emit("error", { message: "Falha ao iniciar rodada." });
      });
    });

    socket.on("submit_prompt", ({ roomId, promptText } = {}) => {
      const room = getRoom(roomId);
      if (!room || room.status !== "prompt") return;
      const cleanText = String(promptText || "").trim();
      if (!cleanText) {
        return socket.emit("error", { message: "Prompt vazio." });
      }
      const sub = recordSubmission(room, { playerId: socket.id, promptText: cleanText });
      if (!sub) return;
      const submittedPlayerIds = room.currentRound.submissions.map((s) => s.playerId);
      io.to(room.roomId).emit("player_submitted", {
        playerId: socket.id,
        submittedPlayerIds,
        totalActivePlayers: room.players.filter((p) => p.connected).length,
      });
      if (allActivePlayersSubmitted(room)) {
        finalizePromptPhase(room, io).catch((e) =>
          console.error("[events] finalizePromptPhase error", e)
        );
      }
    });

    socket.on("submit_vote", ({ roomId, submissionId } = {}) => {
      const room = getRoom(roomId);
      if (!room || room.status !== "voting") return;
      const ok = recordVote(room, { voterId: socket.id, submissionId });
      if (!ok) return socket.emit("error", { message: "Voto inválido." });
      socket.emit("vote_registered", { submissionId });
      if (allVotersVoted(room)) {
        finalizeVoting(room, io);
      }
    });

    socket.on("tiebreak_vote", ({ roomId, submissionId } = {}) => {
      const room = getRoom(roomId);
      if (!room || room.status !== "tiebreak") return;
      const ok = recordTiebreakVote(room, { voterId: socket.id, submissionId });
      if (!ok) return socket.emit("error", { message: "Voto inválido." });
      socket.emit("tiebreak_vote_registered", { submissionId });
      if (allTiebreakVotersVoted(room)) {
        finalizeTiebreak(room, io);
      }
    });

    socket.on("next_round", ({ roomId } = {}) => {
      const room = getRoom(roomId);
      if (!room) return;
      if (room.hostId !== socket.id) {
        return socket.emit("error", { message: "Só o host pode avançar." });
      }
      hostAdvance(room, io);
    });

    socket.on("leave_room", () => {
      if (!joinedRoomId) return;
      const room = getRoom(joinedRoomId);
      if (room) {
        removePlayer(room, socket.id);
        io.to(room.roomId).emit("room_updated", publicRoomState(room));
        if (room.players.length === 0) deleteRoom(room.roomId);
      }
      socket.leave(joinedRoomId);
      joinedRoomId = null;
    });

    socket.on("disconnect", () => {
      if (!joinedRoomId) return;
      const room = getRoom(joinedRoomId);
      if (!room) return;
      removePlayer(room, socket.id);
      io.to(room.roomId).emit("room_updated", publicRoomState(room));
      if (room.players.every((p) => !p.connected)) {
        // Limpa sala após algum tempo se ninguém volta
        setTimeout(() => {
          const r = getRoom(joinedRoomId);
          if (r && r.players.every((p) => !p.connected)) {
            deleteRoom(r.roomId);
          }
        }, 60 * 1000);
      }
    });
  });
}

module.exports = { registerSocketEvents };
