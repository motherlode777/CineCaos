const path = require("path");
const fs = require("fs");
const {
  generateImagesInParallel,
  generateNarrative,
  PLACEHOLDER_IMAGE,
} = require("../services/openai");
const { publicRoomState, deleteRoom } = require("./state");

const PROMPT_TIMER_SECONDS = parseInt(process.env.PROMPT_TIMER_SECONDS || "90", 10);
const VOTING_TIMER_SECONDS = parseInt(process.env.VOTING_TIMER_SECONDS || "45", 10);
const TIEBREAK_TIMER_SECONDS = 20;
const TRANSITION_SECONDS = 8;

const prompts = JSON.parse(
  fs.readFileSync(path.join(__dirname, "prompts.json"), "utf8")
);

function pickInitialPrompt() {
  return prompts[Math.floor(Math.random() * prompts.length)];
}

function randomSubmissionId() {
  return Math.random().toString(36).slice(2, 10);
}

function activePlayers(room) {
  return room.players.filter((p) => p.connected);
}

function clearRoomTimer(room) {
  if (room.timerId) {
    clearTimeout(room.timerId);
    room.timerId = null;
  }
}

function clearTiebreakTimer(room) {
  if (room.tiebreakTimerId) {
    clearTimeout(room.tiebreakTimerId);
    room.tiebreakTimerId = null;
  }
}

async function startRound(room, io) {
  clearRoomTimer(room);
  room.round += 1;
  const isFinale = room.round === room.totalRounds;

  let narrativePrompt;
  if (room.round === 1) {
    narrativePrompt = pickInitialPrompt();
  } else {
    narrativePrompt = await generateNarrative({
      storyHistory: room.storyHistory,
      isFinale,
    });
  }

  const timerEndsAt = Date.now() + PROMPT_TIMER_SECONDS * 1000;
  room.currentRound = {
    narrativePrompt,
    submissions: [],
    timerEndsAt,
    isFinale,
  };
  room.status = "prompt";

  io.to(room.roomId).emit("round_started", {
    round: room.round,
    totalRounds: room.totalRounds,
    isFinale,
    narrativePrompt,
    timerEndsAt,
    submittedPlayerIds: [],
  });
  io.to(room.roomId).emit("room_updated", publicRoomState(room));

  room.timerId = setTimeout(() => {
    if (room.status === "prompt") {
      finalizePromptPhase(room, io).catch((e) =>
        console.error("[rounds] finalizePromptPhase error:", e)
      );
    }
  }, PROMPT_TIMER_SECONDS * 1000 + 200);
}

function recordSubmission(room, { playerId, promptText }) {
  if (room.status !== "prompt") return null;
  if (!room.currentRound) return null;
  const already = room.currentRound.submissions.find((s) => s.playerId === playerId);
  if (already) return already;
  const sub = {
    submissionId: randomSubmissionId(),
    playerId,
    promptText: String(promptText || "").slice(0, 600),
    imageUrl: null,
    votes: [],
  };
  room.currentRound.submissions.push(sub);
  return sub;
}

function allActivePlayersSubmitted(room) {
  const active = activePlayers(room);
  if (active.length === 0) return false;
  const submittedIds = new Set(room.currentRound.submissions.map((s) => s.playerId));
  return active.every((p) => submittedIds.has(p.id));
}

async function finalizePromptPhase(room, io) {
  if (room.status !== "prompt") return;
  clearRoomTimer(room);

  if (room.currentRound.submissions.length === 0) {
    // Ninguém enviou nada: vai direto pra transição com vencedor vazio.
    const placeholderWinner = {
      playerId: null,
      playerName: "(ninguém enviou)",
      promptText: "(rodada sem submissões)",
      imageUrl: PLACEHOLDER_IMAGE,
    };
    room.storyHistory.push({
      round: room.round,
      narrativePrompt: room.currentRound.narrativePrompt,
      winner: placeholderWinner,
    });
    return enterTransition(room, io, placeholderWinner);
  }

  room.status = "generating";
  io.to(room.roomId).emit("generating_images", {
    count: room.currentRound.submissions.length,
  });
  io.to(room.roomId).emit("room_updated", publicRoomState(room));

  const prompts = room.currentRound.submissions.map((s) => s.promptText);
  let images;
  try {
    images = await generateImagesInParallel(prompts);
  } catch (err) {
    console.error("[rounds] generation pipeline error:", err);
    images = prompts.map(() => PLACEHOLDER_IMAGE);
  }
  room.currentRound.submissions.forEach((s, i) => {
    s.imageUrl = images[i] || PLACEHOLDER_IMAGE;
  });

  startVotingPhase(room, io);
}

