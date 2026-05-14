const rooms = new Map();

function generateRoomId() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let id;
  do {
    id = "";
    for (let i = 0; i < 6; i++) {
      id += chars[Math.floor(Math.random() * chars.length)];
    }
  } while (rooms.has(id));
  return id;
}

function createRoom({ hostId, playerName, testMode = false }) {
  const roomId = generateRoomId();
  const room = {
    roomId,
    hostId,
    status: "lobby",
    round: 0,
    totalRounds: 5,
    testMode: Boolean(testMode),
    players: [
      { id: hostId, name: playerName, score: 0, connected: true, isHost: true },
    ],
    currentRound: null,
    storyHistory: [],
    timerId: null,
    tiebreakTimerId: null,
  };
  rooms.set(roomId, room);
  return room;
}

function getRoom(roomId) {
  if (!roomId) return null;
  return rooms.get(roomId.toUpperCase()) || null;
}

function addPlayer(room, { socketId, playerName }) {
  const existing = room.players.find((p) => p.name.toLowerCase() === playerName.toLowerCase());
  if (existing && !existing.connected) {
    existing.id = socketId;
    existing.connected = true;
    return existing;
  }
  const player = {
    id: socketId,
    name: playerName,
    score: 0,
    connected: true,
    isHost: false,
  };
  room.players.push(player);
  return player;
}

function removePlayer(room, socketId) {
  const player = room.players.find((p) => p.id === socketId);
  if (!player) return null;
  player.connected = false;
  if (room.status === "lobby") {
    room.players = room.players.filter((p) => p.id !== socketId);
  }
  if (room.hostId === socketId) {
    const newHost = room.players.find((p) => p.connected);
    if (newHost) {
      room.hostId = newHost.id;
      newHost.isHost = true;
    }
  }
  return player;
}

function deleteRoom(roomId) {
  const room = rooms.get(roomId);
  if (!room) return;
  if (room.timerId) clearTimeout(room.timerId);
  if (room.tiebreakTimerId) clearTimeout(room.tiebreakTimerId);
  rooms.delete(roomId);
}

function publicRoomState(room) {
  return {
    roomId: room.roomId,
    hostId: room.hostId,
    status: room.status,
    round: room.round,
    totalRounds: room.totalRounds,
    testMode: room.testMode,
    players: room.players.map((p) => ({
      id: p.id,
      name: p.name,
      score: p.score,
      connected: p.connected,
      isHost: p.isHost,
    })),
    storyHistory: room.storyHistory,
  };
}

function listRooms() {
  return Array.from(rooms.values());
}

module.exports = {
  rooms,
  createRoom,
  getRoom,
  addPlayer,
  removePlayer,
  deleteRoom,
  publicRoomState,
  listRooms,
};
