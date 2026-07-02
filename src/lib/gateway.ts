import { GATEWAY_URL } from '../config';
import type { GenericMessage } from '../types/streams';

export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'error';

export interface GatewayHandlers {
  onStatus?: (status: ConnectionStatus) => void;
  onMessage?: (msg: GenericMessage) => void;
}

/**
 * Thin wrapper around a single WebSocket connection to the CabalSpy gateway.
 *
 * The gateway URL is fixed (see config.ts). The API key is passed in per connect
 * call and appended as a query parameter — it is never stored on disk.
 */
export class GatewayClient {
  private ws: WebSocket | null = null;
  private pingTimer: number | null = null;
  private handlers: GatewayHandlers;

  constructor(handlers: GatewayHandlers = {}) {
    this.handlers = handlers;
  }

  /** Open a connection using the API key entered by the user. */
  connect(apiKey: string): void {
    this.close();

    const url = apiKey
      ? `${GATEWAY_URL}?apiKey=${encodeURIComponent(apiKey)}`
      : GATEWAY_URL;

    this.setStatus('connecting');
    let socket: WebSocket;
    try {
      socket = new WebSocket(url);
    } catch {
      this.setStatus('error');
      return;
    }
    this.ws = socket;

    socket.onopen = () => {
      this.setStatus('connected');
      this.pingTimer = window.setInterval(() => this.send({ op: 'ping' }), 30_000);
    };
    socket.onclose = () => {
      this.clearPing();
      this.setStatus('disconnected');
    };
    socket.onerror = () => this.setStatus('error');
    socket.onmessage = (ev) => {
      let msg: GenericMessage;
      try {
        msg = JSON.parse(ev.data as string);
      } catch {
        return;
      }
      this.handlers.onMessage?.(msg);
    };
  }

  /** Send a JSON message if the socket is open. */
  send(payload: unknown): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  close(): void {
    this.clearPing();
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        /* ignore */
      }
      this.ws = null;
    }
  }

  private clearPing(): void {
    if (this.pingTimer !== null) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  private setStatus(status: ConnectionStatus): void {
    this.handlers.onStatus?.(status);
  }
}
