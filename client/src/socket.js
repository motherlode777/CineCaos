import { io } from "socket.io-client";

const URL =
  import.meta.env.VITE_SERVER_URL ||
  (import.meta.env.DEV ? "http://localhost:3001" : undefined);

export const socket = URL
  ? io(URL, { autoConnect: true, transports: ["websocket", "polling"] })
  : io({ autoConnect: true, transports: ["websocket", "polling"] });

if (typeof window !== "undefined") {
  window.__socket = socket;
}
