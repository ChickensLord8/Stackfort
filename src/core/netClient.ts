import { ClientMessage, ServerMessage } from '../shared/protocol';

export type ConnectionState = 'disconnected' | 'connecting' | 'connected' | 'reconnecting';

export interface NetClientCallbacks {
  onMessage: (msg: ServerMessage) => void;
  onStatusChange: (status: ConnectionState) => void;
  onRttChange?: (rttMs: number | null) => void;
}

const TOKEN_STORAGE_PREFIX = 'stackfort_mp_token_';

export class NetClient {
  private ws: WebSocket | null = null;
  private status: ConnectionState = 'disconnected';
  private callbacks: NetClientCallbacks;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private shouldReconnect = false;
  private activeRoomCode: string | null = null;
  private activeToken: string | null = null;
  private activeName = 'Player';
  private pendingQueue: ClientMessage[] = [];
  private disposed = false;
  private rttMs: number | null = null;

  constructor(callbacks: NetClientCallbacks) {
    this.callbacks = callbacks;
  }

  public getStatus(): ConnectionState {
    return this.status;
  }

  public getRttMs(): number | null {
    return this.rttMs;
  }

  public saveSession(roomCode: string, token: string, name: string): void {
    this.activeRoomCode = roomCode;
    this.activeToken = token;
    this.activeName = name;
    this.shouldReconnect = true;
    try {
      window.sessionStorage.setItem(TOKEN_STORAGE_PREFIX + roomCode, token);
    } catch {
      // ignore storage failure in sandboxed iframes
    }
  }

  public loadStoredToken(roomCode: string): string | undefined {
    try {
      return window.sessionStorage.getItem(TOKEN_STORAGE_PREFIX + roomCode) ?? undefined;
    } catch {
      return undefined;
    }
  }

  public clearSession(): void {
    this.activeRoomCode = null;
    this.activeToken = null;
    this.shouldReconnect = false;
    this.pendingQueue.length = 0;
  }

  private setStatus(status: ConnectionState): void {
    if (this.status === status) return;
    this.status = status;
    this.callbacks.onStatusChange(status);
  }

  private getWsUrl(): string {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${window.location.host}/ws`;
  }

  public connect(): void {
    if (this.disposed) return;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    this.setStatus(this.shouldReconnect ? 'reconnecting' : 'connecting');
    const ws = new WebSocket(this.getWsUrl());
    this.ws = ws;

    ws.addEventListener('open', () => {
      if (this.ws !== ws || this.disposed) return;
      this.setStatus('connected');

      // Auto-reclaim existing seat if reconnecting
      if (this.activeRoomCode && this.activeToken) {
        this.sendImmediate({
          type: 'join_room',
          code: this.activeRoomCode,
          name: this.activeName,
          token: this.activeToken,
        });
      }

      // Flush buffered messages queued while reconnecting
      while (this.pendingQueue.length > 0) {
        const queued = this.pendingQueue.shift()!;
        this.sendImmediate(queued);
      }

      this.startPingLoop();
    });

    ws.addEventListener('message', (ev) => {
      if (this.ws !== ws || this.disposed) return;
      try {
        const msg = JSON.parse(String(ev.data)) as ServerMessage;
        if (msg.type === 'pong' && typeof msg.ts === 'number') {
          const measured = Math.max(1, Math.min(999, Math.round(Date.now() - msg.ts)));
          this.rttMs = measured;
          this.callbacks.onRttChange?.(measured);
          return;
        }
        this.callbacks.onMessage(msg);
      } catch {
        // ignore malformed packets
      }
    });

    ws.addEventListener('close', () => {
      if (this.ws !== ws) return;
      this.ws = null;
      this.stopPingLoop();
      this.rttMs = null;
      this.callbacks.onRttChange?.(null);
      if (this.disposed) return;
      if (this.shouldReconnect && this.activeRoomCode) {
        this.setStatus('reconnecting');
        this.scheduleReconnect();
      } else {
        this.setStatus('disconnected');
      }
    });

    ws.addEventListener('error', () => {
      // close event handles reconnect
    });
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (!this.disposed && this.shouldReconnect) {
        this.connect();
      }
    }, 1200);
  }

  private startPingLoop(): void {
    this.stopPingLoop();
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.sendImmediate({ type: 'ping', ts: Date.now() });
    }
    this.pingTimer = setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.sendImmediate({ type: 'ping', ts: Date.now() });
      }
    }, 8_000);
  }

  private stopPingLoop(): void {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  private sendImmediate(msg: ClientMessage): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    try {
      this.ws.send(JSON.stringify(msg));
    } catch {
      // ignore send failures
    }
  }

  public send(msg: ClientMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.sendImmediate(msg);
      return;
    }
    if (this.pendingQueue.length < 16) {
      this.pendingQueue.push(msg);
    }
    this.connect();
  }

  public disconnect(): void {
    this.clearSession();
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.stopPingLoop();
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
    this.setStatus('disconnected');
  }

  public dispose(): void {
    this.disposed = true;
    this.disconnect();
  }
}
