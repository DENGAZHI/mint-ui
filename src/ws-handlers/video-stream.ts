// 视频流 WebSocket 处理器
import { WebSocket, type WebSocketServer } from "ws";
import { setupVideoStreamHandler } from "@/lib/websocket/manager";

export function setupVideoStreamWsHandler(wss: WebSocketServer): void {
  setupVideoStreamHandler(wss);
}
