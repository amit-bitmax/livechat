import { io } from "socket.io-client";

const socket = io("https://chatcrmapi.onrender.com", {
  transports: ["websocket"],
  reconnection: true
});

export default socket;
