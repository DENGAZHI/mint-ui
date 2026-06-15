// WebSocket 连接管理器 - 管理所有活跃的 WebSocket 连接
import { WebSocket, type WebSocketServer } from "ws";

interface ActiveConnection {
  ws: WebSocket;
  taskId: string;
  connectedAt: Date;
}

class WebSocketManager {
  private connections: Map<string, ActiveConnection> = new Map();
  // 每个任务的结果缓存（断线重连后推送最近 100 条）
  private resultCache: Map<string, unknown[]> = new Map();
  private static readonly MAX_CACHE_SIZE = 100;

  addConnection(taskId: string, ws: WebSocket): void {
    const existing = this.connections.get(taskId);
    if (existing && existing.ws.readyState === WebSocket.OPEN) {
      existing.ws.close();
    }

    this.connections.set(taskId, {
      ws,
      taskId,
      connectedAt: new Date(),
    });

    // 推送缓存的结果
    const cached = this.resultCache.get(taskId) || [];
    if (cached.length > 0) {
      cached.forEach((result) => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: "detection_result", payload: result }));
        }
      });
    }
  }

  removeConnection(taskId: string): void {
    this.connections.delete(taskId);
  }

  broadcastToTask(taskId: string, message: unknown): void {
    const conn = this.connections.get(taskId);
    if (conn && conn.ws.readyState === WebSocket.OPEN) {
      conn.ws.send(JSON.stringify({ type: "detection_result", payload: message }));
    }

    // 缓存结果
    const cache = this.resultCache.get(taskId) || [];
    cache.push(message);
    if (cache.length > WebSocketManager.MAX_CACHE_SIZE) {
      cache.shift();
    }
    this.resultCache.set(taskId, cache);
  }

  broadcastStatus(taskId: string, status: string): void {
    const conn = this.connections.get(taskId);
    if (conn && conn.ws.readyState === WebSocket.OPEN) {
      conn.ws.send(JSON.stringify({ type: "task_status", payload: { task_id: taskId, status } }));
    }
  }

  clearCache(taskId: string): void {
    this.resultCache.delete(taskId);
  }

  getConnectionCount(): number {
    return this.connections.size;
  }
}

// 单例
export const wsManager = new WebSocketManager();

// 设置 WebSocket 端点
export function setupVideoStreamHandler(wss: WebSocketServer): void {
  wss.on("connection", (ws: WebSocket, req) => {
    const url = new URL(req.url || "", `http://${req.headers.host}`);
    const taskId = url.searchParams.get("task_id");

    if (!taskId) {
      ws.close(4001, "Missing task_id parameter");
      return;
    }

    wsManager.addConnection(taskId, ws);

    ws.on("message", (raw) => {
      try {
        const msg = JSON.parse(raw.toString());
        if (msg.type === "ping") {
          ws.send(JSON.stringify({ type: "pong", payload: null }));
        }
      } catch {
        // ignore invalid messages
      }
    });

    ws.on("close", () => {
      wsManager.removeConnection(taskId);
    });
  });
}
