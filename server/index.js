require("dotenv").config();
const path = require("path");
const express = require("express");
const http = require("http");
const cors = require("cors");
const { Server } = require("socket.io");

const { registerSocketEvents } = require("./socket/events");

const PORT = process.env.PORT || 3001;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || "http://localhost:5173";
const IS_PROD = process.env.NODE_ENV === "production";

const app = express();
app.use(cors({ origin: IS_PROD ? true : CLIENT_ORIGIN, credentials: true }));
app.use(express.json());

app.get("/api/health", (req, res) => {
  res.json({ ok: true, time: new Date().toISOString() });
});

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: IS_PROD ? true : CLIENT_ORIGIN, methods: ["GET", "POST"], credentials: true },
});

registerSocketEvents(io);

// Em produção, serve o build do Vite
const clientDist = path.join(__dirname, "..", "client", "dist");
app.use(express.static(clientDist));
app.get("*", (req, res, next) => {
  if (req.path.startsWith("/api") || req.path.startsWith("/socket.io")) return next();
  res.sendFile(path.join(clientDist, "index.html"), (err) => {
    if (err) next();
  });
});

server.listen(PORT, () => {
  console.log(`🎬 CineCaos server rodando em http://localhost:${PORT}`);
});
