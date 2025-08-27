// chatSocket.js
import { io } from "socket.io-client";

const chatSocket = io("https://chatcrmapi.onrender.com/chat", {
  transports: ["websocket"], 
  withCredentials: true
});

export default chatSocket;
