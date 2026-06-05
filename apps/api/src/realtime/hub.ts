import { WebSocketServer, WebSocket } from "ws";
import type { Server } from "node:http";
import type { RealtimeMessage } from "@vedaai/shared";

export class RealtimeHub {
  private wss: WebSocketServer;

  constructor(server: Server) {
    this.wss = new WebSocketServer({ server, path: "/ws" });
    this.wss.on("connection", (socket) => {
      this.send(socket, { type: "connected", message: "Connected to VedaAI realtime updates" });
    });
  }

  broadcast(message: RealtimeMessage) {
    const payload = JSON.stringify(message);
    for (const client of this.wss.clients) {
      if (client.readyState === WebSocket.OPEN) client.send(payload);
    }
  }

  private send(socket: WebSocket, message: RealtimeMessage) {
    if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
  }
}
