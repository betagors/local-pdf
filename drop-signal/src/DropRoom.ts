import { DurableObject } from "cloudflare:workers";
import { PeerInfo, PeerRole, RoomRegistry } from "./roomLogic";

interface SessionAttachment {
  peerId: string;
  name: string;
  role: PeerRole;
  roomId: string;
}

export class DropRoom extends DurableObject {
  private readonly registry = new RoomRegistry();
  private readonly sockets = new Map<string, WebSocket>();
  private hydrated = false;

  private ensureHydrated(): void {
    if (this.hydrated) return;
    this.hydrated = true;
    for (const ws of this.ctx.getWebSockets()) {
      const meta = ws.deserializeAttachment() as SessionAttachment | null;
      if (meta?.peerId) {
        this.registry.addPeer(meta.peerId, meta.name, meta.role);
        this.sockets.set(meta.peerId, ws);
      }
    }
  }

  async fetch(request: Request): Promise<Response> {
    this.ensureHydrated();
    if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
      return new Response("Expected WebSocket upgrade", { status: 426 });
    }

    const url = new URL(request.url);
    const name = (url.searchParams.get("name") || "Device").slice(0, 48);
    const rawRole = url.searchParams.get("role");
    const role: PeerRole = rawRole === "sender" ? "sender" : "receiver";
    const roomId = url.searchParams.get("roomId") || "auto";
    const peerId = crypto.randomUUID().slice(0, 8);

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair) as [WebSocket, WebSocket];

    const attachment: SessionAttachment = { peerId, name, role, roomId };
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment(attachment);

    const existingPeers = this.registry.listPeers();
    const joined: PeerInfo = this.registry.addPeer(peerId, name, role);
    this.sockets.set(peerId, server);

    server.send(JSON.stringify({ type: "welcome", peerId, roomId }));
    server.send(JSON.stringify({ type: "peers", peers: existingPeers }));
    this.broadcastExcept(peerId, { type: "peer-joined", peer: joined });

    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    this.ensureHydrated();
    if (typeof message !== "string") return;

    const meta = ws.deserializeAttachment() as SessionAttachment | null;
    if (!meta?.peerId) return;

    let parsed: { type?: string; to?: string; payload?: unknown };
    try {
      parsed = JSON.parse(message);
    } catch {
      return;
    }

    if (parsed.type === "ping") {
      ws.send(JSON.stringify({ type: "pong" }));
      return;
    }

    if (parsed.type === "signal" && typeof parsed.to === "string" && parsed.payload !== undefined) {
      if (!this.registry.canRelay(meta.peerId, parsed.to)) return;
      const target = this.sockets.get(parsed.to);
      if (!target) return;
      try {
        target.send(
          JSON.stringify({
            type: "signal",
            from: meta.peerId,
            payload: parsed.payload,
          }),
        );
      } catch {
        this.cleanupPeer(parsed.to);
      }
    }
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    this.ensureHydrated();
    const meta = ws.deserializeAttachment() as SessionAttachment | null;
    if (meta?.peerId) {
      this.cleanupPeer(meta.peerId);
    }
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    await this.webSocketClose(ws);
  }

  private cleanupPeer(peerId: string): void {
    const removed = this.registry.removePeer(peerId);
    this.sockets.delete(peerId);
    if (removed) {
      this.broadcastExcept(peerId, { type: "peer-left", peerId });
    }
  }

  private broadcastExcept(excludePeerId: string, body: unknown): void {
    const text = JSON.stringify(body);
    for (const [id, sock] of this.sockets.entries()) {
      if (id === excludePeerId) continue;
      try {
        sock.send(text);
      } catch {
        this.cleanupPeer(id);
      }
    }
  }
}
