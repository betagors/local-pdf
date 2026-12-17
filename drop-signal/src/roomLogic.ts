const ROOM_CODE_ALPHABET = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/;

export type PeerRole = "sender" | "receiver";

export interface PeerInfo {
  peerId: string;
  name: string;
  role: PeerRole;
}

export function validateRoomCode(raw: string | null): string | null {
  if (!raw) return null;
  const normalized = raw.trim().toUpperCase();
  return ROOM_CODE_ALPHABET.test(normalized) ? normalized : null;
}

export async function resolveRoomKey(
  roomParam: string | null,
  clientIp: string,
): Promise<string> {
  const validCode = validateRoomCode(roomParam);
  if (validCode) {
    return `code-${validCode}`;
  }
  const bytes = new TextEncoder().encode(clientIp || "unknown");
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const hex = Array.from(new Uint8Array(digest))
    .slice(0, 8)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return `ip-${hex}`;
}

export class RoomRegistry {
  private readonly peers = new Map<string, PeerInfo>();

  addPeer(peerId: string, name: string, role: PeerRole): PeerInfo {
    const info: PeerInfo = { peerId, name, role };
    this.peers.set(peerId, info);
    return info;
  }

  removePeer(peerId: string): boolean {
    return this.peers.delete(peerId);
  }

  listPeers(): PeerInfo[] {
    return Array.from(this.peers.values());
  }

  canRelay(fromId: string, toId: string): boolean {
    if (!fromId || !toId || fromId === toId) return false;
    return this.peers.has(fromId) && this.peers.has(toId);
  }
}