function startVotingPhase(room, io) {
  if (!room.currentRound) return;
  room.status = "voting";
  const timerEndsAt = Date.now() + VOTING_TIMER_SECONDS * 1000;
  room.currentRound.votingEndsAt = timerEndsAt;

  const anonymous = room.currentRound.submissions
    .map((s) => ({
      submissionId: s.submissionId,
      promptText: s.promptText,
      imageUrl: s.imageUrl,
      ownerId: s.playerId, // o cliente esconde o seu próprio, mas não destaca
    }))
    .sort(() => Math.random() - 0.5);

  io.to(room.roomId).emit("voting_started", {
    submissions: anonymous,
    timerEndsAt,
    testMode: room.testMode,
  });
  io.to(room.roomId).emit("room_updated", publicRoomState(room));

  clearRoomTimer(room);
  // Caso especial: ninguém é elegível para votar (ex.: modo teste com 1
  // jogador). Encerra a fase rapidinho ao invés de esperar o timer.
  if (allVotersVoted(room)) {
    room.timerId = setTimeout(() => {
      if (room.status === "voting") finalizeVoting(room, io);
    }, 2500);
    return;
  }
  room.timerId = setTimeout(() => {
    if (room.status === "voting") {
      finalizeVoting(room, io);
    }
  }, VOTING_TIMER_SECONDS * 1000 + 200);
}

function recordVote(room, { voterId, submissionId }) {
  if (room.status !== "voting") return false;
  const sub = room.currentRound.submissions.find((s) => s.submissionId === submissionId);
  if (!sub) return false;
  if (sub.playerId === voterId) return false; // não pode votar em si
  // remove voto anterior do mesmo jogador
  room.currentRound.submissions.forEach((s) => {
    s.votes = s.votes.filter((v) => v !== voterId);
  });
  sub.votes.push(voterId);
  return true;
}

function allVotersVoted(room) {
  const active = activePlayers(room);
  const eligibleVoters = active.filter((p) =>
    room.currentRound.submissions.some((s) => s.playerId !== p.id)
  );
  if (eligibleVoters.length === 0) return true; // modo teste com 1 jogador
  const voters = new Set();
  room.currentRound.submissions.forEach((s) =>
    s.votes.forEach((v) => voters.add(v))
  );
  return eligibleVoters.every((p) => voters.has(p.id));
}

function topSubmissions(submissions) {
  const max = Math.max(...submissions.map((s) => s.votes.length));
  return submissions.filter((s) => s.votes.length === max);
}

function buildRevealPayload(room, winnerSubmissionId) {
  return {
    submissions: room.currentRound.submissions.map((s) => {
      const player = room.players.find((p) => p.id === s.playerId);
      return {
        submissionId: s.submissionId,
        promptText: s.promptText,
        imageUrl: s.imageUrl,
        votes: s.votes,
        author: player ? { id: player.id, name: player.name } : null,
        isWinner: s.submissionId === winnerSubmissionId,
      };
    }),
    winnerSubmissionId,
    scoreboard: room.players.map((p) => ({
      id: p.id,
      name: p.name,
      score: p.score,
    })),
  };
}

function finalizeVoting(room, io) {
  if (room.status !== "voting") return;
  clearRoomTimer(room);

  const subs = room.currentRound.submissions;
  if (subs.length === 0) {
    return; // não deveria acontecer aqui
  }
  const tops = topSubmissions(subs);

  if (tops.length === 1) {
    return reveal(room, io, tops[0]);
  }

  // Empate → duelo X1
  startTiebreak(room, io, tops);
}

function startTiebreak(room, io, tiedSubs) {
  room.status = "tiebreak";
  room.currentRound.tiebreakIds = tiedSubs.map((s) => s.submissionId);
  // resetar votos do tiebreak nesses subs
  tiedSubs.forEach((s) => (s.tiebreakVotes = []));
  const timerEndsAt = Date.now() + TIEBREAK_TIMER_SECONDS * 1000;
  room.currentRound.tiebreakEndsAt = timerEndsAt;

  const payload = {
    submissions: tiedSubs.map((s) => ({
      submissionId: s.submissionId,
      promptText: s.promptText,
      imageUrl: s.imageUrl,
      ownerId: s.playerId,
    })),
    timerEndsAt,
    testMode: room.testMode,
  };
  io.to(room.roomId).emit("tiebreak_started", payload);
  io.to(room.roomId).emit("room_updated", publicRoomState(room));

  clearTiebreakTimer(room);
  room.tiebreakTimerId = setTimeout(() => {
    if (room.status === "tiebreak") {
      finalizeTiebreak(room, io);
    }
  }, TIEBREAK_TIMER_SECONDS * 1000 + 200);
}

