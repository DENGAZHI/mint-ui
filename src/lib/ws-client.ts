// WebSocket 客户端 - 支持自动重连、心跳检测

type MessageHandler = (data: unknown) => void;
type StatusHandler = (status: "connected" | "disconnected" | "reconnecting") => void;

export class VideoStreamWebSocket {
  private ws: WebSocket | null = null;
  private taskId: string;
  private onMessage: MessageHandler;
  private onStatusChange: StatusHandler;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 10;
  private reconnectInterval = 3000;
  private heartbeatInterval: NodeJS.Timeout | null = null;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private isManualClose = false;

  constructor(taskId: string, onMessage: MessageHandler, onStatusChange: StatusHandler) {
    this.taskId = taskId;
    this.onMessage = onMessage;
    this.onStatusChange = onStatusChange;
  }

  connect(): void {
    this.isManualClose = false;
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const host = window.location.host;
    const url = `${protocol}//${host}/ws/video?task_id=${this.taskId}`;

    this.onStatusChange("reconnecting");

    try {
      this.ws = new WebSocket(url);

      this.ws.onopen = () => {
        this.reconnectAttempts = 0;
        this.onStatusChange("connected");
        this.startHeartbeat();
      };

      this.ws.onmessage = (event: MessageEvent) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === "pong") return;
          this.onMessage(data.payload ?? data);
        } catch {
          // ignore parse errors
        }
      };

      this.ws.onclose = () => {
        this.stopHeartbeat();
        if (!this.isManualClose) {
          this.attemptReconnect();
        }
      };

      this.ws.onerror = () => {
        this.onStatusChange("disconnected");
      };
    } catch {
      this.attemptReconnect();
    }
  }

  private startHeartbeat(): void {
    this.stopHeartbeat();
    this.heartbeatInterval = setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ type: "ping" }));
      }
    }, 15000);
  }

  private stopHeartbeat(): void {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
  }

  private attemptReconnect(): void {
    if (this.isManualClose) return;
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      this.onStatusChange("disconnected");
      return;
    }

    this.reconnectAttempts++;
    this.onStatusChange("reconnecting");

    const delay = Math.min(this.reconnectInterval * Math.pow(1.5, this.reconnectAttempts - 1), 30000);
    this.reconnectTimer = setTimeout(() => {
      this.connect();
    }, delay);
  }

  disconnect(): void {
    this.isManualClose = true;
    this.stopHeartbeat();
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.onStatusChange("disconnected");
  }

  getReadyState(): number {
    return this.ws?.readyState ?? WebSocket.CLOSED;
  }
}
