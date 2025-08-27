import { io } from "socket.io-client";

const signalingSocket = io("https://chatcrmapi.onrender.com", {
  transports: ["websocket"],
  reconnection: true,
});

export default signalingSocket;