function recordTiebreakVote(room, { voterId, submissionId }) {
  if (room.status !== "tiebreak") return false;
  if (!room.currentRound.tiebreakIds.includes(submissionId)) return false;
  const sub = room.currentRound.submissions.find(
    (s) => s.submissionId === submissionId
  );
  if (!sub) return false;
  if (sub.playerId === voterId) return false;
  room.currentRound.submissions.forEach((s) => {
    if (s.tiebreakVotes) s.tiebreakVotes = s.tiebreakVotes.filter((v) => v !== voterId);
  });
  if (!sub.tiebreakVotes) sub.tiebreakVotes = [];
  sub.tiebreakVotes.push(voterId);
  return true;
}

function allTiebreakVotersVoted(room) {
  const active = activePlayers(room);
  const tiedSubs = room.currentRound.submissions.filter((s) =>
    room.currentRound.tiebreakIds.includes(s.submissionId)
  );
  const eligible = active.filter((p) => tiedSubs.some((s) => s.playerId !== p.id));
  if (eligible.length === 0) return true;
  const voters = new Set();
  tiedSubs.forEach((s) =>
    (s.tiebreakVotes || []).forEach((v) => voters.add(v))
  );
  return eligible.every((p) => voters.has(p.id));
}

function finalizeTiebreak(room, io) {
  if (room.status !== "tiebreak") return;
  clearTiebreakTimer(room);
  const tiedSubs = room.currentRound.submissions.filter((s) =>
    room.currentRound.tiebreakIds.includes(s.submissionId)
  );
  const max = Math.max(...tiedSubs.map((s) => (s.tiebreakVotes || []).length));
  const tops = tiedSubs.filter((s) => (s.tiebreakVotes || []).length === max);
  // Em duplo empate: escolhe aleatoriamente entre os top
  const winner = tops[Math.floor(Math.random() * tops.length)];
  reveal(room, io, winner);
}

function reveal(room, io, winnerSub) {
  room.status = "reveal";
  // soma de pontos: +1 por voto recebido na fase de voto principal
  room.currentRound.submissions.forEach((s) => {
    const player = room.players.find((p) => p.id === s.playerId);
    if (player) player.score += s.votes.length;
  });
  // bônus para o vencedor
  const winnerPlayer = room.players.find((p) => p.id === winnerSub.playerId);
  if (winnerPlayer) winnerPlayer.score += 2;

  const payload = buildRevealPayload(room, winnerSub.submissionId);
  io.to(room.roomId).emit("reveal_started", payload);
  io.to(room.roomId).emit("room_updated", publicRoomState(room));

  // Salva no histórico
  room.storyHistory.push({
    round: room.round,
    narrativePrompt: room.currentRound.narrativePrompt,
    winner: {
      playerId: winnerPlayer ? winnerPlayer.id : null,
      playerName: winnerPlayer ? winnerPlayer.name : "Desconhecido",
      promptText: winnerSub.promptText,
      imageUrl: winnerSub.imageUrl,
    },
  });

  // Avança para transição após um delay para a animação do reveal
  clearRoomTimer(room);
  room.timerId = setTimeout(() => {
    enterTransition(room, io, room.storyHistory[room.storyHistory.length - 1].winner);
  }, 6000);
}

function enterTransition(room, io, winner) {
  if (room.round >= room.totalRounds) {
    return finishGame(room, io);
  }
  room.status = "transition";
  const transitionEndsAt = Date.now() + TRANSITION_SECONDS * 1000;
  io.to(room.roomId).emit("round_ended", {
    round: room.round,
    totalRounds: room.totalRounds,
    isFinaleNext: room.round + 1 === room.totalRounds,
    winner,
    storyHistory: room.storyHistory,
    transitionEndsAt,
  });
  io.to(room.roomId).emit("room_updated", publicRoomState(room));

  clearRoomTimer(room);
  room.timerId = setTimeout(() => {
    if (room.status === "transition") {
      startRound(room, io).catch((e) =>
        console.error("[rounds] auto next round failed", e)
      );
    }
  }, TRANSITION_SECONDS * 1000);
}

function finishGame(room, io) {
  room.status = "finished";
  clearRoomTimer(room);
  clearTiebreakTimer(room);
  io.to(room.roomId).emit("game_finished", {
    storyHistory: room.storyHistory,
    scoreboard: room.players
      .map((p) => ({ id: p.id, name: p.name, score: p.score }))
      .sort((a, b) => b.score - a.score),
  });
  io.to(room.roomId).emit("room_updated", publicRoomState(room));
}

function hostAdvance(room, io) {
  if (room.status === "transition") {
    clearRoomTimer(room);
    startRound(room, io).catch((e) =>
      console.error("[rounds] hostAdvance startRound error", e)
    );
    return true;
  }
  if (room.status === "reveal") {
    clearRoomTimer(room);
    const lastWinner = room.storyHistory[room.storyHistory.length - 1].winner;
    enterTransition(room, io, lastWinner);
    return true;
  }
  return false;
}

module.exports = {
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
  finishGame,
};
